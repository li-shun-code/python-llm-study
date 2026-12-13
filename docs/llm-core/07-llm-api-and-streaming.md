---
title: 07. 用 Python 调用大模型 API 与打字机流式输出
order: 7
---

# 07. 用 Python 调用大模型 API 与打字机流式输出

现代主流大模型（DeepSeek、通义千问 Qwen、智谱 GLM、Google Gemini、OpenAI）均已全面提供 **OpenAI Chat Completions 兼容接口**。这意味着你只需掌握官方 `openai` Python SDK，就能通过修改 `base_url`、`api_key` 和 `model` 三个参数，无缝切换国内外绝大多数模型，无需重写业务代码。

```mermaid
flowchart LR
    App["业务代码 (examples/01_llm_basics.py)"] --> Common["统一客户端封装 (examples/common.py)"]
    Common -->|"读取环境变量 (.env)"| SDK["OpenAI / AsyncOpenAI SDK"]
    SDK -->|"POST /chat/completions"| GW["模型兼容网关 (DeepSeek / 百炼 / 智谱 / Gemini)"]
    GW -->|"SSE 流式分块 (data: {...}) + Usage"| App
```

## 1. API Key 安全工程规范与多平台一键切换

### 1.1 `.env` 与 `.gitignore` 防泄露铁律

API Key 等同于你的信用卡密码，工程中必须遵守三条底线：

1. **严禁硬编码**：绝不在 `.py` 源码中直接写 `api_key="sk-xxx"`，防止误提交到公开仓库被自动化脚本秒盗刷。
2. **模板与密钥分离**：仓库只提交脱敏模板 `examples/env.example`，本地运行前将其复制为 `.env` 填入真实密钥，并在 `.gitignore` 中忽略 `.env` 与 `.env.*`（仅保留 `!.env.example`）。
3. **环境变量优先级（OS > `.env`）**：使用 `python-dotenv` 时保持默认的 `load_dotenv(override=False)`。本地开发自动读取 `.env`；部署到 Docker、K8s 或 CI/CD 时，系统注入的环境变量优先级更高，无需改动代码即可覆盖本地配置。

### 1.2 主流大模型 OpenAI 兼容配置表

| 平台 | `LLM_BASE_URL`（OpenAI 兼容端点） | 常用 `LLM_MODEL` 示例 | 默认 Key 变量名 | 兼容特性提示 |
| :--- | :--- | :--- | :--- | :--- |
| DeepSeek | `https://api.deepseek.com` | `deepseek-chat` / `deepseek-reasoner` | `DEEPSEEK_API_KEY` | 支持自动上下文缓存；思考模式通过 `deepseek-reasoner` 或 `extra_body` 开启 |
| 阿里云百炼（Qwen） | `https://dashscope.aliyuncs.com/compatible-mode/v1` | `qwen-plus` / `qwen-max` | `DASHSCOPE_API_KEY` | 生产环境可切换工作空间专属域名；支持流式 `include_usage` |
| 智谱 AI（GLM） | `https://open.bigmodel.cn/api/paas/v4/` | `glm-4-plus` / `glm-4-flash` | `ZHIPUAI_API_KEY` | 免费/低价档位适合高频测试；注意末尾斜杠 |
| Google Gemini | `https://generativelanguage.googleapis.com/v1beta/openai/` | `gemini-2.5-flash` / `gemini-2.5-pro` | `GEMINI_API_KEY` | 需国际网络环境；支持 `reasoning_effort` 映射思考等级 |
| OpenAI | `https://api.openai.com/v1` | `gpt-4.1-mini` / `gpt-4o` | `OPENAI_API_KEY` | SDK 默认端点，不传 `base_url` 时自动指向此地址 |

### 1.3 一键切换架构（`examples/common.py`）

先参考 `examples/env.example` 在项目根目录创建 `.env`：

```bash
# 从 examples/env.example 复制并填入你的真实密钥
LLM_API_KEY=sk-your-real-api-key
LLM_BASE_URL=https://api.deepseek.com
LLM_MODEL=deepseek-chat
```

在 `examples/common.py` 中集中管理客户端实例化与默认超时、重试策略，让所有脚本（如 `examples/01_llm_basics.py`）实现「改配置不改代码」：

```python
# examples/common.py
import os
import httpx
from dotenv import load_dotenv
from openai import OpenAI, AsyncOpenAI

load_dotenv(override=False)  # 保持系统环境变量优先级高于 .env

def _read_config() -> tuple[str, str, str]:
    api_key = os.getenv("LLM_API_KEY") or os.getenv("OPENAI_API_KEY")
    if not api_key:
        raise ValueError("未检测到 LLM_API_KEY，请先参考 examples/env.example 配置 .env")
    base_url = os.getenv("LLM_BASE_URL", "https://api.deepseek.com")
    model = os.getenv("LLM_MODEL", "deepseek-chat")
    return api_key, base_url, model

def get_client(timeout: float = 30.0, max_retries: int = 2) -> OpenAI:
    api_key, base_url, _ = _read_config()
    return OpenAI(
        api_key=api_key,
        base_url=base_url,
        timeout=httpx.Timeout(timeout, connect=5.0),
        max_retries=max_retries,
    )

def get_async_client(timeout: float = 30.0, max_retries: int = 2) -> AsyncOpenAI:
    api_key, base_url, _ = _read_config()
    return AsyncOpenAI(
        api_key=api_key,
        base_url=base_url,
        timeout=httpx.Timeout(timeout, connect=5.0),
        max_retries=max_retries,
    )

def get_model() -> str:
    return _read_config()[2]
```

配置完成后，运行基础脚本验证连通性：

```bash
python examples/01_llm_basics.py
```

## 2. Chat Completions 完整消息协议与状态维护

### 2.1 四类核心角色（Role）与指令层级

Chat Completions 接口接收一个有序的 `messages` 列表，每个元素包含 `role` 与 `content`：

- **`system` / `developer`**：最高优先级的系统级指令，定义人设、输出格式与安全边界。OpenAI 新一代推理模型开始推荐用 `developer` 替代 `system`，但 DeepSeek、百炼、智谱等兼容平台目前最稳妥的通用写法仍是 `system`。
- **`user`**：最终用户的提问或任务输入。
- **`assistant`**：模型历史生成的回复（也可包含模型发起的 `tool_calls` 请求）。
- **`tool`**：本地函数/外部 API 执行完工具调用后，携带对应 `tool_call_id` 回传给模型的结构化结果。

### 2.2 无状态 API 的多轮对话维护与 `usage` 计费读取

大模型 HTTP API 本质上是**完全无状态（Stateless）**的——服务端不会帮你记住上一轮聊了什么。所谓「多轮记忆」，全靠客户端把每一轮的 `user` 和 `assistant` 消息不断追加到 `messages` 列表中，每次完整发给服务端。

```python
# examples/01_llm_basics.py 核心片段
from examples.common import get_client, get_model

client = get_client()
model = get_model()

messages = [
    {"role": "system", "content": "你是一位精炼的 Python 架构师，回答控制在 100 字以内。"}
]

for question in ["什么是 GIL？", "那它对 asyncio 并发有影响吗？"]:
    messages.append({"role": "user", "content": question})
    resp = client.chat.completions.create(
        model=model,
        messages=messages,
        temperature=0.3,
    )
    reply = resp.choices[0].message.content or ""
    messages.append({"role": "assistant", "content": reply})  # 必须回写，下一轮才有记忆

    u = resp.usage
    print(f"Q: {question}\nA: {reply}")
    if u:
        print(f"[账单] 输入={u.prompt_tokens}, 输出={u.completion_tokens}, 总计={u.total_tokens}\n")
```

> **成本警示**：多轮对话中 `prompt_tokens` 会按轮次线性累积（近似等差数列求和）。长对话必须设计滑动窗口截断或摘要压缩；若平台支持自动前缀缓存（Context Caching），可在 `u.prompt_tokens_details.cached_tokens` 中观察缓存命中量以大幅降本。

## 3. 流式输出（Streaming）生产级实战

非流式调用下，模型必须生成完最后一个字才返回完整 JSON，长回答往往让用户干等 10~30 秒。开启 `stream=True` 后，服务端通过 **SSE（Server-Sent Events）** 协议，以 `Content-Type: text/event-stream` 长连接逐块推送 `data: {...}\n\n` 增量片段，最后以 `data: [DONE]` 收尾。

生产环境做流式输出，不能只写 `print(chunk.choices[0].delta.content)`，还必须解决三个核心指标与边界问题：

1. **性能三指标**：
   - **TTFT（Time To First Token，首字延迟）**：从发起请求到收到第一个非空文本块的时间，决定用户体感快慢（通常追求 1.5s 以内）。
   - **总耗时（Total Latency）**：完整流结束的时间。
   - **TPS（Tokens Per Second）**：`completion_tokens / 总耗时`（或扣除 TTFT 后的纯生成吞吐率）。
2. **流式拿 Token 账单**：默认流式响应的 `chunk.usage` 全为 `None`。必须显式传入 `stream_options={"include_usage": True}`，服务端会在**最后一个额外 chunk** 返回完整 `usage`——但这个 chunk 的 `choices` 是**空列表 `[]`**，代码必须先判空，否则直接触发 `IndexError`。
3. **检查 `finish_reason` 与中断容错**：正常结束为 `"stop"`；若为 `"length"` 说明触发了 `max_tokens` 截断；若为 `"content_filter"` 说明命中安全风控。流式读取过程中网络断开会抛出 `APITimeoutError` 或 `APIConnectionError`，需保留已接收片段并记录告警。

```python
import time
from openai import APIConnectionError, APITimeoutError
from examples.common import get_client, get_model

def stream_chat_with_metrics(prompt: str, max_tokens: int = 512) -> str:
    client = get_client(timeout=45.0)
    start_ts = time.perf_counter()
    first_token_ts: float | None = None
    chunks: list[str] = []
    finish_reason: str | None = None
    usage = None

    try:
        stream = client.chat.completions.create(
            model=get_model(),
            messages=[{"role": "user", "content": prompt}],
            max_tokens=max_tokens,
            stream=True,
            stream_options={"include_usage": True},  # 请求在末尾追加 usage 块
        )
        for chunk in stream:
            # 1) 最后一个仅含账单的 chunk，choices 为 []
            if chunk.usage is not None:
                usage = chunk.usage
            if not chunk.choices:
                continue

            choice = chunk.choices[0]
            if choice.finish_reason:
                finish_reason = choice.finish_reason

            delta = choice.delta.content
            if delta:
                if first_token_ts is None:
                    first_token_ts = time.perf_counter()
                chunks.append(delta)
                print(delta, end="", flush=True)
    except (APITimeoutError, APIConnectionError) as exc:
        print(f"\n[流式中断] 已保留 {len(''.join(chunks))} 字符，原因: {exc}")
        raise

    total_time = time.perf_counter() - start_ts
    ttft = (first_token_ts - start_ts) if first_token_ts else total_time
    out_tokens = usage.completion_tokens if usage else 0
    tps = (out_tokens / total_time) if (out_tokens and total_time > 0) else 0.0

    print(
        f"\n---\n[指标] TTFT={ttft:.2f}s | 总耗时={total_time:.2f}s | "
        f"TPS={tps:.1f} tok/s | finish_reason={finish_reason}"
    )
    if finish_reason == "length":
        print("[提示] 输出因达到 max_tokens 被截断，可调大预算或触发续写。")
    return "".join(chunks)
```

## 4. 异步高并发调用：`AsyncOpenAI` + 速率控制

当需要批量处理 50 条工单分类或 100 篇文档摘要时，同步 `OpenAI` 会因为每次网络 I/O 阻塞主线程而导致总耗时线性相加；使用 `AsyncOpenAI` 配合 `asyncio`，在等待远程模型推理的空闲期可以同时发出多路请求。

| 维度 | 同步 `OpenAI` | 异步 `AsyncOpenAI` |
| :--- | :--- | :--- |
| 执行模型 | 串行阻塞，发一条等一条 | 单线程事件循环并发调度 I/O |
| 10 条耗时 3s 的请求 | 约 30s | 约 3~4s（受限于并发度与限流） |
| 适用场景 | CLI 单次脚本、简单同步后端 | FastAPI/Web 服务、批量离线评测与清洗 |

> **关键实践**：绝不要无限制 `asyncio.gather(*1000_tasks)`，否则瞬间打爆平台 RPM/TPM 限流触发海量 `429`。务必用 `asyncio.Semaphore` 限制最大并发数，并配合 `async with` 正确关闭底层 `httpx` 连接池。

```python
import asyncio
import time
from examples.common import get_async_client, get_model

async def batch_ask(prompts: list[str], max_concurrency: int = 5) -> list[str]:
    sem = asyncio.Semaphore(max_concurrency)
    model = get_model()

    async with get_async_client(timeout=40.0) as client:
        async def _one(idx: int, text: str) -> str:
            async with sem:  # 严格控制同时在途请求数
                resp = await client.chat.completions.create(
                    model=model,
                    messages=[{"role": "user", "content": text}],
                    max_tokens=200,
                )
                return resp.choices[0].message.content or ""

        start = time.perf_counter()
        results = await asyncio.gather(
            *(_one(i, p) for i, p in enumerate(prompts)),
            return_exceptions=True,  # 单条失败不拖垮整批任务
        )
        print(f"并发完成 {len(prompts)} 条任务，总耗时 {time.perf_counter() - start:.2f}s")
        return [
            r if isinstance(r, str) else f"[FAILED: {type(r).__name__}: {r}]"
            for r in results
        ]
```

## 5. 生产级韧性设计：重试、细分异常与多模型容灾

### 5.1 超时、`max_retries` 与 SDK 异常层级

OpenAI Python SDK 内置指数退避重试，默认对**网络连接错误、超时以及 408 / 409 / 429 / 5xx** 重试 `2` 次（由 `max_retries` 控制）。注意：如果你外层自己实现了多模型降级（Fallback），建议把主客户端的 `max_retries` 设为 `0` 或 `1`，避免主模型超时 30s 重试 2 次白白拖死用户 90s。

捕获异常时应按语义分层，区分「立即失败」与「可重试/可降级」：

- **不可重试（立即告警/修代码）**：`AuthenticationError`（401 密钥无效）、`BadRequestError`（400 参数非法或超上下文长度）。
- **可重试/可降级（切备用模型）**：`RateLimitError`（429 限流或额度耗尽）、`APITimeoutError`（读取超时）、`APIConnectionError`（网络抖动）、`InternalServerError`（5xx 服务端故障）。

### 5.2 Primary -> Fallback 多模型容灾实战

```python
import os
from openai import (
    OpenAI,
    AuthenticationError,
    BadRequestError,
    RateLimitError,
    APITimeoutError,
    APIConnectionError,
    InternalServerError,
)

ROUTES = [
    {
        "name": "primary-deepseek",
        "base_url": "https://api.deepseek.com",
        "api_key": os.getenv("DEEPSEEK_API_KEY", ""),
        "model": "deepseek-chat",
    },
    {
        "name": "fallback-qwen",
        "base_url": "https://dashscope.aliyuncs.com/compatible-mode/v1",
        "api_key": os.getenv("DASHSCOPE_API_KEY", ""),
        "model": "qwen-plus",
    },
]

def call_with_fallback(messages: list[dict], timeout: float = 20.0) -> str:
    last_err: Exception | None = None
    for route in ROUTES:
        if not route["api_key"]:
            continue
        client = OpenAI(
            api_key=route["api_key"],
            base_url=route["base_url"],
            timeout=timeout,
            max_retries=1,  # 降级链路调小单节点重试，缩短故障切换时间
        )
        try:
            resp = client.chat.completions.create(model=route["model"], messages=messages)
            return resp.choices[0].message.content or ""
        except (AuthenticationError, BadRequestError) as exc:
            # 密钥错或请求体非法属于自身配置/代码问题，直接抛出不盲目降级
            raise RuntimeError(f"[{route['name']}] 不可恢复错误: {exc}") from exc
        except (RateLimitError, APITimeoutError, APIConnectionError, InternalServerError) as exc:
            print(f"[容灾切换] {route['name']} 异常 ({type(exc).__name__})，尝试下一路由...")
            last_err = exc
    raise RuntimeError(f"所有模型路由均不可用，最后错误: {last_err}")
```

## 6. 高频报错排查表与课后练习

### 6.1 高频报错速查

| 状态码 / 异常 | 典型根因 | 排查与修复方案 |
| :--- | :--- | :--- |
| `401 AuthenticationError` | Key 过期、复制带空格、或把 A 平台 Key 传给了 B 平台 `base_url` | 打印 `base_url` 与 Key 前 6 位核对；确认 `.env` 未被旧系统环境变量覆盖 |
| `404 NotFoundError` | `base_url` 路径写错（如漏了 `/compatible-mode/v1`）或模型名拼错 | 对照 1.2 节配置表逐字核对 `base_url` 与平台控制台最新模型 ID |
| `400 BadRequestError` | 输入超上下文窗口、`messages` 格式非法、或不支持某扩展参数 | 检查 `messages` 是否首尾角色合规；部分平台不支持 `stream_options` 时先移除测试 |
| `429 RateLimitError` | 触发 RPM/TPM 速率限制，或账户余额耗尽 | 引入 `asyncio.Semaphore` 降并发；登录控制台检查余额与限额等级 |
| `IndexError: list index out of range` | 开启 `include_usage=True` 后未判空直接取 `chunk.choices[0]` | 遍历流式 `chunk` 时先判断 `if not chunk.choices: continue` |
| `APITimeoutError` / `APIConnectionError` | 国内直连海外端点超时、代理配置错误、或长文本首字等待过久 | 检查 `HTTP_PROXY`/`HTTPS_PROXY`；推理模型或长输出适当调大 `timeout` |

### 6.2 分层课后练习

**基础题**：复制 `examples/env.example` 为 `.env`，分别配置 DeepSeek 与另一家兼容平台（如百炼或智谱），不修改 `examples/01_llm_basics.py` 的一行代码，仅改 `.env` 运行 `python examples/01_llm_basics.py` 并对比两者响应速度与 `usage`。

::: details 参考答案
1. 确认 `.gitignore` 包含 `.env`。
2. 第一次在 `.env` 设置 `LLM_BASE_URL=https://api.deepseek.com`、`LLM_MODEL=deepseek-chat` 与对应 `LLM_API_KEY`，执行 `python examples/01_llm_basics.py`。
3. 第二次仅替换上述三个变量为阿里云百炼或智谱配置，再次执行同一命令即可验证 `examples/common.py` 的解耦效果。
:::

**进阶题**：改造第 3 节的 `stream_chat_with_metrics`，将 TTFT、总耗时、输入/输出 Token 与 `finish_reason` 封装成结构化字典返回，并在检测到 `finish_reason == "length"` 时自动向 `messages` 追加一句 `"请接着上文继续输出"` 完成一次自动续写。

::: details 参考答案
```python
def stream_with_auto_continue(prompt: str, max_tokens: int = 128) -> dict:
    messages = [{"role": "user", "content": prompt}]
    full_text = ""
    for _ in range(2):  # 最多自动续写 1 次，防止死循环
        part = stream_chat_with_metrics(messages[-1]["content"], max_tokens=max_tokens)
        full_text += part
        # 实际工程中应由 stream 函数同时返回 (part, finish_reason, metrics)
        messages.append({"role": "assistant", "content": part})
        messages.append({"role": "user", "content": "请紧接上文继续，不要重复已输出内容。"})
    return {"text": full_text, "turns": len(messages) // 2}
```
:::

**挑战题**：将第 4 节的 `AsyncOpenAI` + `asyncio.Semaphore` 与第 5 节的 Primary/Fallback 容灾结合，实现一个异步批量处理函数：并发上限为 4，任意单条任务在主模型遇到 `RateLimitError` 或 `APITimeoutError` 时自动切换到备用异步客户端，最后输出成功率、主备命中次数与平均耗时。

::: details 参考答案
```python
import asyncio
from openai import AsyncOpenAI, RateLimitError, APITimeoutError

async def resilient_batch(prompts: list[str], routes: list[dict], limit: int = 4):
    sem = asyncio.Semaphore(limit)
    clients = [
        (r["name"], r["model"], AsyncOpenAI(api_key=r["api_key"], base_url=r["base_url"], max_retries=0, timeout=20.0))
        for r in routes if r["api_key"]
    ]
    hits = {name: 0 for name, _, _ in clients}

    async def _run_one(text: str) -> str:
        async with sem:
            for name, model, cli in clients:
                try:
                    resp = await cli.chat.completions.create(
                        model=model, messages=[{"role": "user", "content": text}]
                    )
                    hits[name] += 1
                    return resp.choices[0].message.content or ""
                except (RateLimitError, APITimeoutError):
                    continue
            raise RuntimeError("主备路由均超时或限流")

    try:
        results = await asyncio.gather(*(_run_one(p) for p in prompts), return_exceptions=True)
        return results, hits
    finally:
        await asyncio.gather(*(cli.close() for _, _, cli in clients))
```
:::
