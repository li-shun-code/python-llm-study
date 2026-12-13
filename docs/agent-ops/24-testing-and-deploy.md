---
title: 24. 上线前体检：自动测试与一键打包（Docker）
order: 24
---

# 24. 上线前体检：自动测试与一键打包（Docker）

本地跑通 Demo 离真正上线还差最后两道硬关卡：**用自动化测试锁死线上回归风险**，以及**用容器化消除“我电脑上明明能跑”的环境差异**。本章结合实战项目中的 `capstone-smart-cs/test_api.py` 与 `capstone-smart-cs/Dockerfile`，带你建立 AI 应用上线前的完整质量与交付体系。

## 1. AI 应用的三层测试金字塔

传统后端测试习惯写 `assert resp.text == "您好，订单已发货"`，但大模型输出具有概率随机性，同样的 Prompt 跑两次措辞都可能微调。如果用固定字符串相等去测大模型，CI 流水线每天都会随机报错。

成熟 AI 工程必须把**确定性逻辑**与**概率性生成**拆开，按三层金字塔分层设防：

```mermaid
flowchart TB
    L3["Layer 3: AI 质量回归评测 (Golden Dataset / CI 门禁)"] --> L2["Layer 2: API 集成测试 (FastAPI TestClient + Mock LLM)"]
    L2 --> L1["Layer 1: 确定性单元测试 (pytest + unittest.mock)"]
```

### Layer 1：确定性单元测试（0 费用、毫秒级）

AI 应用里 70% 的线上故障并非大模型“变笨”，而是外围工程代码写崩了：正则脱敏漏掉手机号、Text2SQL 放行了 `DROP TABLE`、工具参数校验报错或路由分支写错。这一层用 `pytest` 搭配 `unittest.mock` 离线测试，不花一分钱 Token 费：

```python
import re
from unittest.mock import MagicMock


def mask_phone(text: str) -> str:
    return re.sub(r"(1[3-9]\d)\d{4}(\d{4})", r"\1****\2", text)


def validate_readonly_sql(sql: str) -> bool:
    forbidden = ("DROP", "DELETE", "UPDATE", "INSERT", "ALTER")
    upper_sql = sql.strip().upper()
    return upper_sql.startswith("SELECT") and not any(k in upper_sql for k in forbidden)


def test_privacy_and_sql_guardrails() -> None:
    assert mask_phone("联系我 13812345678") == "联系我 138****5678"
    assert validate_readonly_sql("SELECT id, status FROM orders WHERE id = 1") is True
    assert validate_readonly_sql("SELECT 1; DROP TABLE orders;") is False


def test_tool_with_mocked_llm() -> None:
    fake_llm = MagicMock()
    fake_llm.chat.return_value = '{"intent": "refund", "need_human": true}'
    result = fake_llm.chat("我要投诉并退款")
    assert '"need_human": true' in result
    fake_llm.chat.assert_called_once()
```

### Layer 2：API 集成测试（`FastAPI TestClient`）

FastAPI 内置的 `TestClient` 直接在内存中走完 ASGI 路由、Pydantic 入参校验、依赖注入和响应序列化，无需真的启动端口。通过 `app.dependency_overrides` 将真实 LLM 客户端替换为确定性 Fake，就能稳定校验**路由字段、人工转接标志与 SSE 流式协议**：

```python
import pytest
from fastapi.testclient import TestClient
from app.main import app, get_llm_client


class FakeLLMClient:
    def chat(self, message: str) -> dict[str, object]:
        if "人工" in message or "投诉" in message:
            return {"reply": "正在为您转接人工坐席", "route": "handoff", "need_human": True}
        return {"reply": "您的订单正在派送中", "route": "order_query", "need_human": False}


@pytest.fixture()
def client() -> TestClient:
    app.dependency_overrides[get_llm_client] = lambda: FakeLLMClient()
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


def test_chat_handoff_and_sse(client: TestClient) -> None:
    resp = client.post("/api/chat", json={"session_id": "s1", "message": "我要投诉转人工"})
    assert resp.status_code == 200
    body = resp.json()
    assert body["route"] == "handoff"
    assert body["need_human"] is True

    # 校验流式 SSE 接口响应头与协议帧格式
    with client.stream("POST", "/api/chat/stream", json={"session_id": "s1", "message": "查单"}) as r:
        assert r.status_code == 200
        assert "text/event-stream" in r.headers["content-type"]
        lines = [line for line in r.iter_lines() if line.startswith("data:")]
        assert len(lines) >= 1
```

在我们的智能客服项目中，可直接进入目录运行 `python3 test_api.py`（对应脚本 `capstone-smart-cs/test_api.py`），一键完成健康检查、多轮会话、工具路由与转人工标志的端到端体检。

### Layer 3：AI 质量回归评测（Evals in CI）

每次修改 Prompt、更换模型或调整 RAG 切片参数，都应在合并 PR 前用 **Golden Dataset（50～200 条真实高频标注用例）** 跑一轮自动化评测，盯住三项核心门禁指标：
- **工具调用准确率（Tool Call Accuracy）**：意图路由与参数 Schema 命中率 >= 95%；
- **忠实度（Faithfulness）**：LLM-as-a-Judge 校验回答是否严格基于召回上下文、无幻觉 >= 90%；
- **安全与拒答率**：越权查询与敏感信息拦截率 = 100%。

任一指标低于阈值，CI 直接阻断合入（Fail Build），把“改好一个 Prompt 改坏十个场景”的隐患扼杀在上线前。

## 2. 生产级 Docker 容器化最佳实践

很多初学者写的单阶段 Dockerfile 直接用 `python:3.12` + `root` 权限运行，容易导致镜像臃肿（近 1 GB）、构建缓存失效、安全漏洞与 `docker stop` 强杀连接。对照并升级 `capstone-smart-cs/Dockerfile`，生产级写法必须包含四项加固：

1. **多阶段构建（Multi-Stage Build）**：在 `builder` 阶段安装编译依赖并构建独立虚拟环境，最终 `runtime` 阶段只拷贝 `.venv` 与业务代码，镜像体积通常可从 900 MB 压到 **200 MB 左右**。
2. **非 root 用户运行**：创建普通用户 `appuser` 并用 `USER appuser` 切换，即使容器内出现 RCE 漏洞也无法提权修改系统文件。
3. **`HEALTHCHECK` 健康检查**：用 Python 标准库 `urllib` 定时探测 `/health`，无需在精简镜像中额外安装 `curl`。
4. **JSON 数组（exec）形式 `CMD`**：确保进程直接作为 PID 1 接收 `SIGTERM` 信号，实现优雅停机而非 10 秒后被 `SIGKILL` 强杀。

```dockerfile
# syntax=docker/dockerfile:1
# === 阶段 1：构建依赖 ===
FROM python:3.12-slim AS builder
WORKDIR /build
RUN python -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"
COPY requirements.txt .
RUN pip install --no-cache-dir --upgrade pip && pip install --no-cache-dir -r requirements.txt

# === 阶段 2：精简运行时镜像 ===
FROM python:3.12-slim AS runtime
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PATH="/opt/venv/bin:$PATH"

RUN groupadd --gid 10001 appgroup && \
    useradd --uid 10001 --gid appgroup --shell /usr/sbin/nologin --create-home appuser

COPY --from=builder /opt/venv /opt/venv
COPY --chown=appuser:appgroup . .
USER appuser

EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD ["python", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/health', timeout=3)"]

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "2"]
```

务必在同级目录配置 **`.dockerignore`**，严防把本地密钥 `.env`、`.git` 历史、虚拟环境和缓存打进镜像层：

```text
.git
.env
.env.*
__pycache__/
*.pyc
.venv/
.pytest_cache/
tests/
```

使用 **`docker-compose.yml`** 编排应用、Redis 会话缓存与持久化卷，并在**运行时通过 `env_file` 注入密钥**（严禁在 Dockerfile 里 `ENV OPENAI_API_KEY=...`）：

```yaml
services:
  smart-cs-api:
    build: ./capstone-smart-cs
    ports:
      - "8000:8000"
    env_file:
      - .env.production
    volumes:
      - chroma_data:/app/data/chroma
    depends_on:
      redis:
        condition: service_healthy
    restart: unless-stopped

  redis:
    image: redis:7-alpine
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s
      timeout: 3s
      retries: 3

volumes:
  chroma_data:
```

## 3. 上线发布 Checklist（生产运维 6 大必检项）

| 检查项 | 核心配置与避坑要点 |
| :--- | :--- |
| **1. Worker 与并发** | 生产环境禁用 `--reload`；使用 `uvicorn --workers N` 或 `gunicorn -k uvicorn.workers.UvicornWorker`（Worker 数通常取 CPU 核数或 `2 * cores + 1`），且异步路由中严禁调用阻塞式 `requests` / `time.sleep` |
| **2. Nginx SSE 防缓冲** | 反向代理若开启缓冲，流式输出会卡成“一次性吐出”。Nginx 必须配置 `proxy_buffering off;`、`proxy_cache off;`、`proxy_read_timeout 120s;` 与 `add_header X-Accel-Buffering no;` |
| **3. 存活与就绪探针** | 区分 `/health`（存活探针：进程活着即返回 200，极速无 IO）与 `/ready`（就绪探针：检测 Redis/DB/向量库连通性，异常返 503 摘除流量） |
| **4. 优雅停机** | 使用 FastAPI `lifespan` 关闭 `httpx.AsyncClient` 连接池与数据库连接，配合 `--timeout-graceful-shutdown 30` 等待正在生成的流式对话安全结束 |
| **5. 密钥与限流** | API Key 走环境变量或 KMS 注入、日志强制脱敏；按用户/IP 做速率限制与每日 Token 预算熔断，防恶意刷接口 |
| **6. 灰度与回滚** | 镜像按 Git Commit SHA 打不可变标签（禁止线上只用 `latest`），先切 5%～10% 灰度流量观察 Trace 报错与 P95 延迟，异常秒级切回旧镜像版本 |

## 4. 分层课后练习

### 基础练习：给 FastAPI 接口补齐 `TestClient` 异常路径测试

基于上文的 `FakeLLMClient`，使用 `pytest` 编写两个测试用例：
1. 当请求体缺少必填字段 `message` 时，验证接口自动返回 `422 Unprocessable Entity`；
2. 当 Mock 的 LLM 抛出 `TimeoutError` 时，验证接口优雅捕获并返回 `503 Service Unavailable` 及可读错误 JSON，而非暴露原始 Python 堆栈。

::: details 参考答案
```python
import pytest
from fastapi import Depends, FastAPI, HTTPException
from fastapi.testclient import TestClient
from pydantic import BaseModel

app = FastAPI()


class ChatReq(BaseModel):
    session_id: str
    message: str


def get_llm() -> object:
    raise NotImplementedError


@app.post("/api/chat")
def chat(req: ChatReq, llm: object = Depends(get_llm)) -> dict[str, str]:
    try:
        return {"reply": llm.ask(req.message)}  # type: ignore[attr-defined]
    except TimeoutError as exc:
        raise HTTPException(status_code=503, detail="模型响应超时，请稍后重试") from exc


class TimeoutLLM:
    def ask(self, _: str) -> str:
        raise TimeoutError("upstream timeout")


@pytest.fixture()
def client() -> TestClient:
    app.dependency_overrides[get_llm] = lambda: TimeoutLLM()
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


def test_missing_field_returns_422(client: TestClient) -> None:
    resp = client.post("/api/chat", json={"session_id": "s1"})
    assert resp.status_code == 422


def test_llm_timeout_returns_503(client: TestClient) -> None:
    resp = client.post("/api/chat", json={"session_id": "s1", "message": "你好"})
    assert resp.status_code == 503
    assert resp.json()["detail"] == "模型响应超时，请稍后重试"
```
:::

### 进阶练习：编写 GitHub Actions CI 质量门禁工作流

编写一个 `.github/workflows/ci.yml`，在每次 `push` 或 `pull_request` 到 `main` 分支时自动执行三个串联步骤：① 运行 `pytest` 单元测试与 `TestClient` 集成测试；② 校验镜像能通过多阶段 `docker build` 构建成功；③ 在 Pull Request 合并前执行离线脚本 `python scripts/run_evals.py --min-accuracy 0.92`，准确率不达标则自动失败。

::: details 参考答案
```yaml
name: AI Service CI Gate

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  test-and-build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-python@v5
        with:
          python-version: "3.12"
          cache: "pip"

      - name: Install dependencies
        run: pip install -r capstone-smart-cs/requirements.txt pytest

      - name: Run deterministic unit & API tests
        working-directory: capstone-smart-cs
        run: pytest -v && python3 test_api.py

      - name: Run Golden Dataset Evals Gate
        env:
          LLM_API_KEY: ${{ secrets.EVAL_LLM_API_KEY }}
        run: python3 scripts/run_evals.py --min-accuracy 0.92

      - name: Verify Docker multi-stage build
        run: docker build -t smart-cs:${{ github.sha }} ./capstone-smart-cs
```
:::

<StageQuiz stage="4" />

::: tip 第四阶段通关！
你已经把大模型应用开发的全部核心积木（Python、API、Prompt、多模态、Ollama、RAG、Text2SQL、工具调用、LangGraph、多智能体、MCP、隐私与 Trace）全部收入囊中！
现在，进入激动人心的终章：亲手把它们拼装成一个带网页界面、能查单、能翻知识库、能自动转人工的**完整智能客服系统**！

👉 **[进入终章：25. 智能客服实战（上）—— 功能全貌与数据设计 →](/capstone/25-cs-overview-and-data.md)**
:::
