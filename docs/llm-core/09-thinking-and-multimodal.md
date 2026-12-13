---
title: 09. 推理模型（Thinking）与多模态实战
order: 9
---

# 09. 推理模型（Thinking）与多模态实战

> **本章学习目标**
> 1. 彻底分清 **普通对话模型** 和 **推理模型（Thinking 模型，如 DeepSeek-R1）** 的区别，知道为什么给推理模型写提示词不能照搬老套路。
> 2. 学会用 20 行 Python 代码调用 **多模态大模型**，让 AI 直接“看懂”发票照片、报错截图并提取成 JSON。

## 1. 交互图解：三种主流模型是怎么干活的？

现在的 AI 早就不是“只会纯文字聊天”了。点击下面卡片顶部按钮，直观对比 **普通对话模型、推理模型、多模态模型** 在输入、大脑处理和输出上的区别：

<AnimDiagram
  file="multimodal-and-thinking.html"
  title="普通模型 vs 推理模型 vs 多模态模型交互对比"
  height="380"
  caption="点击上方按钮切换三种主流大模型，观察输入内容、大脑思考方式与输出结果的差异。"
/>

## 2. 推理模型（Thinking 模型）：先在草稿纸验算再开口

像 **DeepSeek-R1**、**OpenAI o3 / GPT-5 Thinking**、**Gemini Thinking** 这类模型，最大的特点是回答前会先输出一段内部思考过程（`reasoning_content`），自己检查有没有算错、漏条件，确认无误后再给出最终答案。

### 给推理模型写提示词的 3 个反直觉技巧

| 维度 | 普通对话模型（如 deepseek-chat） | 推理模型（如 deepseek-reasoner） |
| --- | --- | --- |
| **提示词风格** | 需要你一步步教它：“请先 A、再 B、最后 C” | **直接说清目标、背景和输出要求**，少干预它的思考步骤 |
| **是否需要举很多例子** | 经常需要给 2~3 个范例（Few-shot） | 通常 **0 范例（Zero-shot）** 效果就极好，强塞套路反而限制发挥 |
| **适合什么活** | 客服日常对话、文案改写、简单分类（快且便宜） | 复杂优惠券算账、疑难代码排错、合同条款合规审核 |

```python
# 调用 DeepSeek-R1 推理模型并分别打印“草稿纸思考”与“最终答案”
from openai import OpenAI
import os

client = OpenAI(api_key=os.getenv("OPENAI_API_KEY"), base_url="https://api.deepseek.com")
resp = client.chat.completions.create(
    model="deepseek-reasoner",
    messages=[{"role": "user", "content": "满300减50和8.5折不能叠加，买380元东西怎么选最省钱？"}],
)
msg = resp.choices[0].message
print("【AI 的草稿纸思考过程】\n", getattr(msg, "reasoning_content", ""))
print("\n【最终结论】\n", msg.content)
```

## 3. 多模态实战：让 AI 看懂发票照片和截图

以前想让程序识别一张发票或快递单，得先装复杂的 OCR 文字识别软件，再写一堆正则表达式抠字段。现在直接把图片转成 **Base64 文本**（把图片变成一长串字母数字），连同问题一起塞给多模态模型（如通义千问 `qwen-vl-plus`、GPT-4o、Gemini）就行！

仓库里已经准备好了可直接运行的案例脚本 `examples/08_multimodal_and_ollama.py`（未填 API Key 也能跑演示输出）：

```bash
python examples/08_multimodal_and_ollama.py
```

核心代码只有短短十几行：

```python
import base64
from pathlib import Path

# 1. 把本地图片变成一长串 Base64 字符串
b64_img = base64.b64encode(Path("invoice_sample.jpg").read_bytes()).decode("utf-8")

# 2. 在 messages 里同时放「文字指令」和「图片」
messages = [
    {
        "role": "user",
        "content": [
            {"type": "text", "text": "请识别发票里的公司抬头、金额和日期，用 JSON 返回。"},
            {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{b64_img}"}},
        ],
    }
]
```

## 4. 课后动手练习

1. 运行 `python examples/08_multimodal_and_ollama.py` 查看多模态请求结构与输出结果。
2. 思考一下：如果你在做智能客服系统，用户发来一张“耳机充电仓裂开的照片”问能不能免费换新，你会怎么组合 **多模态模型 + 售后知识库** 来处理？

::: details 💡 点击查看参考答案与思路
组合思路：
1. 先把买家上传的「耳机充电仓裂开照片」转成 Base64，发给多模态模型判断“是运输压损还是人为摔裂”，输出结构化 JSON；
2. 再拿 JSON 里的结论去查售后 RAG 知识库（质量/运输破损由商家承担往返运费，人为损坏走付费维修）；
3. 终章的智能客服项目 `app/agent.py` 里已经完整实现了这套「看图 + 查政策」闭环！
:::
