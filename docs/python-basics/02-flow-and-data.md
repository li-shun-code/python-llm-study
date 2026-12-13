---
title: 02. 让程序会判断、会循环、会存一堆数据
order: 2
---

# 02. 让程序会判断、会循环、会存一堆数据

写大模型应用时，80% 的代码并不是在“调模型”，而是在做三件事：**根据模型返回的状态做分支判断、循环处理成百上千条语料或工具调用、用合适的数据容器组织和清洗 JSON 消息**。

这一章我们既照顾零基础入门的直觉，又把 Python 底层最容易让人踩坑的**真值测试、哈希表复杂度、生成器内存语义、浅拷贝与深拷贝**一次讲透。读完后，你不仅能看懂任意 OpenAI / Agent SDK 的数据结构，还能写出干净、健壮、不爆内存的生产级 Python 代码。

## 1. 流程控制深度精讲

### 1.1 缩进即语法：Python 的代码块规则

在 Java、C++ 或 JavaScript 里，代码块靠花括号 `{}` 包裹；而在 Python 中，**冒号 `:` + 缩进**直接决定了代码的从属关系。

- 官方风格指南 PEP 8 规定统一使用 **4 个空格**作为一级缩进。
- **严禁混用 Tab 和空格**，否则 Python 3 会直接抛出 `TabError: inconsistent use of tabs and spaces in indentation`。

```python
score: float = 0.86

if score >= 0.8:
    print("高置信度命中")
    print("直接进入回答生成阶段")  # 与上一行对齐，同属 if 代码块
print("流程结束")  # 退回顶格，无论条件是否成立都会执行
```

### 1.2 真值测试（Truthiness）与高频陷阱

在 Python 中，**任何对象**都可以直接放进 `if` 或 `while` 条件里做真值判断。根据 Python 官方文档的规范，一个对象默认被视为 `True`，除非它的类定义了 `__bool__()` 返回 `False`，或者定义了 `__len__()` 返回 `0`。

以下内置值会被判定为 **Falsy（假值）**，其余几乎全部为 **Truthy（真值）**：

- 常量：`None`、`False`
- 任何数值类型的零：`0`、`0.0`、`0j`、`Decimal(0)`
- 空序列与空容器：`""`、`[]`、`()`、`{}`、`set()`、`range(0)`

这个特性写起来很优雅，但在调大模型 API 时极易踩坑。最经典的事故发生在**合法的 `0` 值**上：

```python
# 场景：用户显式指定 temperature = 0（确定性输出）
user_config: dict[str, float | None] = {"temperature": 0.0}

# 错误写法：0.0 是 Falsy，会被误判成“用户没传参数”，从而覆盖成 0.7！
temp_wrong = user_config.get("temperature")
if not temp_wrong:
    temp_wrong = 0.7  # Bug! 用户的 0.0 被悄悄篡改了

# 正确写法：明确区分“未提供（None）”与“数值为 0”
temp_right = user_config.get("temperature")
if temp_right is None:
    temp_right = 0.7

print(f"错误结果: {temp_wrong}, 正确结果: {temp_right}")
# 输出: 错误结果: 0.7, 正确结果: 0.0
```

**工程铁律**：判断“容器/字符串是否为空”用 `if not items:`；判断“字段是否为 `None`”永远用 `is None` / `is not None`。

### 1.3 短路求值（Short-Circuit Evaluation）

Python 的逻辑运算符 `and` 和 `or` 具有两个关键特性：

1. **短路特性**：`A and B` 在 `A` 为假时根本不会计算 `B`；`A or B` 在 `A` 为真时根本不会计算 `B`。
2. **返回操作数本身**：它们并不强制返回 `True`/`False`，而是返回**决定最终结果的那个操作数**。

```python
# 1. 利用 and 短路防报错（当 response 为 None 时，不会触发 response.get(...) 异常）
response: dict | None = None
content = response and response.get("content")
print(content)  # None，不会报 AttributeError

# 2. 利用 or 设置非空默认回退值（注意：空字符串 "" 也会触发回退）
raw_model_name = ""
model = raw_model_name or "gpt-4o-mini"
print(model)  # "gpt-4o-mini"

# 3. 切勿对可能为 0 的数值用 or 设默认值，应使用三元表达式
max_retries = 0
retries = max_retries if max_retries is not None else 3
print(retries)  # 0
```

### 1.4 Python 3.10+ 结构化模式匹配：`match-case`

传统多重 `if/elif/else` 在校验嵌套 JSON 结构时非常啰嗦。Python 3.10 引入了结构化模式匹配 `match-case`（PEP 634/636），它不仅能匹配字面量，还能**同时校验结构、自动拆包绑定变量，并附加守卫条件（guard `if`）**。

在开发 AI Agent 时，用 `match-case` 分发工具调用（Tool Calls）或处理 API 状态码极度丝滑：

```python
def dispatch_agent_event(event: dict) -> str:
    match event:
        # 1. 字典映射模式 + 值约束 + 变量捕获
        case {"type": "tool_call", "name": "search_docs", "args": {"query": q}} if q.strip():
            return f"[工具执行] 检索知识库: {q}"

        # 2. 匹配多种状态码（OR 模式 `|`）
        case {"type": "http_error", "status": 429 | 500 | 503 as code}:
            return f"[可重试错误] 服务繁忙或限流 (HTTP {code})，准备指数退避重试"

        # 3. 序列模式匹配（比如解析斜杠命令 ["/model", "deepseek-chat"]）
        case {"type": "command", "tokens": ["/model", model_name]}:
            return f"[系统指令] 切换模型为: {model_name}"

        case {"type": "command", "tokens": ["/clear", *extra]}:
            return f"[系统指令] 清空历史对话（忽略多余参数: {extra}）"

        # 4. 通配符兜底（类似 default）
        case _:
            return f"[未知事件] 跳过处理: {event}"


print(dispatch_agent_event({"type": "tool_call", "name": "search_docs", "args": {"query": "RAG 召回"}}))
print(dispatch_agent_event({"type": "http_error", "status": 429}))
print(dispatch_agent_event({"type": "command", "tokens": ["/model", "gpt-4o"]}))
```

```mermaid
flowchart TD
    E["输入 event 字典"] --> C1{"匹配 tool_call 且 query 非空?"}
    C1 -- 是 --> R1["执行知识库检索"]
    C1 -- 否 --> C2{"匹配 status 为 429/500/503?"}
    C2 -- 是 --> R2["触发指数退避重试"]
    C2 -- 否 --> C3{"匹配 command 序列模式?"}
    C3 -- 是 --> R3["分发系统斜杠指令"]
    C3 -- 否 --> R4["通配符 _ 兜底忽略"]
```

### 1.5 循环控制：`for`、`while`、`break`、`continue` 与 `for...else`

- `for` 循环用于遍历任何**可迭代对象**（列表、字符串、字典、文件流、生成器）。
- `while` 循环用于“不确定具体次数、满足条件就持续运行”的场景（如 Agent 的 ReAct 思考-行动循环，直到输出最终答案或达到最大步数）。
- `continue` 跳过本次剩余代码，直接进入下一轮；`break` 立刻终止整个当前循环。

Python 还有一个常被忽略但极其好用的语法：**`for...else`**。这里的 `else` **不是**和 `if` 配对，而是和 `for` 配对——意思是**“如果循环完整跑完、中途从未触发 `break`，就执行 `else` 块”**。

```python
# 实战场景：在模型候选列表中查找第一个可用节点，找不到时触发兜底
endpoints = [
    {"name": "primary-us", "healthy": False},
    {"name": "backup-sg", "healthy": False},
]

for ep in endpoints:
    if ep["healthy"]:
        print(f"选中节点: {ep['name']}")
        break
else:
    # 只有循环正常结束（没有 break）才会走进这里，省去了额外定义 found = False 标志位
    print("告警：所有模型节点均不可用，降级到本地缓存！")
```

### 1.6 循环必备三件套：`range`、`enumerate`、`zip`

写 Python 循环时，尽量避免 C/Java 风格的 `for i in range(len(items)):`，而是用更地道的内置工具：

```python
# 1. range(start, stop, step)：惰性生成整数序列，不占连续内存
for step in range(1, 6, 2):
    print(f"第 {step} 次重试")  # 1, 3, 5

# 2. enumerate(iterable, start=0)：同时拿到索引和元素
chunks = ["RAG 是检索增强生成。", "向量数据库负责相似度召回。", "重排模型提升精度。"]
for idx, text in enumerate(chunks, start=1):
    print(f"[Chunk #{idx}] {text}")

# 3. zip(*iterables, strict=True)：并行遍历多个序列（Python 3.10+ 支持 strict 校验等长）
questions = ["什么是 Token？", "什么是 Embedding？"]
scores = [0.92, 0.88]
for q, s in zip(questions, scores, strict=True):
    print(f"问题: {q} -> 相关度: {s:.2f}")
```

## 2. 四大核心容器全面吃透

在大模型开发中，你每天打交道的数据本质上就是 Python 四大内置容器的组合：对话历史是 `list[dict]`，函数多返回值与缓存键是 `tuple`，API 请求与响应体是嵌套 `dict`，去重与召回比对靠 `set`。

### 2.1 列表 `list`：动态数组与切片艺术

`list` 在 CPython 底层是一个**连续存储对象指针的动态数组**。按索引读写 `lst[i]` 是 `O(1)`，尾部追加 `append()` 均摊 `O(1)`；但在头部插入 `insert(0, x)` 或删除 `pop(0)` 需要挪动后面所有元素，是 `O(n)`。

**切片（Slicing）语法**：`seq[start:stop:step]`（左闭右开，不会触发越界异常）：

```python
messages = [
    {"role": "system", "content": "你是 Python 导师"},
    {"role": "user", "content": "第1轮提问"},
    {"role": "assistant", "content": "第1轮回答"},
    {"role": "user", "content": "第2轮提问"},
    {"role": "assistant", "content": "第2轮回答"},
]

# 保留系统提示词 + 最近 2 条对话（滑动窗口常用写法）
recent_window = messages[:1] + messages[-2:]
# 反转列表（返回新列表，不修改原列表）
reversed_msgs = messages[::-1]
# 仅提取奇数位元素（所有 user 消息）
user_only = messages[1::2]
```

**关键区分：原地修改（In-place） vs 返回新对象**

Python 官方设计有一条统一约定：**原地修改容器的方法（如 `list.append`、`list.sort`、`list.reverse`）永远返回 `None`**，以提醒调用者“我改的是原列表”。

```python
scores = [0.72, 0.95, 0.81]

# 常见误区：result 会是 None！
result = scores.sort(reverse=True)
print(result)  # None
print(scores)  # [0.95, 0.81, 0.72]（原列表已被修改）

# 保留原列表不变、生成排序后的新列表，用内置函数 sorted()
raw_scores = [0.72, 0.95, 0.81]
ranked = sorted(raw_scores, reverse=True)
print(raw_scores, ranked)  # [0.72, 0.95, 0.81] [0.95, 0.81, 0.72]
```

### 2.2 元组 `tuple`：不可变序列、星号拆包与可哈希键

`tuple` 创建后长度与槽位引用都不可修改，内存开销比 `list` 更小。它的三大工程价值：

1. **表达定长结构化记录**（如 `(role, token_count)`）与函数多返回值。
2. **星号拆包（Extended Iterable Unpacking）**：优雅切分头、中、尾元素。
3. **可哈希（Hashable）**：只要元组内所有元素都不可变，它就可以作为 `dict` 的 key 或存入 `set`（`list` 不行）。

```python
# 1. 单元素元组必须带逗号，否则只是普通括号
single_tuple = ("gpt-4o",)
not_a_tuple = ("gpt-4o")  # 这是 str!

# 2. 星号拆包：分离首条 system、中间历史、最后一条当前输入
history = ["sys", "u1", "a1", "u2", "a2", "current_user_msg"]
system_msg, *middle_turns, latest_input = history
print(system_msg, middle_turns, latest_input)

# 3. 用元组作为多维缓存键（(模型名, 温度, 提示词哈希)）
llm_cache: dict[tuple[str, float, str], str] = {}
cache_key = ("gpt-4o-mini", 0.0, "hash_9f86d08")
llm_cache[cache_key] = "这是缓存好的模型回复"
```

### 2.3 字典 `dict`：哈希表原理与 LLM JSON 响应解析

`dict` 底层基于**开放寻址哈希表（Hash Table）**实现。查找 `d[key]` 时，Python 直接对 `key` 计算哈希值并定位内存槽位，因此增删改查的**平均时间复杂度为 `O(1)`**，无论字典里有 10 条还是 100 万条数据，查找速度几乎恒定。此外，从 **Python 3.7 起，语言规范正式保证 `dict` 维持键的插入顺序**。

**高频工程方法**：

- `.get(key, default)`：安全取值，键不存在时不抛 `KeyError`。
- `.setdefault(key, default)`：键不存在时先写入默认值并返回，存在则直接返回原值（分组统计神器）。
- **合并运算符 `|` 与原地更新 `|=`**（Python 3.9+，PEP 584）：右侧同名键覆盖左侧，比 `dict.update()` 更适合函数式风格合并配置。

```python
# 1. 使用 | 合并默认推理参数与用户覆盖参数（右侧胜出，不污染原字典）
default_params = {"model": "gpt-4o-mini", "temperature": 0.7, "max_tokens": 1024}
user_override = {"temperature": 0.2, "stream": True}
final_params = default_params | user_override

# 2. 真实 OpenAI Chat Completions 嵌套 JSON 响应解析
api_response = {
    "id": "chatcmpl-9x8k2",
    "model": "gpt-4o-mini",
    "choices": [
        {
            "index": 0,
            "finish_reason": "tool_calls",
            "message": {
                "role": "assistant",
                "content": None,
                "tool_calls": [
                    {
                        "id": "call_abc123",
                        "type": "function",
                        "function": {
                            "name": "query_order",
                            "arguments": '{"order_id": "ORD-2026-001"}',
                        },
                    }
                ],
            },
        }
    ],
    "usage": {"prompt_tokens": 128, "completion_tokens": 24, "total_tokens": 152},
}

# 安全提取嵌套字段，防止上游偶发缺字段导致服务崩溃
choices = api_response.get("choices") or []
first_msg = choices[0].get("message", {}) if choices else {}
content = first_msg.get("content")
tool_calls = first_msg.get("tool_calls") or []

if tool_calls:
    fn = tool_calls[0].get("function", {})
    print(f"模型请求调用工具: {fn.get('name')}，参数: {fn.get('arguments')}")
elif content:
    print(f"模型回复: {content}")
```

### 2.4 集合 `set`：去重与 RAG 召回集合运算

`set` 可以理解为“只有 key、没有 value 的哈希表”，因此成员检测 `x in my_set` 同样是 **`O(1)`**。工程中最常见的性能灾难就是在循环里写 `if x in huge_list:`（总复杂度飙升到 `O(n^2)`）——只要先把列表转成 `set`，立刻降回 `O(n)`。

在 RAG（检索增强生成）系统中，常常同时用“向量检索”和“BM25 关键词检索”做双路召回，用 `set` 运算符做结果融合与诊断极其直观：

```python
vector_hits = {"doc_101", "doc_102", "doc_105", "doc_108"}
bm25_hits = {"doc_102", "doc_105", "doc_201", "doc_209"}

both_hits = vector_hits & bm25_hits          # 交集：两路都命中的高置信度文档
merged_candidates = vector_hits | bm25_hits  # 并集：合并去重后的总候选池
semantic_only = vector_hits - bm25_hits      # 差集：仅语义向量召回的文档
single_route = vector_hits ^ bm25_hits       # 对称差：只被单路命中的文档
```

注意：**创建空集合必须用 `set()`**，写 `{}` 创建的是空字典！

### 2.5 四大核心容器特性与时间复杂度对比

| 容器 | 可变性与有序性 | 元素/键要求 | 成员检测 `x in c` | 典型 AI 开发场景 |
| :--- | :--- | :--- | :--- | :--- |
| `list` | 可变、有序、可索引 | 任意对象 | `O(n)` 线性扫描 | 对话历史 `messages`、Batch 输入 |
| `tuple` | 不可变、有序、可索引 | 任意对象（全不可变才可哈希） | `O(n)` 线性扫描 | 坐标/多返回值、多维缓存 key |
| `dict` | 可变、保持插入顺序（3.7+） | 键必须可哈希、唯一 | `O(1)` 平均（按 key） | JSON 请求/响应、配置与统计表 |
| `set` | 可变、无序、自动去重 | 元素必须可哈希 | `O(1)` 平均 | 停用词表、RAG 双路召回融合去重 |

补充核心操作复杂度（基于 Python 官方 TimeComplexity 文档）：`list` 尾部 `append`/`pop()` 为均摊 `O(1)`，头部 `insert(0, x)`/`pop(0)` 为 `O(n)`；`dict` 与 `set` 的插入、删除、查找均为平均 `O(1)`（极端哈希碰撞下最坏 `O(n)`）。

## 3. 进阶高频工程技能

### 3.1 推导式（Comprehensions）：一行完成过滤与映射

Python 提供了列表、字典、集合三种推导式，语义紧凑且底层循环在 C 级别执行，通常比手动 `append` 更快。

```python
raw_docs = [
    {"id": "d1", "text": "  Python 列表切片  ", "score": 0.91},
    {"id": "d2", "text": "", "score": 0.85},
    {"id": "d3", "text": "RAG 混合检索实战", "score": 0.42},
    {"id": "d4", "text": "向量数据库索引原理", "score": 0.88},
]

# 1. 列表推导式：过滤空文本与低分文档，并清洗首尾空白
valid_texts = [
    d["text"].strip()
    for d in raw_docs
    if d["text"].strip() and d["score"] >= 0.7
]

# 2. 字典推导式：快速建立 id -> score 索引表
score_map = {d["id"]: d["score"] for d in raw_docs if d["score"] >= 0.7}

# 3. 集合推导式：提取出现过的高分文档 ID
high_score_ids = {d["id"] for d in raw_docs if d["score"] >= 0.85}
```

**可读性红线**：推导式一旦超过两层 `for` 或包含复杂条件，立刻改回普通 `for` 循环，不要为了“一行装酷”牺牲团队可维护性。

### 3.2 生成器表达式与 `yield`：处理大语料不爆内存

列表推导式使用方括号 `[...]`，会**立刻把所有结果一次性算完并塞进内存**；而把方括号换成圆括号 `(...)`，就变成了**生成器表达式（Generator Expression）**——它是**惰性求值（Lazy Evaluation）**的，每次迭代只吐出一条数据，内存占用恒定在 `O(1)`。

```python
import sys
from collections.abc import Iterator

# 对比 10 万条数据的内存占用
list_comp = [i * 2 for i in range(100_000)]
gen_expr = (i * 2 for i in range(100_000))

print(f"列表推导式占用: {sys.getsizeof(list_comp):,} 字节")   # ~800,984 字节
print(f"生成器表达式占用: {sys.getsizeof(gen_expr):,} 字节")  # 约 200 字节！

def stream_clean_corpus(lines: list[str], min_len: int = 5) -> Iterator[str]:
    """流式清洗语料：每次只处理并产出一行，不构建完整中间列表。"""
    for raw in lines:
        cleaned = raw.strip()
        if len(cleaned) >= min_len:
            yield cleaned

for sample in stream_clean_corpus(["  hi ", "  大模型微调语料第一条  ", ""]):
    print(sample)
```

### 3.3 可变 vs 不可变与浅拷贝/深拷贝大坑

这是 Python 初学者向中高级工程师跨越时**最容易埋下隐蔽 Bug** 的地方。

- **不可变对象**：`int`、`float`、`str`、`tuple`、`bool`、`None`。修改变量只是让变量名重新指向一个新对象。
- **可变对象**：`list`、`dict`、`set`。多个变量可以同时指向内存中的**同一个容器对象**，通过任何一个变量修改内部内容，其他变量都会“被同步改脏”。

在大模型开发中，最经典的惨案是：**想给某次工具重试临时改一下 `messages` 副本，结果用 `=` 或浅拷贝 `.copy()`，把全局历史对话全污染了！**

```mermaid
flowchart LR
    subgraph Shallow["浅拷贝 messages.copy() 内存示意"]
        M1["原列表 messages"] --> D0["dict 0: system"]
        M1 --> D1["dict 1: user (共享同一对象!)"]
        M2["浅拷贝 draft"] --> D0
        M2 --> D1
    end
    subgraph Deep["深拷贝 copy.deepcopy(messages)"]
        M3["原列表 messages"] --> D2["dict 0: system"]
        M3 --> D3["dict 1: user"]
        M4["深拷贝 safe_draft"] --> D4["新 dict 0: system"]
        M4 --> D5["新 dict 1: user (完全隔离)"]
    end
```

```python
import copy

messages = [
    {"role": "system", "content": "你是客服助手"},
    {"role": "user", "content": "查一下订单"},
]

shallow_copy = messages.copy()
deep_copy = copy.deepcopy(messages)

shallow_copy[1]["content"] = "【已被篡改】"
print("浅拷贝修改后，原 messages:", messages[1]["content"])  # 【已被篡改】！

deep_copy[1]["content"] = "【安全修改】"
print("深拷贝修改后，原 messages:", messages[1]["content"])  # 仍为 【已被篡改】，不受 deep_copy 影响
```

**选型口诀**：容器里全是不可变元素（如 `list[str]`）时，浅拷贝 `.copy()` 足够快且安全；一旦出现**嵌套可变对象**（如 `list[dict]`、`dict[str, list]`），需要隔离修改时务必使用 `copy.deepcopy()`。

## 4. 实战演练：从交互订单查询到对话历史管理器

### 4.1 交互练习：订单列表过滤与状态分发

先在下面的交互运行器里动手试试基础的列表遍历、字典取值与条件判断（试着修改订单状态或过滤阈值，观察输出变化）：

<PythonRunner preset="ch02-orders" />

### 4.2 生产级综合案例：多轮对话历史清洗、去重与 Token 滑动窗口截断器

在真实大模型应用中，随着用户聊得越来越长，上下文会遇到四个问题：空白脏消息、前端重试导致的连续重复提问、超出模型上下文窗口限制、以及需要监控各角色 Token 占比。下面这段代码综合运用了**类型标注、深拷贝防污染、集合去重、`match-case`、列表切片与字典统计**：

```python
from __future__ import annotations

import copy
from typing import TypedDict


class ChatMessage(TypedDict):
    role: str
    content: str


def estimate_tokens(text: str) -> int:
    """教学用轻量 Token 估算器（中英文混合场景粗略按每 2 个字符 ~ 1 token 计）。"""
    return max(1, (len(text) + 1) // 2)


def prepare_context_window(
    raw_messages: list[ChatMessage],
    max_tokens: int = 80,
) -> dict[str, object]:
    """多轮对话历史预处理器：深拷贝隔离 -> 清洗去重 -> 滑动窗口截断 -> 角色统计。"""
    working_copy = copy.deepcopy(raw_messages)

    system_prompt: ChatMessage | None = None
    cleaned_dialog: list[ChatMessage] = []
    seen_user_queries: set[str] = set()

    for msg in working_copy:
        role = msg.get("role", "").strip().lower()
        content = (msg.get("content") or "").strip()
        if not content:
            continue

        match role:
            case "system":
                if system_prompt is None:
                    system_prompt = {"role": "system", "content": content}
            case "user":
                if content in seen_user_queries:
                    continue
                seen_user_queries.add(content)
                cleaned_dialog.append({"role": "user", "content": content})
            case "assistant" | "tool":
                cleaned_dialog.append({"role": role, "content": content})
            case _:
                continue

    budget = max_tokens
    if system_prompt is not None:
        budget -= estimate_tokens(system_prompt["content"])

    kept_reversed: list[ChatMessage] = []
    dropped_count = 0

    for msg in reversed(cleaned_dialog):
        cost = estimate_tokens(msg["content"])
        if cost <= budget:
            kept_reversed.append(msg)
            budget -= cost
        else:
            dropped_count += 1

    final_messages: list[ChatMessage] = []
    if system_prompt is not None:
        final_messages.append(system_prompt)
    final_messages.extend(reversed(kept_reversed))

    role_counts: dict[str, int] = {}
    role_tokens: dict[str, int] = {}
    for msg in final_messages:
        r = msg["role"]
        role_counts[r] = role_counts.get(r, 0) + 1
        role_tokens[r] = role_tokens.get(r, 0) + estimate_tokens(msg["content"])

    return {
        "messages": final_messages,
        "dropped_turns": dropped_count,
        "total_tokens": sum(role_tokens.values()),
        "role_counts": role_counts,
        "role_tokens": role_tokens,
    }


if __name__ == "__main__":
    sample_history: list[ChatMessage] = [
        {"role": "system", "content": "你是严谨的 Python 与大模型工程导师。"},
        {"role": "user", "content": "   "},
        {"role": "user", "content": "请解释一下什么是 Python 的列表切片，并举几个长一点的例子方便我理解。"},
        {"role": "assistant", "content": "列表切片使用 start:stop:step 语法，支持负索引和步长，常用于截取滑动窗口。"},
        {"role": "user", "content": "浅拷贝和深拷贝有什么区别？"},
        {"role": "user", "content": "浅拷贝和深拷贝有什么区别？"},
        {"role": "assistant", "content": "浅拷贝共享嵌套对象引用，深拷贝则递归复制彻底隔离。"},
    ]

    report = prepare_context_window(sample_history, max_tokens=75)
    print("保留消息条数:", len(report["messages"]))
    print("被窗口截断条数:", report["dropped_turns"])
    print("总估算 Token:", report["total_tokens"])
    print("角色分布:", report["role_counts"])
```

## 5. 高频踩坑清单

1. **边遍历列表边删除元素（跳过相邻项）**
   - 错误写法：`for x in items: if x < 0: items.remove(x)`。删除元素后列表索引前移，紧挨着的下一个元素会被直接跳过。
   - 正确写法：用列表推导式生成新列表 `items = [x for x in items if x >= 0]`，或者倒序遍历 `for x in reversed(items):`。
2. **用乘法初始化嵌套可变容器**
   - 错误写法：`buckets = [[]] * 3`。这会让 3 个槽位指向**同一个列表对象**，执行 `buckets[0].append(1)` 后会变成 `[[1], [1], [1]]`。
   - 正确写法：用推导式为每个槽位创建独立对象：`buckets = [[] for _ in range(3)]`。
3. **解析外部 JSON 时直接用 `d["key"]` 导致 `KeyError`**
   - 大模型输出或第三方接口经常缺字段或返回 `None`，一律用 `d.get("key", default)`，并用 `(d.get("items") or [])` 防止字段值显式为 `None` 时遍历报错。
4. **把 `if not val:` 用在合法的 `0` / `0.0` / `False` 上**
   - 判断缺失一律写 `if val is None:`。

## 6. 分层课后练习

1. **【基础题】双路召回诊断器**：给定 `vector_ids = ["d1", "d2", "d4", "d5"]` 和 `bm25_ids = ["d2", "d3", "d5"]`，用 `set` 运算打印：共同命中、总去重文档数、仅向量命中、仅关键词命中。
2. **【进阶题】安全提取多条 Tool Calls**：写一个函数 `extract_tool_names(api_resp: dict) -> list[str]`，安全解析嵌套的 OpenAI 响应，返回所有待调用工具名列表；若任意中间层级缺失或为 `None`，返回空列表 `[]` 而绝不抛异常。
3. **【工程题】升级 `prepare_context_window`**：修改 4.2 节的滑动窗口函数，确保**绝不会把 `user` 和紧随其后的 `assistant` 拆散**（即按“一问一答”成对保留或成对截断）。

::: details 💡 点击查看参考答案与完整代码
**1. 基础题参考代码**：
```python
v_set, b_set = set(["d1", "d2", "d4", "d5"]), set(["d2", "d3", "d5"])
print("共同命中:", v_set & b_set)
print("总候选数:", len(v_set | b_set))
print("仅向量命中:", v_set - b_set)
print("仅关键词命中:", b_set - v_set)
```

**2. 进阶题参考代码**：
```python
def extract_tool_names(api_resp: dict) -> list[str]:
    choices = api_resp.get("choices") or []
    if not choices:
        return []
    message = choices[0].get("message") or {}
    tool_calls = message.get("tool_calls") or []
    return [
        tc["function"]["name"]
        for tc in tool_calls
        if isinstance(tc, dict)
        and isinstance(tc.get("function"), dict)
        and tc["function"].get("name")
    ]
```

**3. 工程题思路**：
在滑动窗口截断前，先将 `cleaned_dialog` 按 `[user, assistant]` 分组成 `turns: list[list[ChatMessage]]`（每轮包含 1~2 条消息），计算整轮的 Token 之和，再从最新一轮往前按整轮累加到 `budget` 中，这样就能保证不会出现孤立的 `assistant` 回复导致上游大模型 API 报角色顺序错误。
:::
