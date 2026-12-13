---
title: 10. 本地免费跑模型（Ollama）与低代码平台（Dify）
order: 10
---

# 10. 本地免费跑模型（Ollama）与低代码平台（Dify）

调用云端闭源 API 虽快，但在企业真实落地中常面临三道硬门槛：**敏感数据不能出内网**、**高频调用账单飙升**、**业务方想自己调 Prompt 和知识库**。本章带你打通「本地开源推理（Ollama）」与「低代码编排（Dify）」两大利器，并掌握 2025-2026 年企业最主流的 **Hybrid 混合开发架构**。

在动手改造代码前，你可以先运行本仓库配套脚本体验基础调用：

```bash
python examples/08_multimodal_and_ollama.py
```

## 一、本地开源模型硬件与量化选型指南

跑本地大模型最常踩的坑是盲目拉取超大参数模型导致显存爆炸（OOM）或退化为纯 CPU 龟速推理。选型只需先搞懂两个核心概念：**参数量**与 **GGUF 量化**。

- **参数量（7B / 14B / 32B）**：代表模型权重数量（单位：十亿）。参数越大，复杂推理与代码能力越强，但所需显存和计算带宽线性增长。
- **GGUF 量化（FP16 / Q8_0 / Q4_K_M）**：通过降低权重数值精度换取显存压缩。
  - `FP16`（16 位浮点）：原始半精度，约 2 字节/参数，效果无损但显存占用高。
  - `Q8_0`（8 位量化）：约 1 字节/参数，精度几乎无损，适合对准确度要求极高的场景。
  - `Q4_K_M`（4 位混合精度量化）：约 0.55~0.6 字节/参数，**Ollama 默认量化规格**，体积缩减约 70% 而效果保留 95% 以上，性价比最高。

**显存估算经验公式**：`实际显存占用(GB) ≈ 参数量(B) × 单参数字节数 × 1.2`。额外的 20% 用于存放 **KV Cache（上下文缓存）** 与框架运行时开销；若将上下文窗口调至 32K 以上，需再额外预留 2~6 GB 显存。

### 8G / 16G / 32G / 64G 硬件选型对照表

| 硬件显存 / 统一内存 | 推荐对话与推理模型（Ollama Tag） | 推荐本地 Embedding 模型 | 建议量化 | 典型适用场景 |
| :--- | :--- | :--- | :--- | :--- |
| **8 GB**（入门独显 / 8G Mac） | `qwen2.5:7b`、`qwen3:8b`、`deepseek-r1:7b` | `nomic-embed-text`（约 0.3 GB） | `Q4_K_M` | 个人学习、简单摘要、本地代码补全 |
| **16 GB**（RTX 4060 Ti 16G / 16G Mac） | `qwen2.5:14b`、`qwen3:14b`、`deepseek-r1:14b` | `bge-m3`（约 1.2 GB，多语言极强） | `Q4_K_M` | 日常主力开发、本地 RAG、结构化信息提取 |
| **32 GB**（RTX 5090 / 32G-36G Mac） | `qwen2.5:32b`、`qwen3:32b`、`deepseek-r1:32b` | `bge-m3` | `Q4_K_M` / `Q8_0`（14B） | 复杂逻辑推理、长文档深度分析、小团队内网助手 |
| **64 GB+**（双卡 3090/4090 / 64G+ Mac） | `qwen3:32b`（Q8_0）、`deepseek-r1:70b`（Q4_K_M） | `bge-m3` + Reranker | `Q8_0` / `Q4_K_M` | 企业部门级私有推理、多模型并行常驻 |

> **硬件差异提示**：NVIDIA 独显依赖显存带宽，模型完整装入 VRAM 时速度极快，超出显存会自动卸载部分层到系统内存（速度骤降）；Apple Silicon（M 系列芯片）采用统一内存，默认可将约 75% 的总内存分配给 GPU，非常适合大参数模型低成本部署。

## 二、Ollama 工程进阶用法

Ollama 底层基于 `llama.cpp`，将 GGUF 模型管理、GPU 调度与 OpenAI 兼容 API 封装得像 Docker 一样简洁。

### 2.1 高频命令全集

```bash
ollama pull qwen2.5:7b             # 拉取指定模型（默认 Q4_K_M）
ollama pull bge-m3                 # 拉取多语言向量模型
ollama run qwen2.5:7b              # 启动交互式终端对话
ollama list                        # 查看本地已下载的所有模型及体积
ollama ps                          # 实时查看正在驻留显存的模型及 GPU/CPU 比例
ollama show qwen2.5:7b --modelfile # 导出模型底层的 Modelfile 配置与模板
ollama rm qwen2.5:7b               # 删除不再使用的模型释放磁盘空间
```

排查「为什么突然变慢」时，第一时间执行 `ollama ps`：如果 `PROCESSOR` 列显示 `45% CPU / 55% GPU`，说明显存不足触发了部分 CPU 卸载，应换用更小参数或降低上下文长度。

### 2.2 核心环境变量配置

默认配置只适合单人本机测试；若要提供给局域网同事、Docker 容器（如 Dify）或并发脚本调用，必须调整环境变量：

| 环境变量 | 默认值 | 推荐工程配置 | 核心作用 |
| :--- | :--- | :--- | :--- |
| `OLLAMA_HOST` | `127.0.0.1:11434` | `0.0.0.0:11434` | 开放局域网与 Docker 容器访问（注意配合防火墙） |
| `OLLAMA_KEEP_ALIVE` | `5m` | `30m` 或 `-1` | 模型空闲后在显存中的驻留时长（`-1` 永不卸载，`0` 用完即卸） |
| `OLLAMA_NUM_PARALLEL` | `1`（视后端而定） | `2` ~ `4` | 单个模型允许同时处理的并发请求数（增大需额外 KV Cache 显存） |
| `OLLAMA_MAX_LOADED_MODELS` | `1` ~ `3` | `2` | 最多同时驻留显存的模型数（例如对话模型 + Embedding 模型共存） |
| `OLLAMA_MODELS` | 用户主目录 | `/data/ollama/models` | 自定义模型磁盘存储目录，避免撑爆系统盘 |

Linux / macOS 临时启动示例（生产环境建议写入 `systemd` 服务或 `launchctl`）：

```bash
OLLAMA_HOST=0.0.0.0:11434 OLLAMA_KEEP_ALIVE=30m OLLAMA_NUM_PARALLEL=2 ollama serve
```

### 2.3 用 Modelfile 定制专属模型

`Modelfile` 类似 `Dockerfile`，可以把业务系统的 **System Prompt**、**上下文长度（`num_ctx`）** 和 **温度（`temperature`）** 固化成一个独立的本地模型镜像，省去客户端重复传参。

新建文件 `Modelfile`：

```dockerfile
FROM qwen2.5:7b

# 显式扩大上下文窗口（Ollama 默认多为 2048/4096，处理长文档和 RAG 建议调至 8192+）
PARAMETER num_ctx 8192
# 降低随机性，适合代码审查与信息抽取
PARAMETER temperature 0.2

SYSTEM """
你是一名资深后端架构师，专精 Python 与分布式系统。
请严格按以下格式审查用户输入的代码：
1. 潜在 Bug 或安全隐患
2. 性能瓶颈
3. 精简后的改进代码片段
输出保持客观、简洁，不寒暄。
"""
```

构建并运行专属模型：

```bash
ollama create code-reviewer -f ./Modelfile
ollama run code-reviewer "审查这段 SQL 拼接代码：f'SELECT * FROM users WHERE id={uid}'"
```

### 2.4 Python OpenAI SDK 无缝对接实战

Ollama 原生兼容 OpenAI 接口协议，只需把 `base_url` 指向本地 `http://localhost:11434/v1`（`api_key` 填任意非空字符串即可）。下面一段代码完整覆盖 **本地对话**、**本地 Embedding** 与 **结构化 JSON Schema 输出**：

```python
from openai import OpenAI
from pydantic import BaseModel

client = OpenAI(base_url="http://localhost:11434/v1", api_key="ollama")

# 1. 本地对话补全（可直接使用 Modelfile 构建的 code-reviewer 或原生模型）
chat_resp = client.chat.completions.create(
    model="qwen2.5:7b",
    messages=[{"role": "user", "content": "用一句话解释什么是量化推理"}],
    temperature=0.3,
)
print("对话输出:", chat_resp.choices[0].message.content)

# 2. 本地 Embedding 向量化（零 API 费用，构建本地 RAG 必备）
emb_resp = client.embeddings.create(
    model="bge-m3",
    input=["Ollama 支持局域网共享模型", "Dify 可以通过 API 被 Python 调用"],
)
print("向量维度:", len(emb_resp.data[0].embedding))

# 3. 结构化输出（利用 JSON Schema 约束输出，杜绝正则解析报错）
class TicketInfo(BaseModel):
    category: str
    priority: str
    summary: str

schema_resp = client.chat.completions.create(
    model="qwen2.5:7b",
    messages=[
        {"role": "user", "content": "提取工单信息：线上支付接口超时 504，影响全部下单用户，请立刻处理！"}
    ],
    temperature=0,
    response_format={
        "type": "json_schema",
        "json_schema": {
            "name": "ticket_info",
            "schema": TicketInfo.model_json_schema(),
            "strict": True,
        },
    },
)
ticket = TicketInfo.model_validate_json(schema_resp.choices[0].message.content)
print("结构化结果:", ticket.model_dump())
```

> 跑完上述代码后，别忘了对照运行 `python examples/08_multimodal_and_ollama.py`，加深对本地多模态与统一客户端封装的理解。

## 三、个人本地 vs 企业私有化部署选型

随着业务从「个人玩具」走向「百人并发生产系统」，推理引擎选型必须升级。以下是三大主流开源推理方案的横向对比：

| 对比维度 | Ollama | LM Studio | vLLM / SGLang |
| :--- | :--- | :--- | :--- |
| **核心定位** | 个人与小团队极简命令行推理服务 | 桌面端图形化模型调试工作台 | Linux 多卡 GPU 高吞吐生产推理引擎 |
| **底层技术** | `llama.cpp`（GGUF 量化） | `llama.cpp` / MLX | **Continuous Batching** + **PagedAttention** / RadixAttention |
| **上手门槛** | 极低（一条命令启动） | 极低（纯 GUI 点击下载运行） | 中高（需 Linux + CUDA 环境与显存参数调优） |
| **高并发吞吐** | 低~中（适合 1~10 并发） | 低（主打单人交互调试） | **极高**（支持数十至数百并发，多卡 Tensor Parallel） |
| **最佳适用阶段** | 本地开发、POC 验证、内网轻工具 | 非技术人员体验、Prompt 直观对比 | 企业级生产私有化部署、高并发 API 网关 |

**为什么生产环境最终要上 vLLM / SGLang？**
传统推理框架采用静态批处理，必须等整批请求里最长的一条生成完毕才能释放显存；而 **vLLM** 通过 **Continuous Batching（连续批处理）** 在每个 Token 生成步动态插队/释放请求，结合 **PagedAttention（分页注意力）** 像操作系统管理虚拟内存一样管理 KV Cache，几乎消除显存碎片，在多卡 GPU 上可将并发吞吐提升数倍至十倍以上。**SGLang** 则在多轮对话与 Agent 场景下通过 RadixAttention 自动复用公共前缀缓存，进一步压低首字延迟（TTFT）。

## 四、Dify 低代码平台深度剖析与「混合开发」架构

推理引擎解决的是「模型跑起来」，而 **Dify** 解决的是「如何快速把模型变成可运营的 AI 应用」。

### 4.1 Dify 核心能力与 Docker Compose 一键部署

Dify 集成了企业 AI 应用最常重复造轮子的四大基础设施：
1. **RAG 知识库引擎**：内置 PDF/Word/Markdown 解析、父子分段、向量+全文混合检索与 Rerank 重排，支持可视化查看召回命中片段。
2. **Workflow / Chatflow 可视化编排**：通过拖拽 LLM、知识检索、条件分支、HTTP 请求、代码执行节点构建复杂业务逻辑。
3. **Prompt IDE 与调试台**：同一界面横向对比不同模型、调整温度与变量，版本一键发布与回滚。
4. **可观测性日志监控**：自动记录每次调用的输入输出、节点耗时、Token 消耗与用户点踩反馈。

**Docker Compose 本地一键部署**（最低要求 2 核 CPU、4 GB 内存、Docker Compose v2）：

```bash
# 1. 拉取官方发布分支（建议指定稳定 release tag）
git clone --depth 1 https://github.com/langgenius/dify.git
cd dify/docker

# 2. 生成环境变量配置（新版本若含沙箱密钥项，按 .env.example 注释补全随机字符串）
cp .env.example .env

# 3. 后台一键启动（包含 Web、API、Worker、PostgreSQL、Redis、Weaviate 向量库）
docker compose up -d
```

启动完成后访问 `http://localhost/install` 初始化管理员账号。

> **高频避坑**：在 Dify「设置 → 模型供应商 → Ollama」中填写基础 URL 时，**绝对不要填 `localhost:11434`**（那指向 Dify 容器自身）！Docker Desktop（macOS / Windows）请填 `http://host.docker.internal:11434`，Linux 宿主机请先确认 `OLLAMA_HOST=0.0.0.0:11434` 并填写宿主机局域网 IP。

### 4.2 低代码平台 vs 纯 Python 代码深度对比

| 评估维度 | Dify 低代码平台 | 纯 Python 代码（FastAPI + SDK / LangGraph） |
| :--- | :--- | :--- |
| **原型验证速度** | **极快**（小时级搭出 RAG + 工作流） | 较慢（需手写接口、切片、状态管理与监控） |
| **业务/产品参与度** | **极高**（产品经理可直接改 Prompt、传文档） | 低（任何文案微调都要研发改代码发版） |
| **复杂逻辑与 Git 协作** | 弱（复杂循环/异步编排难维护，DSL Diff 可读性差） | **极强**（完整单元测试、Code Review、CI/CD） |
| **系统集成与鉴权** | 局限（细粒度 RBAC、事务落库、内部微服务集成不便） | **完全可控**（直接对接企业数据库、MQ 与鉴权体系） |

### 4.3 2025-2026 企业最佳实践：Hybrid 混合开发架构

真实企业项目既不想让研发天天帮产品改 Prompt，也不想把核心鉴权与数据库事务塞进低代码画布。因此，**Hybrid 混合架构**已成为主流解法：**「Python 后端管业务与工程边界，Dify 管 Prompt 与知识库运营」**。

```mermaid
flowchart LR
    U["前端 / 业务客户端"] --> B["Python 业务后端 (鉴权 / 限流 / 事务落库)"]
    B -->|"HTTP / SSE API"| D["Dify Workflow (可视化编排 Prompt 与 RAG 知识库)"]
    D -->|"OpenAI 兼容接口"| M["推理网关 (Ollama / vLLM / 云端模型)"]
```

**Python 业务后端调用 Dify Workflow API（SSE 流式完整示例）**：

在 Dify 应用发布后，进入左侧「访问 API」获取 `API Key`（形如 `app-xxxx`）与服务地址，即可通过 `POST /v1/workflows/run` 集成到现有后端：

```python
import json
import requests

DIFY_URL = "http://localhost/v1/workflows/run"
DIFY_API_KEY = "app-your-workflow-api-key"

def run_dify_workflow_stream(query: str, user_id: str) -> str:
    headers = {
        "Authorization": f"Bearer {DIFY_API_KEY}",
        "Content-Type": "application/json",
    }
    payload = {
        "inputs": {"user_query": query},  # 键名需与 Dify 开始节点的变量名严格一致
        "response_mode": "streaming",     # 推荐 streaming，也可设为 blocking 同步返回
        "user": user_id,                  # 透传业务端用户标识，便于 Dify 日志审计
    }

    full_answer = []
    with requests.post(DIFY_URL, headers=headers, json=payload, stream=True, timeout=60) as resp:
        resp.raise_for_status()
        for raw_line in resp.iter_lines(decode_unicode=True):
            if not raw_line or not raw_line.startswith("data: "):
                continue
            event_data = json.loads(raw_line[6:])
            event = event_data.get("event")
            if event == "text_chunk":
                chunk = event_data["data"].get("text", "")
                print(chunk, end="", flush=True)
                full_answer.append(chunk)
            elif event == "workflow_finished":
                outputs = event_data["data"].get("outputs", {})
                if not full_answer and outputs:
                    print("\n最终输出:", outputs)
            elif event == "error":
                raise RuntimeError(f"Dify 执行失败: {event_data.get('message')}")
    return "".join(full_answer)

if __name__ == "__main__":
    run_dify_workflow_stream("总结一下企业私有化部署何时需要从 Ollama 切换到 vLLM？", user_id="u_10086")
```

## 五、分层课后练习

### 基础题：硬件评估与 Modelfile 定制
1. 根据你当前电脑的显存/统一内存大小，从选型表中挑出一个最匹配的对话模型与一个 Embedding 模型，执行 `ollama pull` 并用 `ollama ps` 确认是否 100% 跑在 GPU 上。
2. 编写一个 `Modelfile`，将 `num_ctx` 设为 `8192`、`temperature` 设为 `0.1`，定制一个「Git Commit 规范生成器」模型，并运行 `python examples/08_multimodal_and_ollama.py` 验证本地调用链路。

::: details 参考答案
1. 以 16 GB 内存设备为例：`ollama pull qwen2.5:14b`（或更轻量的 `qwen2.5:7b`）与 `ollama pull bge-m3`。运行对话后在另一终端执行 `ollama ps`，观察 `PROCESSOR` 列是否为 `100% GPU`。
2. `Modelfile` 示例：
```dockerfile
FROM qwen2.5:7b
PARAMETER num_ctx 8192
PARAMETER temperature 0.1
SYSTEM "根据用户的代码改动描述，只输出一条符合 Conventional Commits 规范的中文提交信息（如 feat(auth): 增加刷新令牌机制），不要附加解释。"
```
构建命令：`ollama create git-commit-bot -f ./Modelfile`。
:::

### 进阶题：Dify 接入本地 Ollama 构建 RAG 问答
使用 Docker Compose 启动本地 Dify，在模型供应商中接入宿主机 Ollama 的对话模型与 `bge-m3` 向量模型，上传一份本教程的 Markdown 文件到知识库，搭建一个包含「知识检索 → LLM」节点的 Workflow 并在预览区完成提问。

::: details 参考答案
1. 宿主机启动 Ollama 时确保 `OLLAMA_HOST=0.0.0.0:11434`。
2. 在 Dify「设置 → 模型供应商 → Ollama」添加模型，基础 URL 填 `http://host.docker.internal:11434`（Linux 填宿主机内网 IP），分别添加 LLM 模型与 Text Embedding 模型（`bge-m3`）。
3. 创建知识库上传文档并选择 `bge-m3` 索引；新建 Workflow，串联「开始（输入 `query`）→ 知识检索 → LLM（将检索 `result` 注入上下文）→ 结束」，发布后即可测试。
:::

### 挑战题：基于 Hybrid 架构封装生产级后端接口
用 FastAPI 编写一个 `/api/ask` 接口，接收前端请求后完成三件事：校验自定义请求头 `X-Token`、以 SSE 流式方式调用上题发布的 Dify Workflow API 并将 `text_chunk` 实时转发给前端、在 `workflow_finished` 后将 `user_id`、问题与完整回答写入本地 SQLite 日志表。

::: details 参考答案
核心实现思路：
1. 使用 FastAPI 的 `StreamingResponse(..., media_type="text/event-stream")` 向前端透传流式文本。
2. 在接口依赖项（`Depends`）中校验 `X-Token`，拒绝未授权访问。
3. 在生成器函数内部遍历 `requests.post(..., stream=True)` 返回的 SSE 行：遇到 `text_chunk` 立即 `yield f"data: {chunk}\n\n"` 同时追加到列表缓冲；遇到 `workflow_finished` 时，将缓冲拼接后的完整文本与 `user_id` 异步或同步写入 SQLite，做到「业务鉴权与审计归 Python，Prompt 与知识库演进归 Dify」。
:::
