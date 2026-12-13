---
title: 04. 类与对象、异常处理与网络请求
order: 4
---

# 04. 类与对象、异常处理与网络请求

写几行脚本调通大模型 API 很容易，但要构建一个能稳定跑在生产环境中的 AI 应用，光靠零散的函数和 `requests.post()` 远远不够：模型厂商可能随时切换、大模型返回的 JSON 经常缺字段或类型漂移、上游网关随时会抛出 `429` 限流或 `503` 超时、长文本生成还必须用 SSE 流式逐字渲染。

本章围绕大模型工程的真实痛点，系统构建四大核心工程能力：

1. **面向对象（OOP）与可插拔架构**：掌握封装、组合优于继承、魔术方法，以及用 `ABC` / `Protocol` 抽象多模型接口。
2. **现代数据建模**：对比 `@dataclass` 与 **Pydantic v2**，用强类型校验兜底大模型的不可靠输出，并一键生成 JSON Schema 直通 Function Calling 与 Structured Outputs。
3. **健壮异常处理与结构化日志**：设计清晰的业务异常层级，告别裸 `except:` 与满屏 `print()`，用 `logging` 输出可检索的排错日志。
4. **生产级 HTTP 与 SSE 流式通信**：吃透 `httpx` 连接池、精细四段超时、手写 SSE 逐行解析，以及防雪崩的指数退避带抖动（Jitter）重试策略。

## 1. 面向对象（OOP）工程实战

### 1.1 类与实例、`__init__` 与可变默认属性陷阱

类（Class）是数据和行为的蓝图，实例（Instance）是根据蓝图创建的具体对象。`__init__` 负责初始化实例状态，`self` 指向当前实例本身。工程中最常见的隐蔽 Bug 是**将可变对象（`list`、`dict`）直接定义在类属性中**，导致所有实例共享同一块内存并互相污染：

```python
class BadConversation:
    # 危险：类属性被所有实例共享！
    messages: list[dict[str, str]] = []

    def add(self, role: str, content: str) -> None:
        self.messages.append({"role": role, "content": content})


class Conversation:
    """正确写法：每个实例拥有独立的状态空间。"""

    default_system_prompt: str = "You are a helpful assistant."

    def __init__(self, session_id: str, system_prompt: str | None = None) -> None:
        self.session_id = session_id
        prompt = system_prompt or self.default_system_prompt
        self.messages: list[dict[str, str]] = [{"role": "system", "content": prompt}]

    def add(self, role: str, content: str) -> None:
        self.messages.append({"role": role, "content": content})
```

### 1.2 `@property`、`@classmethod` 与 `@staticmethod`

Python 通过单下划线 `_attr` 约定内部属性，配合 `@property` 在不破坏调用方语法的前提下增加校验与只读保护；同时用 `@classmethod` 提供多入口工厂方法，用 `@staticmethod` 承载与状态无关的工具函数：

```python
import os


class ModelConfig:
    def __init__(self, model: str, api_key: str, temperature: float = 0.7) -> None:
        self.model = model
        self._api_key = api_key
        self._temperature = 0.7
        self.temperature = temperature

    @property
    def temperature(self) -> float:
        return self._temperature

    @temperature.setter
    def temperature(self, value: float) -> None:
        if not 0.0 <= value <= 2.0:
            raise ValueError(f"temperature 必须在 [0.0, 2.0] 之间，收到: {value}")
        self._temperature = value

    @property
    def masked_api_key(self) -> str:
        """只读计算属性：日志打印时自动脱敏，防止泄露密钥。"""
        if len(self._api_key) <= 8:
            return "***"
        return f"{self._api_key[:4]}...{self._api_key[-4:]}"

    @classmethod
    def from_env(cls, model: str = "gpt-4o-mini") -> "ModelConfig":
        """工厂方法：从环境变量构造配置实例。"""
        api_key = os.getenv("LLM_API_KEY", "")
        if not api_key:
            raise RuntimeError("未检测到环境变量 LLM_API_KEY")
        return cls(model=model, api_key=api_key)

    @staticmethod
    def estimate_tokens(text: str) -> int:
        return max(1, len(text) // 4)
```

### 1.3 组合优于继承（Composition over Inheritance）

传统 OOP 教材常鼓励通过多层继承复用代码，但在 AI 工程中，深层继承树极易引发“类爆炸”与脆弱基类问题。现代 Python 工程推崇**组合优于继承**：把正交能力拆成独立的小组件（HTTP 传输层、重试策略、Token 统计器），通过依赖注入组装到主类中。

```mermaid
flowchart LR
    Agent["LLMService (主业务类)"] --> Client["HTTPClient (网络传输)"]
    Agent --> Policy["RetryPolicy (退避重试策略)"]
    Agent --> Tracker["TokenTracker (用量与成本统计)"]
```

### 1.4 魔术方法（Dunder Methods）实战

| 魔术方法 | 触发时机 | 工程典型用途 |
| :--- | :--- | :--- |
| `__repr__` | `repr(obj)`、调试器、日志打印 | 输出面向开发者的精确对象快照（建议包含关键状态且脱敏） |
| `__str__` | `str(obj)`、`print(obj)` | 输出面向终端用户的友好可读文本 |
| `__enter__` / `__exit__` | `with Obj() as x:` | 上下文管理器，保证文件句柄、HTTP 连接池在异常时也能安全关闭 |
| `__call__` | `obj(arg)` | 让对象像函数一样被调用（Prompt 模板、Tool 工具、Runnable 节点） |

```python
class PromptTemplate:
    def __init__(self, name: str, template: str) -> None:
        self.name = name
        self.template = template

    def __repr__(self) -> str:
        return f"PromptTemplate(name={self.name!r}, length={len(self.template)})"

    def __str__(self) -> str:
        return f"[{self.name}] {self.template}"

    def __call__(self, **kwargs: str) -> str:
        return self.template.format(**kwargs)
```

### 1.5 可插拔接口设计：`ABC` 与 `Protocol`

| 维度 | `abc.ABC`（名义子类型） | `typing.Protocol`（结构化子类型 / 静态鸭子类型） |
| :--- | :--- | :--- |
| 绑定方式 | 子类必须显式继承 `class OpenAI(BaseLLMClient)` | 无需继承，只要实现了同名同签名方法即自动匹配 |
| 检查时机 | **运行时**实例化时强制校验抽象方法是否实现 | **静态类型检查阶段**（`mypy`/`pyright`），零运行时开销 |
| 默认实现 | 可直接在基类中编写模板方法与共享逻辑 | 仅定义契约签名（配合 `@runtime_checkable` 可支持 `isinstance`） |
| 适用场景 | 内部核心框架、需要共享基类代码和强制约束的插件体系 | 对接第三方库、高解耦回调与组件装配（如 Retriever、Tokenizer） |

```python
from abc import ABC, abstractmethod
from typing import Protocol, runtime_checkable


class BaseLLMClient(ABC):
    def __init__(self, model: str) -> None:
        self.model = model

    @abstractmethod
    def chat(self, prompt: str) -> str:
        """子类必须实现同步对话接口，否则实例化时直接抛出 TypeError。"""

    def summarize(self, text: str) -> str:
        return self.chat(f"请用一句话总结以下内容：\n{text}")


@runtime_checkable
class BaseRetriever(Protocol):
    def retrieve(self, query: str, top_k: int = 3) -> list[str]: ...
```

## 2. 现代数据建模：`@dataclass` 与 Pydantic v2

| 对比维度 | 标准库 `@dataclass` | **Pydantic v2 (`BaseModel`)** |
| :--- | :--- | :--- |
| 依赖要求 | Python 标准库，零外部依赖 | 第三方库（核心引擎 `pydantic-core` 基于 Rust 编写） |
| 运行时类型校验 | 无（类型注解仅用于静态检查） | **强校验 + 自动类型转换**（如 `"0.95"` -> `0.95`） |
| 约束与清洗 | 需手写 `__post_init__` | `Field(ge=0, le=1)`、`@field_validator`、`@model_validator` |
| JSON 序列化/反序列化 | 需配合 `asdict()` 与 `json` 模块手动处理 | 原生 `model_validate_json()` 与 `model_dump_json()` |
| JSON Schema 生成 | 不支持 | 原生 **`model_json_schema()`**，直通大模型工具调用 |
| 推荐场景 | 内部可信数据流、轻量值对象、配置常量 | **外部不可信边界**（HTTP API 入参/出参、LLM 输出解析） |

Pydantic v2（废弃了 v1 的 `.dict()` / `.json()` / `.parse_raw()`，统一使用 `model_*` 前缀方法）专门用来守住大模型输出这道不可信边界：

```python
import json
from typing import Literal
from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    ValidationError,
    field_validator,
    model_validator,
)


class TicketExtraction(BaseModel):
    """从用户反馈中提取的结构化工单模型。"""

    model_config = ConfigDict(str_strip_whitespace=True, extra="ignore")

    category: Literal["billing", "bug", "feature", "other"] = Field(description="工单分类")
    priority: int = Field(ge=1, le=5, description="优先级，1 最高，5 最低")
    confidence: float = Field(ge=0.0, le=1.0, description="模型提取置信度")
    summary: str = Field(min_length=5, max_length=120, description="一句话摘要")
    needs_human_review: bool = Field(default=False, description="是否需要人工复核")

    @field_validator("category", mode="before")
    @classmethod
    def normalize_category(cls, value: object) -> object:
        if isinstance(value, str):
            return value.strip().lower()
        return value

    @model_validator(mode="after")
    def enforce_low_confidence_review(self) -> "TicketExtraction":
        if self.confidence < 0.7:
            self.needs_human_review = True
        return self


raw_llm_json = """
{
  "category": "  BUG ",
  "priority": "2",
  "confidence": "0.62",
  "summary": "  导出 PDF 报表时偶发空白页  ",
  "extra_hallucinated_field": "ignored"
}
"""

ticket = TicketExtraction.model_validate_json(raw_llm_json)
print(ticket.model_dump_json(indent=2))

# 一键生成标准 JSON Schema，直接传给 Structured Outputs 或 Tool Calling
schema = TicketExtraction.model_json_schema()
print(json.dumps(schema, ensure_ascii=False, indent=2))
```

## 3. 健壮的异常处理与结构化日志体系

### 3.1 Python 异常继承树与自定义异常层级

```mermaid
flowchart TD
    Base["BaseException (所有异常根类)"] --> Exit["SystemExit (sys.exit 退出信号)"]
    Base --> KB["KeyboardInterrupt (Ctrl+C 中断信号)"]
    Base --> Exc["Exception (常规业务与运行时异常基类)"]
    Exc --> Val["ValueError / TypeError / KeyError"]
    Exc --> OS["OSError (网络/文件 I/O 错误)"]
    Exc --> Custom["LLMError (自定义业务异常基类)"]
    Custom --> API["LLMAPIError (HTTP 状态码异常)"]
    Custom --> Schema["SchemaValidationError (模型输出解析异常)"]
    API --> Rate["RateLimitError (HTTP 429 限流)"]
    API --> Auth["AuthenticationError (HTTP 401 鉴权失败)"]
```

```python
class LLMError(Exception):
    """大模型客户端所有自定义异常的基类。"""


class LLMAPIError(LLMError):
    def __init__(self, message: str, *, status_code: int | None = None, request_id: str | None = None) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.request_id = request_id


class AuthenticationError(LLMAPIError):
    """HTTP 401/403：密钥无效或无权限，不可重试，应立即失败。"""


class RateLimitError(LLMAPIError):
    """HTTP 429：触发限流，可按 retry_after 退避重试。"""

    def __init__(self, message: str, *, retry_after: float | None = None, request_id: str | None = None) -> None:
        super().__init__(message, status_code=429, request_id=request_id)
        self.retry_after = retry_after


class ServerUnavailableError(LLMAPIError):
    """HTTP 500/502/503/504：服务端临时抖动，适合重试。"""


class SchemaValidationError(LLMError):
    """大模型返回的 JSON 无法通过 Pydantic 校验。"""
```

三条生产铁律：
1. **严禁裸 `except:`**：会连同 `Ctrl+C`（`KeyboardInterrupt`）和 `SystemExit` 一起吞掉。
2. **保留异常链**：转换异常时用 `raise SchemaValidationError("解析失败") from exc`。
3. **不静默吞异常**：切忌 `except Exception: pass`，至少打一条 `WARNING` 日志。

### 3.2 用标准库 `logging` 替代满屏 `print`

```python
import json
import logging
from datetime import datetime, timezone


class JsonFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        payload: dict[str, object] = {
            "ts": datetime.now(timezone.utc).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "msg": record.getMessage(),
        }
        ctx = getattr(record, "ctx", None)
        if isinstance(ctx, dict):
            payload.update(ctx)
        if record.exc_info:
            payload["exception"] = self.formatException(record.exc_info)
        return json.dumps(payload, ensure_ascii=False)


def setup_logger(name: str = "llm_client", level: int = logging.INFO) -> logging.Logger:
    logger = logging.getLogger(name)
    logger.setLevel(level)
    if not logger.handlers:
        handler = logging.StreamHandler()
        handler.setFormatter(JsonFormatter())
        logger.addHandler(handler)
    logger.propagate = False
    return logger
```

## 4. 生产级 HTTP 通信、SSE 流式解析与指数退避重试

### 4.1 高频 HTTP 状态码处置矩阵

| 状态码 | 含义 | 是否重试 | 生产处置策略 |
| :--- | :--- | :--- | :--- |
| `200` | OK | 否 | 正常解析响应体或消费 SSE 流 |
| `400` | Bad Request | **否** | 参数错误（上下文超长、Schema 非法），立即失败并修复请求 |
| `401` | Unauthorized | **否** | API Key 无效或过期，立即抛出 `AuthenticationError` |
| `402` | Payment Required | **否** | 账户余额不足，立即告警并触发备用厂商降级 |
| `429` | Too Many Requests | **是** | 限流；优先尊重 `Retry-After` 响应头，叠加退避抖动重试 |
| `500` / `503` | Server Error / Unavailable | **是** | 上游临时抖动或过载，有限次数指数退避重试 |

### 4.2 `httpx` 连接池、四段超时与手动解析 SSE 流

现代 AI 工程（包括官方 `openai`、`anthropic`、`google-genai` SDK 底层）已全面转向 **`httpx`**，原生支持异步与连接池复用。大模型首字输出（TTFT）动辄 15~60 秒，必须遵循**短建连、长读取**超时原则：

```python
import json
from collections.abc import AsyncIterator
import httpx


async def stream_openai_compatible(
    url: str,
    api_key: str,
    payload: dict[str, object],
) -> AsyncIterator[str]:
    """异步逐行解析标准 SSE 流（data: {...}），实时产出增量文本。"""
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
        "Accept": "text/event-stream",
    }
    timeout = httpx.Timeout(connect=5.0, read=60.0, write=10.0, pool=5.0)

    async with httpx.AsyncClient(timeout=timeout) as client:
        async with client.stream("POST", url, headers=headers, json=payload) as resp:
            resp.raise_for_status()
            async for raw_line in resp.aiter_lines():
                line = raw_line.strip()
                if not line or line.startswith(":") or not line.startswith("data:"):
                    continue
                data_str = line.removeprefix("data:").strip()
                if data_str == "[DONE]":
                    break
                chunk = json.loads(data_str)
                choices = chunk.get("choices") or []
                if choices:
                    content = (choices[0].get("delta") or {}).get("content")
                    if content:
                        yield content
```

### 4.3 指数退避重试 + 随机抖动（Exponential Backoff + Jitter）

遇到 `429`/`503` 时，所有客户端同时固定 1 秒重试会引发**重试风暴**。标准退避公式：

```text
delay = min(base_delay * (2 ** attempt), max_delay) * (0.5 + random(0, 0.5))
```

## 5. 综合实战：封装生产级迷你大模型 HTTP 客户端

下面整合 OOP 组合、上下文管理器、Pydantic v2 校验、自定义异常、结构化 JSON 日志、`httpx` 连接池与带抖动指数退避，实现一个可直接复用的 `MiniLLMClient`：

```python
import json
import logging
import random
import time
from typing import TypeVar

import httpx
from pydantic import BaseModel, ValidationError

T = TypeVar("T", bound=BaseModel)


class MiniLLMClient:
    """带连接池、指数退避重试、Pydantic 强校验与结构化日志的迷你客户端。"""

    def __init__(
        self,
        base_url: str,
        api_key: str,
        model: str = "deepseek-chat",
        max_retries: int = 3,
        logger: logging.Logger | None = None,
    ) -> None:
        self.model = model
        self.max_retries = max_retries
        self.logger = logger or setup_logger("mini_llm")
        self._client = httpx.Client(
            base_url=base_url.rstrip("/"),
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
            },
            timeout=httpx.Timeout(connect=5.0, read=60.0, write=10.0, pool=5.0),
            limits=httpx.Limits(max_connections=50, max_keepalive_connections=10),
        )

    def __enter__(self) -> "MiniLLMClient":
        return self

    def __exit__(self, exc_type, exc_val, exc_tb) -> bool:
        self._client.close()
        return False

    def _post_with_retry(self, path: str, payload: dict[str, object]) -> dict:
        for attempt in range(1, self.max_retries + 1):
            start = time.perf_counter()
            try:
                resp = self._client.post(path, json=payload)
                req_id = resp.headers.get("x-request-id")
                if resp.status_code in (401, 403):
                    raise AuthenticationError("API Key 无效或无权限", status_code=resp.status_code, request_id=req_id)
                if resp.status_code == 429:
                    retry_after = float(resp.headers["Retry-After"]) if "Retry-After" in resp.headers else None
                    raise RateLimitError("触发上游限流", retry_after=retry_after, request_id=req_id)
                if resp.status_code >= 500:
                    raise ServerUnavailableError(f"服务端错误 {resp.status_code}", status_code=resp.status_code, request_id=req_id)
                resp.raise_for_status()
                elapsed_ms = round((time.perf_counter() - start) * 1000, 1)
                self.logger.info("LLM 调用成功", extra={"ctx": {"model": self.model, "latency_ms": elapsed_ms, "attempt": attempt}})
                return resp.json()
            except (RateLimitError, ServerUnavailableError, httpx.TimeoutException) as err:
                if attempt == self.max_retries:
                    raise
                delay = getattr(err, "retry_after", None) or (min(1.0 * (2 ** (attempt - 1)), 15.0) * (0.5 + random.random() * 0.5))
                self.logger.warning("瞬时故障准备重试", extra={"ctx": {"attempt": attempt, "delay_s": round(delay, 2), "error": str(err)}})
                time.sleep(delay)
        raise LLMAPIError("超过最大重试次数")

    def chat_structured(self, prompt: str, response_model: type[T]) -> T:
        payload = {
            "model": self.model,
            "temperature": 0.0,
            "response_format": {"type": "json_object"},
            "messages": [
                {"role": "system", "content": f"严格按以下 JSON Schema 返回合法 JSON：\n{json.dumps(response_model.model_json_schema(), ensure_ascii=False)}"},
                {"role": "user", "content": prompt},
            ],
        }
        data = self._post_with_retry("/chat/completions", payload)
        raw_content = data["choices"][0]["message"]["content"]
        try:
            return response_model.model_validate_json(raw_content)
        except ValidationError as exc:
            raise SchemaValidationError(f"模型输出不符合 {response_model.__name__}: {exc}") from exc
```

## 6. 分层课后练习

1. **【基础题】脱敏配置类**：扩展第 1.2 节的 `ModelConfig`，重写 `__repr__`，确保 `print(repr(cfg))` 打印出 `masked_api_key` 而绝不暴露原始明文密钥。
2. **【进阶题】Pydantic 联合校验**：定义 `RefundDecision(BaseModel)`，包含 `order_id: str`、`amount: float`（大于 0）、`approved: bool`、`reason: str`；使用 `@model_validator(mode="after")` 实现规则：当 `amount > 500` 时，如果 `approved=True` 且 `reason` 长度小于 10 字，则抛出校验失败错误。
3. **【工程题】为 `MiniLLMClient` 编写无网单元测试**：利用 `httpx.MockTransport` 模拟“第 1 次返回 HTTP 429，第 2 次返回 HTTP 200 合法 JSON”，验证重试逻辑与 Pydantic 解析是否按预期工作。

::: details 💡 点击查看参考答案与完整代码
**2. 进阶题参考代码**：
```python
from pydantic import BaseModel, Field, model_validator

class RefundDecision(BaseModel):
    order_id: str = Field(min_length=5)
    amount: float = Field(gt=0)
    approved: bool
    reason: str

    @model_validator(mode="after")
    def check_large_refund_reason(self) -> "RefundDecision":
        if self.amount > 500 and self.approved and len(self.reason.strip()) < 10:
            raise ValueError("超过 500 元的退款审批必须填写不少于 10 字的详细理由")
        return self
```

**3. 工程题思路**：
`httpx.Client(transport=httpx.MockTransport(handler))` 允许在完全不联网的情况下拦截所有 HTTP 请求。在 `handler` 中用计数器记录调用次数：第 1 次返回 `httpx.Response(429, headers={"Retry-After": "0.1"})`，第 2 次返回 `httpx.Response(200, json={"choices": [{"message": {"content": "{...}"}}]})`，即可毫秒级完成重试与反序列化回归测试。
:::
