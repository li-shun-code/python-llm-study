---
title: 09. 推理模型（Thinking）与多模态实战
order: 9
---

# 09. 推理模型（Thinking）与多模态实战

传统大语言模型像“直觉快答选手”，看到问题便逐字吐出答案；而以 DeepSeek-R1、OpenAI o3 / o4-mini、Gemini Thinking 为代表的**推理模型**，以及原生支持图文音视频的**多模态模型**，正在重塑 Agent 的能力边界。

<AnimDiagram
  file="multimodal-and-thinking.html"
  title="普通模型 vs 推理模型 vs 多模态模型交互对比"
  height="380"
  caption="点击上方按钮切换三种主流大模型，观察输入内容、大脑思考方式与输出结果的差异。"
/>

本节聚焦生产级工程实践：既讲清推理模型的底层机制与 5 大反直觉调用规范，也给出一套覆盖图片压缩、Token 控本与 Pydantic 结构化提取的多模态落地代码。

## 一、推理模型底层机制：从“拼参数”到 Test-Time Compute

过去提升模型智商靠“训练时缩放”（堆数据、堆参数）；推理模型则引入了 **Test-Time Compute（测试时算力缩放）**：允许模型在正式作答前，消耗额外的推理 Token 进行内部验算、假设推演、自我纠错与回溯。

这种能力并非靠人工编写的思维链模板堆砌，而是通过大规模**强化学习（RL）**涌现出来的内生推理策略。模型在 API 层面将一次生成拆分为两个逻辑通道：

- **思考过程（`reasoning_content` / Thought Summary）**：模型的草稿纸，记录拆解步骤、边界检验与推翻重来，**按输出 Token 计费**。
- **最终回答（`content`）**：整理后的面向用户或下游程序的精炼结论。

| 模型阵营 | 代表模型 | 思考内容暴露方式 | 推理预算控制参数 | 采样参数（`temperature` 等） |
| :--- | :--- | :--- | :--- | :--- |
| DeepSeek | `deepseek-reasoner` | 返回 `reasoning_content` 原文 | `max_tokens` / `reasoning_effort` | 推理模式下通常忽略或受限 |
| OpenAI | `o3` / `o4-mini` | 默认隐藏（Responses API 可选摘要） | `reasoning_effort` + `max_completion_tokens` | 不支持，传参可能报错或被忽略 |
| Google Gemini | Gemini Thinking 系列 | 可开启 Thought Summaries | `thinking_level` / `thinking_budget` | 支持默认动态调节思考深度 |

## 二、推理模型工程实战：5 大反直觉规范

用习惯了普通对话模型（如 GPT-4.1、DeepSeek-Chat），直接把旧 Prompt 和旧代码套到推理模型上，极易踩坑。以下是综合各家官方文档总结的 **5 条铁律**：

### 规范 1：提示词“给目标与约束”，别教它怎么思考
- **反直觉点**：不要在 Prompt 里硬塞“请一步一步思考（Let's think step by step）”，也不要堆砌冗长的 Few-Shot 推理示例。
- **原因**：推理模型已通过 RL 内化了更优的搜索路径，人为规定思考步骤反而会束缚其回溯能力，甚至诱发冗余循环。
- **正确写法**：只用简洁清晰的语言写明**背景、目标、硬约束与输出格式**（类似给资深工程师下需求单）。

### 规范 2：多轮对话切忌把 `reasoning_content` 塞回 `messages`
- **反直觉点**：在普通多轮对话中，每一轮都要把上一轮的思考过程从历史记录里剥离，**只保留 `content` 追加进 `messages`**。
- **原因**：DeepSeek 等官方 API 明确说明，普通多轮对话若将历史 `reasoning_content` 拼回上下文，不仅白白消耗巨额输入 Token、干扰新一轮推理，部分兼容接口还会直接返回 `HTTP 400` 报错（仅在单轮内的多步 Tool Calling 循环中，部分模型要求临时回传当轮 `reasoning_content` 以衔接工具调用）。

```python
# 正确的多轮历史拼接方式：仅保留 content，丢弃 reasoning_content
messages.append({"role": "assistant", "content": final_content})
```

### 规范 3：精准控制推理预算，防止“想太多”截断正文
- **OpenAI o3 / o4-mini**：用 `reasoning_effort`（`"low"` / `"medium"` / `"high"`）控深度，并用 `max_completion_tokens`（而非旧版 `max_tokens`）设上限；注意该上限同时包含内部思考 Token 和正文 Token，设太小会导致思考耗尽配额、正文返回空串。
- **Gemini Thinking**：默认开启动态思考，简单分类/检索可调低 `thinking_level`（如 `minimal` / `low`），复杂数学与架构排错再切至 `high`。

### 规范 4：流式双通道渲染（实时折叠思考 + 输出正文）
推理模型首字延迟（TTFT）往往达数秒至数十秒。生产环境必须开启 `stream=True`，通过区分 `delta.reasoning_content` 与 `delta.content`，让前端实时把思考过程渲染进可折叠面板，思考结束立刻无缝吐出正文：

```python
import os
from openai import OpenAI

client = OpenAI(
    api_key=os.getenv("DEEPSEEK_API_KEY"),
    base_url="https://api.deepseek.com",
)

def stream_reasoning_chat(messages: list[dict]) -> str:
    """流式分离渲染思考过程与最终答案，仅返回可入库的正文 content。"""
    stream = client.chat.completions.create(
        model="deepseek-reasoner",
        messages=messages,
        max_tokens=4096,
        stream=True,
    )

    in_thinking = False
    final_content_chunks: list[str] = []

    for chunk in stream:
        delta = chunk.choices[0].delta
        reasoning_piece = getattr(delta, "reasoning_content", None)
        content_piece = delta.content

        if reasoning_piece:
            if not in_thinking:
                print("\n<details><summary>思考过程</summary>\n", flush=True)
                in_thinking = True
            print(reasoning_piece, end="", flush=True)

        if content_piece:
            if in_thinking:
                print("\n</details>\n\n【最终回答】\n", flush=True)
                in_thinking = False
            print(content_piece, end="", flush=True)
            final_content_chunks.append(content_piece)

    return "".join(final_content_chunks)

if __name__ == "__main__":
    history = [{"role": "user", "content": "某商品原价299元，满200减30后再叠加9折券，买3件最少付多少？给出核对算式。"}]
    answer = stream_reasoning_chat(history)
    # 严格遵守规范 2：只把正文写入历史，不写入 reasoning_content
    history.append({"role": "assistant", "content": answer})
```

### 规范 5：成本与延迟路由策略（快慢模型协同）
OpenAI 官方将普通模型定位为“主力执行者（Workhorses）”，将推理模型定位为“规划决策者（Planners）”。全量请求无脑上推理模型会导致延迟飙升、账单翻倍，合理做法是在入口层加轻量路由器：

```mermaid
flowchart LR
    U["用户输入 / 工单请求"] --> R{"意图与复杂度路由"}
    R -->|"闲聊 / 摘要 / FAQ / 格式转换"| F["快模型 (低延迟、低成本)"]
    R -->|"复杂算账 / 代码排错 / 合同审查 / 多步规划"| T["推理模型 (高准确、Test-Time Compute)"]
    F --> O["直接返回结果"]
    T --> O
```

## 三、多模态 Vision 工程实战：控本与结构化提取

多模态模型（Vision LLM）让程序能直接“看懂”发票、快递破损照、报错截图和架构图，但在工程落地时，**传图方式、分辨率预处理与精度档位**直接决定了接口延迟与费用。

### 1. 图片传入方式：Base64 编码 vs 远程 URL
- **远程 URL**：适合图片已在 OSS / S3 / CDN 上且可公网访问（或带短时效签名 URL），请求体极小、不占应用服务器带宽。
- **Base64 Data URI**：适合本地私有文件、内网截图或前端刚上传的临时图片；缺点是 Base64 会使体积膨胀约 33%，务必先做本地压缩再编码。

### 2. `detail: "low" | "high"` 精度与 Token 成本权衡
以 OpenAI 经典切片计费模型（如 `gpt-4o` / `gpt-4.1`）为例，视觉输入按 `512x512` 切片（Tile）计费：

| 精度模式 | 图像缩放策略 | Token 计算方式 | 适用业务场景 |
| :--- | :--- | :--- | :--- |
| `detail: "low"` | 统一缩至 `512x512` 概览图 | 固定 **85 tokens** | 图像分类、色情/违规初筛、大致场景判断 |
| `detail: "high"` | 先等比落入 `2048x2048`，短边缩至 `768px` 再切 `512x512` 块 | **85 基础 + 170 x 切片数**（如 `1024x1024` 为 4 块 = 765 tokens） | 发票 OCR、小字合同、商品细微破损识别、报错堆栈截图 |
| `detail: "auto"` | 由模型根据图片尺寸自动决定 | 视实际尺寸在 low / high 间切换 | 通用对话场景，不建议用于严格控本的批处理 |

> 注：新一代基于 Patch 的视觉模型（如 `o4-mini`、`gpt-4.1-mini`）按 `32x32` 像素块乘以模型系数计费，但核心原则完全一致——**输入像素越高，Token 账单越贵**。

### 3. 本地图片预处理：用 Pillow 压缩 4K 大图
手机直出的 4K 照片往往高达 `4000x3000`、体积 6~10 MB。直接转 Base64 发送不仅极慢，还会触发服务端二次缩放。用 `Pillow` 将长边压到 `1280px`（JPEG 质量 82），体积可缩小 90% 以上，且文字与破损细节依然清晰。

### 4. 完整实战：售后破损/发票图识别 + Pydantic 结构化提取

本仓库已内置多模态与本地 Ollama 演示脚本 `examples/08_multimodal_and_ollama.py`，你可以先运行体验基础调用：

```bash
python examples/08_multimodal_and_ollama.py
```

在真实电商售后或财务报销系统中，我们通常需要把图片直接解析成严格校验的 JSON。下面给出可直接投产的完整实现（`Pillow` 压缩 + `Pydantic` 结构化输出）：

```python
import base64
import io
import os
from typing import Literal
from PIL import Image
from pydantic import BaseModel, Field
from openai import OpenAI

client = OpenAI(api_key=os.getenv("OPENAI_API_KEY"))

class DamageClaimReport(BaseModel):
    doc_type: Literal["invoice", "damaged_package", "other"] = Field(description="图片业务类型")
    order_or_invoice_no: str | None = Field(default=None, description="可见的订单号或发票号码")
    amount_cny: float | None = Field(default=None, description="若为发票或小票，提取总金额(人民币)")
    damage_level: Literal["none", "minor", "severe"] = Field(description="外包装或商品破损程度")
    evidence_summary: str = Field(description="30字以内客观描述可见证据，禁止臆测")
    need_human_review: bool = Field(description="图片模糊、反光遮挡或金额存疑时设为 True")

def compress_image_to_base64(image_path: str, max_side: int = 1280, quality: int = 82) -> str:
    """将 4K 大图等比缩放并压缩为 JPEG Base64，显著降低带宽与 Vision Token 消耗。"""
    with Image.open(image_path) as img:
        img = img.convert("RGB")  # 兼容 PNG 透明通道 / RGBA
        img.thumbnail((max_side, max_side), Image.Resampling.LANCZOS)
        buf = io.BytesIO()
        img.save(buf, format="JPEG", quality=quality, optimize=True)
        return base64.b64encode(buf.getvalue()).decode("utf-8")

def analyze_claim_image(image_path: str, detail: Literal["low", "high"] = "high") -> DamageClaimReport:
    b64_img = compress_image_to_base64(image_path)
    response = client.beta.chat.completions.parse(
        model="gpt-4.1-mini",
        response_format=DamageClaimReport,
        messages=[
            {
                "role": "system",
                "content": "你是电商售后与财务审核助手。严格依据图片可见信息提取结构化结果，看不清的字段填 null 并标记人工复核。",
            },
            {
                "role": "user",
                "content": [
                    {"type": "text", "text": "请识别这张售后/票据图片并输出结构化审核单。"},
                    {
                        "type": "image_url",
                        "image_url": {
                            "url": f"data:image/jpeg;base64,{b64_img}",
                            "detail": detail,
                        },
                    },
                ],
            },
        ],
    )
    return response.choices[0].message.parsed

if __name__ == "__main__":
    report = analyze_claim_image("sample_damage.jpg", detail="high")
    print(report.model_dump_json(indent=2, ensure_ascii=False))
```

### 5. 趋势拓展：音频、视频与 PDF 原生多模态
除静态图片外，主流模型（尤其是 Gemini 系列与部分端到端语音模型）已全面迈向**原生全模态（Native Multimodal）**：
- **原生 PDF 理解**：无需再维护脆弱的 `pdfplumber + OCR` 拼接管线，模型直接吃进整份 PDF，同时理解跨页表格、印章、折线图与正文排版。
- **原生音频 / 视频输入**：不再只是“先 ASR 转文字再喂给 LLM”，模型能直接感知客服录音中的**情绪焦躁度、停顿与背景杂音**，或从 10 分钟设备巡检视频中精准定位异常画面时间戳。

## 四、分层课后练习

### 练习 1（基础）：验证图片压缩前后的体积与精度差异
任选一张大于 3 MB 的手机拍照发票或快递面单，分别用原图与 `compress_image_to_base64(max_side=1024)` 传入 `detail="low"` 和 `detail="high"`，对比接口返回的 `usage.prompt_tokens` 与关键单号识别准确率。

### 练习 2（进阶）：实现多轮推理对话的上下文净化器
编写一个通用对话包装类 `ReasoningSession`，内部维护 `messages` 列表：支持流式回调分别输出思考与正文，并确保多轮追问时自动过滤 `reasoning_content`，同时统计每轮的思考耗时与总 Token 消耗。

### 练习 3（架构闭环）：接入终章 `app/agent.py`
思考如何在终章项目 `app/agent.py` 中升级智能体：当用户上传一张“报销发票图”或“报错日志截图”并提出复杂排错/算账问题时，如何编排“多模态提取 -> 路由判断 -> 推理模型深度决策”的完整闭环？

::: details 点击查看参考答案与设计思路

**练习 1 参考观察**
- `detail="low"` 固定消耗极少 Token（如 85 tokens），通常无法看清发票代码、税号等小字，适合做“先判断是不是发票”的前置过滤；确认是有效票据后再用压缩至 `1024~1280px` 的图走 `detail="high"` 精提取，兼顾准确率与成本。

**练习 2 参考实现**
```python
import time
from typing import Callable

class ReasoningSession:
    def __init__(self, client, model: str = "deepseek-reasoner"):
        self.client = client
        self.model = model
        self.messages: list[dict] = []

    def ask(
        self,
        user_text: str,
        on_reasoning: Callable[[str], None] | None = None,
        on_content: Callable[[str], None] | None = None,
    ) -> dict:
        self.messages.append({"role": "user", "content": user_text})
        t0 = time.perf_counter()
        stream = self.client.chat.completions.create(
            model=self.model,
            messages=self.messages,
            stream=True,
            stream_options={"include_usage": True},
        )
        content_parts, usage = [], None
        for chunk in stream:
            if chunk.usage:
                usage = chunk.usage
            if not chunk.choices:
                continue
            delta = chunk.choices[0].delta
            if getattr(delta, "reasoning_content", None) and on_reasoning:
                on_reasoning(delta.reasoning_content)
            if delta.content:
                content_parts.append(delta.content)
                if on_content:
                    on_content(delta.content)

        final_answer = "".join(content_parts)
        # 仅保存正文，防止 reasoning_content 污染后续轮次
        self.messages.append({"role": "assistant", "content": final_answer})
        return {"answer": final_answer, "elapsed_sec": round(time.perf_counter() - t0, 2), "usage": usage}
```

**练习 3 终章 `app/agent.py` 闭环思路**
1. **输入层（多模态预处理）**：在 `app/agent.py` 入口检测附件；若含图片，先调用 `compress_image_to_base64` 压缩，并由高性价比视觉模型（`gpt-4.1-mini` 等）按 Pydantic Schema 提取出结构化文本上下文（单号、金额、报错栈）。
2. **路由层（快慢模型分流）**：对简单查询（如查订单状态）直接走快模型 + Tool Calling；对涉及多步核对、金额核算、跨文件根因定位的任务，将视觉提取后的 JSON 与用户问题一起交给推理模型（`o4-mini` / `deepseek-reasoner`）决策。
3. **记忆层（历史净化）**：写入 `app/agent.py` 会话记忆时，只持久化结构化摘要与最终 `content`，不存原始 Base64 大图，也不存推理模型的 `reasoning_content`，避免上下文膨胀。

:::
