---
title: 03. 函数、读文件、异步并发与第一个网页接口
order: 3
---

# 03. 函数、读文件、异步并发与第一个网页接口

写完脚本跑通逻辑只是入门，真正做 AI 应用工程（RAG、Agent、评测流水线、后端 API）时，你会立刻面对四个核心工程问题：

1. **如何封装可复用的函数**：既能透传大模型 SDK 的几十个可选参数，又能自动统计耗时、失败重试，并把函数签名直接暴露给大模型当工具（Tool）。
2. **如何拆分模块与读写数据**：告别 `ModuleNotFoundError` 和 Windows 中文乱码，优雅处理 JSON、JSONL（微调/评测集标准格式）、CSV 与 `.env` 密钥配置。
3. **如何高并发调用模型接口**：用 `asyncio` 事件循环把串行等待变成并发执行，同时用信号量限流，避免瞬间打爆接口触发 `429 Too Many Requests`。
4. **如何把 Python 能力变成网页服务**：用 FastAPI 写出带自动接口文档（Swagger）和 SSE 打字机流式输出的第一个 AI 接口。

## 一、函数工程化设计

在 Python 中，函数是一等公民（First-Class Object）：它可以赋值给变量、作为参数传入另一个函数，也可以作为返回值动态生成。掌握下面六项工程特性，你的函数才能写得像专业库一样稳健。

### 1. 参数签名设计：位置、关键字与仅限关键字参数 `*`

大模型 SDK（如 OpenAI、Anthropic）的调用函数往往有十几个参数。如果全部允许按位置传参，调用方很容易把 `temperature` 和 `top_p` 传反。Python 允许在参数列表中放入一个单独的 `*`，强制其后的所有参数**必须以关键字形式传入**（Keyword-Only Arguments）：

```python
def build_prompt(
    query: str,
    /,  # 斜杠前的参数只能按位置传入（Python 3.8+）
    system_prompt: str = "你是一个严谨的技术助手。",
    *,  # 星号后的参数必须显式写出参数名，防止传参错位
    temperature: float = 0.2,
    max_tokens: int = 1024,
) -> dict:
    return {
        "system": system_prompt,
        "user": query,
        "temperature": temperature,
        "max_tokens": max_tokens,
    }


# 正确调用：关键配置显式命名，代码可读性极高
payload = build_prompt("解释一下什么是闭包", temperature=0.0, max_tokens=512)
```

### 2. `*args` 与 `**kwargs` 参数透传

当你需要二次封装底层 SDK（例如统一加上日志、鉴权或默认模型名），但又不想把底层 30 个参数全部抄一遍时，`*args`（收集多余位置参数为元组）和 `**kwargs`（收集多余关键字参数为字典）配合解包转发是最标准的写法：

```python
def raw_llm_call(model: str, messages: list[dict], temperature: float = 0.7, timeout: int = 30) -> str:
    return f"[{model}] temp={temperature}, timeout={timeout}, msg_count={len(messages)}"


def chat_with_defaults(
    messages: list[dict],
    model: str = "gpt-4o-mini",
    **kwargs,  # 兜底接收所有透传参数，如 temperature、timeout、top_p
) -> str:
    kwargs.setdefault("temperature", 0.2)
    return raw_llm_call(model=model, messages=messages, **kwargs)


print(chat_with_defaults([{"role": "user", "content": "你好"}], timeout=10))
```

### 3. 高危陷阱：默认可变参数 `def f(x=[])`

这是 Python 面试和生产 Bug 排行榜常年第一的坑。**Python 的函数默认参数只在 `def` 定义函数时求值一次**，而不是每次调用函数时重新创建。如果你把列表 `[]` 或字典 `{}` 写成默认值，所有未传该参数的调用都会共享同一个内存对象。在多轮对话或 Agent 开发中，这会导致灾难性的**跨用户对话串话**：

```python
# ❌ 错误示范：messages=[] 在函数定义时只创建了一次
def add_message_buggy(text: str, messages: list[dict] = []) -> list[dict]:
    messages.append({"role": "user", "content": text})
    return messages

# ✅ 正确写法：使用不可变的 None 作为哨兵值，在函数体内新建容器
def add_message_safe(text: str, messages: list[dict] | None = None) -> list[dict]:
    if messages is None:
        messages = []
    messages.append({"role": "user", "content": text})
    return messages
```

### 4. LEGB 作用域规则与闭包

Python 查找变量遵循严格的 **LEGB** 顺序：
1. **L（Local）**：当前函数内部。
2. **E（Enclosing）**：外层嵌套函数作用域（闭包所在层）。
3. **G（Global）**：当前模块（`.py` 文件）顶层。
4. **B（Built-in）**：Python 内置命名空间（如 `len`、`print`、`ValueError`）。

当内层函数引用了外层函数的局部变量，且外层函数返回了这个内层函数时，就构成了**闭包（Closure）**。如果要在内层修改外层变量，需要声明 `nonlocal`：

```python
def make_token_budget_tracker(limit: int):
    used = 0  # Enclosing 作用域变量

    def consume(tokens: int) -> int:
        nonlocal used
        if used + tokens > limit:
            raise ValueError(f"超出 Token 预算：已用 {used}，本次 {tokens}，上限 {limit}")
        used += tokens
        return limit - used

    return consume


tracker = make_token_budget_tracker(limit=1000)
print("剩余额度:", tracker(300))  # 700
print("剩余额度:", tracker(450))  # 250
```

::: warning 注意循环闭包的延迟绑定陷阱
Python 闭包在**调用时**才去查找外层变量的值。如果在循环里创建函数 `[lambda x: x * i for i in range(3)]`，循环结束后 `i` 都是 `2`。正确做法是通过默认参数在定义时立刻绑定：`[lambda x, i=i: x * i for i in range(3)]`。
:::

### 5. `lambda` 匿名函数与 `sorted(..., key=...)`

在 RAG（检索增强生成）系统中，我们常拿到一批带相似度分数和长度的文档切片，需要按综合规则重排（Rerank）。`lambda` 配合 `sorted()` 可以在一行内完成多条件排序：

```python
chunks = [
    {"id": "doc_1", "score": 0.82, "tokens": 240},
    {"id": "doc_2", "score": 0.91, "tokens": 180},
    {"id": "doc_3", "score": 0.91, "tokens": 120},
]

# 先按 score 降序，分数相同时按 tokens 升序（优先选更精简的切片）
ranked = sorted(chunks, key=lambda item: (-item["score"], item["tokens"]))
print([c["id"] for c in ranked[:2]])  # ['doc_3', 'doc_2']
```

### 6. 装饰器实战：耗时日志与指数退避重试

**装饰器（Decorator）**本质上是一个接收函数并返回新函数的高阶闭包，用来把“计时、日志、鉴权、失败重试”等横切逻辑与核心业务解耦。编写任何装饰器时，**务必加上 `@functools.wraps(func)`**，否则被装饰后的函数 `__name__` 会变成 `"wrapper"`，`__doc__` 也会丢失——这会直接破坏 FastAPI 路由注册和 LLM 自动读取 Tool 描述的机制。

```python
import functools
import random
import time
from typing import Callable, TypeVar

T = TypeVar("T")


def log_latency(func: Callable[..., T]) -> Callable[..., T]:
    @functools.wraps(func)
    def wrapper(*args, **kwargs) -> T:
        start = time.perf_counter()
        try:
            return func(*args, **kwargs)
        finally:
            elapsed_ms = (time.perf_counter() - start) * 1000
            print(f"[Latency] {func.__name__} 耗时 {elapsed_ms:.2f} ms")

    return wrapper


def retry(
    max_retries: int = 3,
    base_delay: float = 0.5,
    exceptions: tuple[type[Exception], ...] = (RuntimeError, TimeoutError),
):
    def decorator(func: Callable[..., T]) -> Callable[..., T]:
        @functools.wraps(func)
        def wrapper(*args, **kwargs) -> T:
            for attempt in range(1, max_retries + 1):
                try:
                    return func(*args, **kwargs)
                except exceptions as err:
                    if attempt == max_retries:
                        raise
                    delay = base_delay * (2 ** (attempt - 1)) + random.uniform(0, 0.2)
                    print(f"[Retry] {func.__name__} 第 {attempt} 次失败({err})，{delay:.2f}s 后重试...")
                    time.sleep(delay)
            raise RuntimeError("Unreachable")

        return wrapper

    return decorator


@log_latency
@retry(max_retries=3, base_delay=0.2)
def call_flaky_embedding_api(text: str) -> list[float]:
    if random.random() < 0.6:
        raise RuntimeError("HTTP 429 Too Many Requests")
    return [0.12, -0.45, 0.88]
```

### 7. Google 风格 Docstring 与大模型 Tool 描述

在 AI Agent（OpenAI Agents SDK、LangChain、MCP）开发中，**框架会直接反射读取你的类型注解和 Docstring，自动生成给大模型看的 Function Calling JSON Schema**。写得越清晰，大模型调用工具的准确率越高：

```python
def search_knowledge_base(query: str, top_k: int = 5, category: str | None = None) -> list[dict]:
    """在企业内部知识库中按语义检索相关文档片段。

    当用户询问公司制度、产品参数或历史故障排查方案时调用此工具。

    Args:
        query: 用户的核心检索问题，建议使用精炼的关键词或完整问句。
        top_k: 返回的最相关片段数量，范围 1~20，默认 5。
        category: 可选的知识库分类过滤，例如 "hr"、"ops"、"product"。

    Returns:
        按相似度降序排列的文档列表，每项包含 id、title、score 和 content 字段。
    """
    if not 1 <= top_k <= 20:
        raise ValueError("top_k 必须在 1 到 20 之间")
    return [{"id": "kb_01", "title": "示例文档", "score": 0.95, "content": f"匹配：{query}"}]
```

## 二、模块化与包管理

当你写 `import utils` 时，Python 会依次在 `sys.path` 列表中的目录里查找：当前启动脚本所在目录（或使用 `python -m` 时的当前工作目录）→ `PYTHONPATH` → 标准库与虚拟环境 `site-packages`。

推荐的 AI 项目最小工程结构：

```text
python-llm-study/
├── .env                  # 本地密钥（切勿提交到 Git）
├── pyproject.toml        # 依赖与项目元数据
├── src/
│   └── my_ai_app/
│       ├── __init__.py   # 标识这是一个 Python 包
│       ├── config.py     # 配置加载
│       ├── llm_client.py # 模型调用封装
│       └── main.py       # 程序入口
└── examples/
    └── 00_fastapi_sse_demo.py
```

- **`__name__ == "__main__"` 机制**：直接运行脚本时 `__name__ == "__main__"`，被其他文件 `import` 时则是模块名。将测试和入口代码放在 `if __name__ == "__main__":` 下，避免导入时产生副作用。
- **彻底解决 `ModuleNotFoundError` 的铁律**：永远停留在**项目根目录**，使用模块方式 `-m` 运行：

```bash
python -m src.my_ai_app.main
uvicorn examples.00_fastapi_sse_demo:app --reload --port 8001
```

## 三、现代文件、路径与数据读写

### 1. `pathlib.Path` 与 `with` 上下文管理器协议

现代 Python 请全面使用标准库 **`pathlib.Path`** 替代 `os.path.join`。同时，任何文件、连接句柄都应使用 `with`（底层依赖 `__enter__` / `__exit__` 协议），保证即使中途抛出异常也能安全释放资源：

```python
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data" / "outputs"
DATA_DIR.mkdir(parents=True, exist_ok=True)

prompt_file = DATA_DIR / "system_prompt.txt"
prompt_file.write_text("你是一个代码审查专家。\n", encoding="utf-8")
content = prompt_file.read_text(encoding="utf-8")

# 递归查找所有 Markdown 文档（RAG 知识库入库常用）
md_files = list(BASE_DIR.rglob("*.md"))
```

### 2. 彻底根治 UTF-8 与 Windows `gbk` 乱码

在简体中文 Windows 上，`open()` 默认回退到 `gbk`，读取 UTF-8 文件立刻抛出 `UnicodeDecodeError`。遵循三条铁律一劳永逸：
1. 所有文本模式读写，**永远显式传入 `encoding="utf-8"`**。
2. 序列化中文 JSON 时，**显式传入 `ensure_ascii=False`**。
3. 导出给 Excel 双击打开的 CSV 使用 `encoding="utf-8-sig"` 与 `newline=""`。

### 3. JSON / JSONL / CSV / `.env` 实战

| 格式 | 适用场景 | 核心优势与注意事项 |
| :--- | :--- | :--- |
| **JSON** | 配置文件、单次 API 响应、小型状态快照 | 结构清晰，但需整份加载进内存 |
| **JSONL** | **大模型微调数据集、评测集、流式日志** | 每行一个独立 JSON；支持逐行流式读取（GB 级不爆内存）和按行追加 |
| **CSV** | 表格导出、人工标注表、Excel 交换 | 读写时须传 `newline=""` |
| **`.env`** | API Key、数据库密码、环境开关 | 密钥与代码解耦，必须写入 `.gitignore` |

```python
import csv
import json
import os
from pathlib import Path
from dotenv import load_dotenv

load_dotenv()
api_key = os.getenv("OPENAI_API_KEY", "")

def save_json_atomic(path: Path, data: dict | list) -> None:
    """原子写入 JSON，防止中途断电损坏原文件。"""
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = path.with_suffix(".tmp")
    tmp_path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp_path.replace(path)

def append_jsonl(path: Path, record: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("a", encoding="utf-8") as f:
        f.write(json.dumps(record, ensure_ascii=False) + "\n")

def iter_jsonl(path: Path):
    """逐行懒加载 JSONL，GB 级大文件也只占几 MB 内存。"""
    with path.open("r", encoding="utf-8") as f:
        for line_no, line in enumerate(f, start=1):
            line = line.strip()
            if not line:
                continue
            try:
                yield json.loads(line)
            except json.JSONDecodeError as err:
                print(f"跳过第 {line_no} 行损坏数据: {err}")
```

## 四、异步编程 `asyncio` 深入

调用一次大模型 API 往往需要等待 2~10 秒的网络 I/O。如果串行跑 100 条评测题需要 300 秒，而用异步并发 10 路只需 30 秒。先通过交互动画直观感受“同步死等”与“异步拿号并行”的区别：

<AnimDiagram
  file="sync-vs-async-simple.html"
  title="点奶茶类比：同步死等 vs 异步拿号并行对比动画"
  height="410"
  caption="在 Python 里，函数前面加 async def，遇到需要等待网络的地方写 await，电脑就会自动帮你“拿号并行”！"
/>

### 1. Event Loop（事件循环）调度机制

`asyncio` 是**单线程协作式多任务**。每当协程执行到 `await`（如等待 HTTP 响应）时，它会主动交出控制权，事件循环立刻切换去跑下一个就绪任务：

```mermaid
flowchart LR
    A["协程 A 发起网络请求 (await)"] --> B["挂起协程 A，控制权交回事件循环"]
    B --> C["事件循环 (Event Loop) 调度就绪队列"]
    C --> D["执行协程 B 直到遇到 await"]
    D --> C
    E["网络响应到达 (I/O Ready)"] --> C
    C --> F["唤醒协程 A，继续执行后续代码"]
```

### 2. `asyncio.Semaphore` 并发限流 + `asyncio.gather`

千万不要直接一口气并发 1000 个请求，瞬间会触发 `429 Rate Limit`。生产标准做法是组合 **`asyncio.Semaphore`（信号量）+ `asyncio.gather(..., return_exceptions=True)`**：

```python
import asyncio
import time


async def fake_llm_request(prompt_id: int, sem: asyncio.Semaphore) -> dict:
    async with sem:
        print(f"-> 开始处理任务 #{prompt_id}")
        await asyncio.sleep(1.0)
        if prompt_id == 4:
            raise RuntimeError("模拟单条超时异常")
        return {"id": prompt_id, "answer": f"任务 #{prompt_id} 生成完成"}


async def run_batch_eval(total_tasks: int = 10, max_concurrency: int = 3) -> None:
    sem = asyncio.Semaphore(max_concurrency)
    start = time.perf_counter()

    tasks = [fake_llm_request(i, sem) for i in range(1, total_tasks + 1)]
    results = await asyncio.gather(*tasks, return_exceptions=True)

    ok_count = sum(1 for r in results if isinstance(r, dict))
    err_count = sum(1 for r in results if isinstance(r, Exception))
    print(f"批处理完成：成功 {ok_count}，失败 {err_count}，总耗时 {time.perf_counter() - start:.2f}s")


if __name__ == "__main__":
    asyncio.run(run_batch_eval())
```

### 3. 异步编程的三大“伪异步”致命陷阱

1. **在 `async def` 里调用 `time.sleep()` 或同步 `requests.get()`**：会把整个事件循环卡死，并发退化成串行！应改用 `await asyncio.sleep()`、`httpx.AsyncClient` / `AsyncOpenAI`，或用 `await asyncio.to_thread(sync_func, arg)` 丢进线程池。
2. **忘记写 `await`**：直接调用协程函数只返回 `<coroutine object>` 而不会真正执行。
3. **在 FastAPI 异步路由内再次调用 `asyncio.run()`**：框架已启动事件循环，直接 `await` 即可。

## 五、FastAPI + Pydantic + SSE 流式接口实战

打开本仓库已准备好的示例文件 `examples/00_fastapi_sse_demo.py`，下面拆解它的核心设计模式（Pydantic 请求校验 + SSE 打字机流式推送）：

```python
import asyncio
import json
from collections.abc import AsyncGenerator

from fastapi import FastAPI
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

app = FastAPI(title="我的第一个 AI 流式接口", version="1.0.0")


class ChatRequest(BaseModel):
    prompt: str = Field(..., min_length=1, max_length=2000, description="用户输入的提问")
    temperature: float = Field(default=0.7, ge=0.0, le=2.0, description="采样温度")


@app.get("/health")
async def health_check() -> dict[str, str]:
    return {"status": "ok", "service": "python-llm-study"}


async def token_stream_generator(prompt: str) -> AsyncGenerator[str, None]:
    reply = f"你好！我收到了你的问题：「{prompt}」。正在通过 SSE 协议逐字流式推送回答……"
    for ch in reply:
        chunk = json.dumps({"delta": ch}, ensure_ascii=False)
        yield f"data: {chunk}\n\n"
        await asyncio.sleep(0.06)
    yield "data: [DONE]\n\n"


@app.post("/chat/stream")
async def chat_stream(req: ChatRequest) -> StreamingResponse:
    return StreamingResponse(
        token_stream_generator(req.prompt),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",  # 防止 Nginx 反向代理缓冲导致看不到打字机效果
        },
    )
```

在**项目根目录**启动热重载开发服务器：

```bash
uvicorn examples.00_fastapi_sse_demo:app --reload --port 8001
```

启动后打开浏览器访问 **`localhost:8001/docs`** 即可在线测试全部接口，或用 `curl -N` 在终端观察流式推送。

## 六、常见踩坑速查表

| 踩坑现象 | 根本原因 | 正确解决方案 |
| :--- | :--- | :--- |
| 多轮对话列表出现“上一次调用的残留数据” | 函数参数写了可变默认值 `messages=[]` | 改用 `messages: list \| None = None`，在函数内新建 `[]` |
| 加了自定义装饰器后，Tool 名称变成 `wrapper` | 装饰器漏掉了元信息复制 | 在 `wrapper` 上加 `@functools.wraps(func)` |
| 运行脚本报 `ModuleNotFoundError` | 进入子目录直接 `python xxx.py`，根目录不在 `sys.path` | 退回项目根目录，使用 `python -m 包名.模块名` 运行 |
| Windows 读取中文 JSON/TXT 报 `UnicodeDecodeError: 'gbk'` | 未显式指定编码，Windows 默认走 `gbk` | 所有文件读写统一传 `encoding="utf-8"` |
| 异步接口依然很慢、只能一个个排队 | 在 `async def` 内写了 `time.sleep` 或同步 `requests` | 改用 `asyncio.sleep`、`httpx.AsyncClient` 或 `asyncio.to_thread` |

## 七、分层课后练习

1. **【基础题】JSONL 过滤器**：写一个脚本用 `iter_jsonl` 读取包含 `{"id": 1, "score": 0.9, "text": "..."}` 的 JSONL 文件，筛选出 `score >= 0.8` 的记录并原子写入新的 JSONL 文件。
2. **【进阶题】异步指数退避装饰器**：把第一节的同步 `@retry` 改写成支持 `async def` 函数的 `@async_retry` 装饰器（用 `await asyncio.sleep(delay)` 替代 `time.sleep(delay)`）。
3. **【工程题】扩展 FastAPI 流式接口**：给 `examples/00_fastapi_sse_demo.py` 新增一个 `/api/batch-echo` 接口，接收 `prompts: list[str]`，内部使用 `asyncio.Semaphore(3)` + `asyncio.gather` 并发模拟处理后汇总返回。

::: details 💡 点击查看参考答案与完整代码
**进阶题：异步指数退避装饰器 `@async_retry`**
```python
import asyncio
import functools
import random
from typing import Awaitable, Callable, TypeVar

T = TypeVar("T")

def async_retry(max_retries: int = 3, base_delay: float = 0.5):
    def decorator(func: Callable[..., Awaitable[T]]) -> Callable[..., Awaitable[T]]:
        @functools.wraps(func)
        async def wrapper(*args, **kwargs) -> T:
            for attempt in range(1, max_retries + 1):
                try:
                    return await func(*args, **kwargs)
                except (RuntimeError, TimeoutError) as err:
                    if attempt == max_retries:
                        raise
                    delay = base_delay * (2 ** (attempt - 1)) + random.uniform(0, 0.2)
                    print(f"[AsyncRetry] 第 {attempt} 次失败({err})，{delay:.2f}s 后重试...")
                    await asyncio.sleep(delay)
            raise RuntimeError("Unreachable")
        return wrapper
    return decorator
```
:::

::: tip 下一篇预告
你已经掌握了工程化函数、现代文件与 JSONL 处理、异步并发限流，以及第一个带 SSE 流式推送的 FastAPI 接口！
下一篇，我们补齐生产级大模型客户端最核心的基石：**面向对象（OOP）、Pydantic v2 强校验、自定义异常体系与 `httpx` 流式通信**。

👉 **[继续学习：04. 类与对象、异常处理与网络请求 →](/python-basics/04-oop-errors-and-http.md)**
:::
