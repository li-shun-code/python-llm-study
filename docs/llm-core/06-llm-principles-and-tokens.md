---
title: 06. 大白话看懂大模型原理、Token 与核心参数
order: 6
---

# 06. 大白话看懂大模型原理、Token 与核心参数

写 Prompt 时为什么模型偶尔会一本正经地胡说八道？为什么输入 1 万字和输出 1 万字的耗时、价格差好几倍？为什么改个 `temperature` 回答风格就截然不同？

把大模型当黑盒也能调 API，但一旦遇到**延迟飙升、账单暴涨、输出截断、格式跑偏**，不懂底层机制就只能靠玄学盲调。这一章用工程视角把大模型的推理链路、分词器、采样参数、上下文窗口和前缀缓存一次讲透。

## 一、Transformer 自回归推理的本质：接龙游戏与两阶段引擎

大语言模型（LLM）的核心工作只有一个：**根据前文，预测下一个最可能出现的 Token，然后把它拼回前文，再预测下一个**。这个循环叫**自回归生成（Autoregressive Generation）**。

很多人以为模型是“先想好整段话再吐出来”，其实在 GPU 内部，一次完整请求被严格拆成两个性能特征完全不同的阶段：

1. **Prefill（预填充阶段）**：模型一次性**并行**读完你的全部输入（System Prompt + 历史对话 + 当前问题），算出所有输入 Token 之间的注意力关系，并把中间计算结果存进显存的 **KV Cache（键值缓存）**，最后吐出第 1 个输出 Token。这个阶段是**计算密集型**，决定了 **TTFT（Time To First Token，首字延迟）**。
2. **Decode（解码阶段）**：从第 2 个输出 Token 开始，模型进入**逐字串行**模式。每次只把刚生成的 1 个 Token 喂进去，直接复用显存里的 KV Cache（免去重复计算前文），算出下一个 Token 后再追加到 KV Cache 中，直到遇到停止符。这个阶段是**显存带宽密集型**，决定了 **TPS（Tokens Per Second，生成速度）**。

```mermaid
flowchart LR
    A["完整输入 Prompt (System + 历史 + 问题)"] --> B["Prefill 阶段：并行计算输入"]
    B --> C["写入 KV Cache (显存)"]
    C --> D["输出第 1 个 Token (决定 TTFT)"]
    D --> E["Decode 阶段：串行逐字生成"]
    E --> F{"遇到停止符或上限?"}
    F -- "否：拼回并更新 KV Cache" --> E
    F -- "是：返回 finish_reason" --> G["结束响应 (全程决定 TPS)"]
```

理解了“并行 Prefill + 串行 Decode + 概率接龙”，大模型最常见的四大“怪现象”瞬间就有了答案：

- **为什么会“幻觉”（一本正经胡说八道）**：模型不是在查数据库，而是在做概率接龙。面对冷门或训练语料缺失的问题，它依然会选出“语法最通顺、概率最高”的下一个词，于是就编造出了看似专业的假论文或假 API。
- **为什么 API 是“无状态”的**：模型本身没有长期记忆，每次 HTTP 请求结束后 KV Cache 默认释放。多轮对话之所以显得“记得住”，是因为客户端每次都把**完整历史记录**重新拼进输入发给模型。
- **为什么数不清字母（如 strawberry 有几个 r）**：模型看到的不是单个字母，而是切分后的整数 Token ID（例如 `str` + `aw` + `berry`）。它看不到词块内部的字母索引，就像让你盲猜一个汉字拆开有几画一样容易出错。
- **为什么几乎所有 AI 应用都用流式输出（SSE）**：因为 Decode 是逐 Token 串行生成的，生成 500 字可能要 10 秒。如果等全生成完再返回，用户会以为卡死了；开启 `stream=True` 后，每 Decode 出一个 Token 就推送一个，TTFT 只要几百毫秒，体感快得多。

## 二、Tokenizer 与 BPE 分词深潜

计算机只认数字，不认文字。**Tokenizer（分词器）**就是负责把文本切分成最小语义单元 **Token**，并映射成词表整数 ID 的翻译官。

### 1. BPE（Byte Pair Encoding）的核心原理

现代主流大模型（GPT 系列、Claude、Llama 3、DeepSeek）几乎都采用 **Byte-Level BPE（字节级字节对编码）** 算法构建词表，核心思路非常朴素：

1. **字节打底**：先把所有文本转成 UTF-8 字节序列（基础词表 256 个字节），保证任何生僻字、Emoji、外语都不会出现“未知词（UNK）”报错。
2. **高频合并**：在海量语料中统计相邻字符对的出现频率，把最常一起出现的组合并成一个新 Token（例如 `t` + `h` → `th`，`th` + `e` → `the`）。
3. **循环定容**：重复合并直到词表达到目标大小（如 GPT-4 的 `cl100k_base` 约 10 万词，GPT-4o 的 `o200k_base` 约 20 万词）。

### 2. 中英文、代码与 JSON 的 Token 消耗规律

| 内容类型 | 典型消耗比例 | 工程注意点 |
| :--- | :--- | :--- |
| 英文常规文本 | 约 1 Token ≈ 0.75 个单词（约 4 字符） | 高频词通常占 1 Token，长词会被拆成词根+词缀 |
| 中文常规文本 | 约 1~2 个汉字 ≈ 1 Token（旧词表约 1 字 1.5 Token） | `o200k_base` 及国产模型对中文更省；生僻字可能拆成 2~3 个字节 Token |
| 代码与缩进 | 缩进空格与符号消耗可观 | 4 空格缩进比 2 空格或 Tab 更费 Token，但部分新分词器已把连续空格合并为单 Token |
| JSON 结构化数据 | 重复 Key、引号、花括号占大量额度 | 批量传数组数据时，用 CSV/Markdown 表格或精简 Key 名通常可省 20%~40% Token |

<AnimDiagram
  file="token-sampling.html"
  title="Token 分词、Temperature 概率分布与流式输出演示"
  height="540"
  caption="小实验：先把温度拉到 0.15 点两次采样，再拉到 1.50 点两次采样，对比 AI 回答的变化！"
/>

### 3. 实战：用 `tiktoken` 精确计量与安全截断

千万别用 `len(text)` 估算上下文长度！线上系统做 RAG 拼接或防超窗截断时，必须使用与模型匹配的分词器（如 OpenAI 开源的 `tiktoken`）按真实 Token 数精确裁剪：

```python
import tiktoken

# GPT-4o / o1 / o3 系列使用 o200k_base；GPT-4 / GPT-3.5 使用 cl100k_base
enc = tiktoken.get_encoding("o200k_base")

def count_tokens(text: str) -> int:
    return len(enc.encode(text))

def truncate_by_tokens(text: str, max_tokens: int) -> str:
    """按 Token 上限安全截断文本，避免中文多字节字符被腰斩乱码"""
    token_ids = enc.encode(text)
    if len(token_ids) <= max_tokens:
        return text
    return enc.decode(token_ids[:max_tokens])

samples = [
    "Hello, large language models!",
    "大白话看懂大模型原理与Token机制",
    '{"user_id": 10086, "status": "active", "tags": ["llm", "rag"]}'
]
for s in samples:
    ids = enc.encode(s)
    print(f"字符数={len(s):2d} | Token数={len(ids):2d} | 文本={s}")

long_text = "人工智能工程实战教程：" * 50
print("截断后 Token 数:", count_tokens(truncate_by_tokens(long_text, 20)))
```

下面直接在浏览器里跑一遍分词实验，感受不同文本的切分细节：

<PythonRunner preset="ch06-tokens" />

## 三、采样策略深潜：模型如何选出下一个词

每到 Decode 一步，模型最后一层会给词表里的全部 Token（比如 20 万个词）各打一个原始分数，叫 **Logits**。接下来通过**采样管道**决定最终输出哪个词：

```text
Logits (原始打分 z_i)
  ──▶ 除以 temperature (T) ──▶ Softmax 归一化为概率 P_i
  ──▶ top_k / top_p 过滤低概率长尾词
  ──▶ frequency / presence penalty 调整已出现词的分数
  ──▶ 按剩余概率随机抽样出 1 个 Token
```

### 1. 核心采样参数解析

- **`temperature`（温度，通常 `0.0 ~ 2.0`）**：在 Softmax 之前缩放 Logits，核心公式为 `P_i = exp(z_i / T) / sum(exp(z_j / T))`。
  - **低温（如 `0.0 ~ 0.3`）**：放大高分与低分的差距（锐化分布），第一名概率逼近 100%，输出极度稳定、确定，适合代码、抽取、分类。
  - **高温（如 `0.8 ~ 1.2`）**：抹平分数差距（平滑分布），二三名也有机会被抽中，文风更有创意，但超过 `1.3` 后极易胡言乱语。
- **`top_p`（核采样 Nucleus Sampling，通常 `0.0 ~ 1.0`）**：把所有候选词按概率从高到低排序，只保留累计概率刚好达到 `p` 的最小词集合，其余直接剔除。**工程铁律**：官方建议 `temperature` 和 `top_p` **只调其中一个**，不要同时魔改，以免效果叠加难以排查。
- **`top_k`（截断采样）**：硬性只保留概率最高的前 `k` 个候选词（如 `top_k=40`）。Anthropic Claude、Google Gemini 与开源推理框架（vLLM）均支持，OpenAI Chat API 默认不暴露该参数。
- **`frequency_penalty` 与 `presence_penalty`（`-2.0 ~ 2.0`）**：
  - `frequency_penalty`（频率惩罚）：按词**出现次数**成比例扣分，专门治“车轱辘话”和复读机。
  - `presence_penalty`（存在惩罚）：只要某词**出现过至少一次**就扣固定分，鼓励模型不断引入新话题，适合头脑风暴。
- **`seed`（随机种子）**：固定抽样随机数，用于回归测试与复现。受 GPU 浮点并行不确定性影响，`seed` 只能做到尽力复现，生产环境需配合 `system_fingerprint` 判断后端环境是否变化。

### 2. 必看的 `finish_reason` 工程含义

调用 API 后**绝对不能只取 `content` 而不检查 `finish_reason`**，它直接告诉你生成为何终止：

- `stop`：正常结束（模型自然输出了停止符或命中自定义 `stop` 序列）。
- `length`：**触发 `max_tokens` 或上下文上限被强行腰斩！** 如果你要求返回 JSON，此时一定是残缺 JSON，解析必报错，必须调大 `max_tokens` 或做续写处理。
- `tool_calls`：模型决定调用外部工具/函数，此时 `content` 通常为空，需要去解析 `tool_calls` 字段执行函数再把结果回传。
- `content_filter`：触发平台安全风控被拦截，业务层应给出友好兜底提示。

### 3. 分场景参数配置矩阵

| 业务场景 | `temperature` | `top_p` | 惩罚参数 | 核心目标 |
| :--- | :--- | :--- | :--- | :--- |
| JSON 抽取 / 分类 / SQL 生成 | `0.0 ~ 0.1` | `1.0`（默认） | `0` | 最高确定性与格式合规率 |
| 代码编写 / Debug / 技术文档 | `0.1 ~ 0.3` | `1.0`（默认） | `0` | 逻辑严谨，减少幻觉与语法错误 |
| 通用客服 / 知识库 RAG 问答 | `0.3 ~ 0.5` | `0.9 ~ 1.0` | `0` | 忠于检索材料，语言自然不死板 |
| 文案写作 / 故事创作 / 营销标题 | `0.7 ~ 1.0` | `0.9 ~ 0.95` | `presence: 0.2 ~ 0.6` | 激发多样性，避免套话重复 |

## 四、上下文窗口与「大海捞针 / Lost in the Middle」效应

模型的 **Context Window（上下文窗口）** 是单次请求能容纳的最大 Token 总量，**包含全部输入 + 模型输出**（即 `input_tokens + output_tokens <= context_window`）。

如今 128K、200K 甚至 1M 窗口已成标配，但工程实战中有一条反直觉的铁律：**窗口大，不代表你应该把它塞满。**

1. **Lost in the Middle（中间迷失效应）**：大模型对上下文的注意力呈明显的 **U 型曲线**——放在**最开头**（System Prompt）和**最末尾**（最新提问）的信息召回率最高，而埋在长上下文**正中间**的关键事实，模型极易视而不见。
2. **上下文腐烂（Context Rot）与成本爆炸**：无关噪音越多，注意力机制越分散，推理准确率反而下降；同时 Prefill 计算量随输入长度增长，TTFT 延迟和账单会一起飙升。

### 标准上下文窗口预算分配表（以 128K 窗口、实际控制 32K 高效区为例）

| 区块 | 建议预算占比 | 放置位置 | 工程管理策略 |
| :--- | :--- | :--- | :--- |
| System Prompt + 工具定义 | 10% ~ 15% | 最开头 | 精炼指令，保持高度静态以命中前缀缓存 |
| RAG 检索片段 / 参考文档 | 40% ~ 50% | 中前部 | 经 Rerank 重排，把最相关的 Top-3 放在首尾两端 |
| 多轮对话历史 | 20% ~ 25% | 中后部 | 滑动窗口保留最近 N 轮 + 早期对话异步压缩摘要 |
| 当前用户输入 + 预留输出 (`max_tokens`) | 15% ~ 20% | 最末尾 | 显式设置 `max_tokens` 防止失控吐字，防触顶截断 |

## 五、Prompt Caching（前缀缓存）底层原理与省钱架构

在 Agent 和 RAG 应用里，每次对话都要重复发送几千 Token 的 System Prompt、几十个工具 Schema 和背景文档。**Prompt Caching（前缀缓存）** 的底层原理非常直接：服务端把你请求开头的 **KV Cache 计算结果持久化缓存一段时间**（通常 5 分钟，命中后自动续期）。下次请求到来时，只要**从第 1 个 Token 开始的前缀完全一字不差**，服务端直接跳过 Prefill 计算并大幅降价（通常降价 **50% ~ 90%**）。

### 决定缓存生死的黄金排布架构

因为前缀缓存要求**严格前缀匹配（只要开头改了 1 个字符，后面所有缓存全部失效）**，组装 Prompt 必须遵循 **“静态前置、动态后置”** 原则：

```text
[绝对静态区 - 稳定命中缓存]
  1. System Prompt（角色设定、核心规则）
  2. Tools / Function Calling 工具定义列表
  3. 固定的 Few-Shot 示例或不变的知识库文档
──────────────────── 缓存断点 (Cache Breakpoint) ────────────────────
[高频动态区 - 每次请求变化]
  4. 当前时间戳、登录用户 ID、实时状态
  5. 不断增长的多轮对话历史
  6. 用户最新一条提问
```

- **错误写法（把 `当前时间: 2026-12-13 10:42:01` 放在 System Prompt 第 1 行）**：每轮第 1 行时间戳都变，前缀缓存命中率 **0%**。
- **正确写法（静态放最前，时间戳挪到 User Message 末尾）**：第 1 轮写入缓存，后 9 轮静态前缀全部命中缓存，总输入成本直接砍掉 **70% ~ 80%**，TTFT 延迟下降一半以上。

## 六、常见坑 FAQ

- **Q1：把 `temperature` 设为 `0`，模型每次输出就 100% 一模一样吗？**
  不一定。即使 `temperature=0` 且固定 `seed`，分布式 GPU 推理中的并行批处理和浮点运算不确定性仍可能造成微小波动。需要严格确定性时，应结合代码校验与结构化输出。
- **Q2：为什么同样一段中文，换个模型 Token 账单少了一半？**
  不同模型的分词器词表对中文优化程度不同。评估性价比必须看 **“单次任务总费用 = 实际 Token 数 × 单价”**，不能只看每百万 Token 标价。
- **Q3：为什么明明没超过上下文窗口，回复却突然停在半句话？**
  大概率是撞上了默认 `max_tokens`（单次最大输出限制）而不是上下文窗口上限。检查 `finish_reason`，如果是 `length`，调大 `max_tokens` 即可。

## 七、分层课后练习

### 基础题：Token 成本估算与截断排错

某客服系统的请求中，System Prompt 占 800 Token，历史对话占 2,500 Token，用户提问占 200 Token，你设置了 `max_tokens=1000`，调用一个上下文窗口为 `4096` 的模型。请问：这次请求会报错还是正常返回？如果返回到第 596 个 Token 时戛然而止，`finish_reason` 会是什么？

::: details 查看参考答案
总输入为 `800 + 2500 + 200 = 3500` Token。由于 `3500 + 1000 = 4500 > 4096`，部分平台会在请求校验阶段直接报 `context_length_exceeded`；若平台动态压缩最大输出额度（剩余 `596` Token），模型写到第 596 个 Token 时会被强行截断，`finish_reason` 为 `"length"`。
:::

### 进阶题：诊断 Prompt Caching 缓存失效

同事在 `system_prompt` 第 1 行拼接了 `当前会话ID：{session_id}，当前时间：{datetime.now()}`，后面跟着 5000 字固定财务规范，上线后前缀缓存命中率始终为 `0%`。请给出修复方案。

::: details 查看参考答案
`session_id` 和精确时间戳属于每次请求都变化的动态字段，放在最开头会导致从第 1 行就破坏前缀匹配。应将纯静态的角色设定与 5000 字财务规范固定放在 `system_prompt` 最前面，把 `session_id` 和时间戳移到最后一条 `user` 消息的末尾。
:::

### 挑战题：构建带预算保护的滑动窗口裁剪器

用 Python 写一个函数 `trim_messages(messages, max_input_tokens, encoding_name="o200k_base")`，永远保留第 1 条 `system` 消息和最后 1 条 `user` 消息，超出预算时从最早的历史成对丢弃。

::: details 查看参考思路与代码
```python
import tiktoken

def trim_messages(messages: list[dict], max_input_tokens: int, encoding_name: str = "o200k_base") -> list[dict]:
    enc = tiktoken.get_encoding(encoding_name)
    def msg_tokens(m: dict) -> int:
        return len(enc.encode(m["content"])) + 4

    if len(messages) <= 2:
        return messages

    system_msg, latest_user, history = messages[0], messages[-1], messages[1:-1]
    budget = max_input_tokens - msg_tokens(system_msg) - msg_tokens(latest_user)
    kept_history = []
    for m in reversed(history):
        cost = msg_tokens(m)
        if budget - cost < 0:
            break
        kept_history.append(m)
        budget -= cost

    kept_history.reverse()
    if kept_history and kept_history[0]["role"] == "assistant":
        kept_history.pop(0)
    return [system_msg, *kept_history, latest_user]
```
:::
