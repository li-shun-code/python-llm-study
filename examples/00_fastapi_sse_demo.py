"""第 03 篇实战案例：FastAPI DTO 校验 + 依赖注入 + SSE 流式输出"""
import asyncio
import json
from typing import AsyncGenerator
from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

app = FastAPI(title="零基础的第一个 FastAPI 流式对话接口", version="1.0.0")


class ChatInput(BaseModel):
    session_id: str = Field(default="s-1001")
    question: str = Field(min_length=1, max_length=500)


def verify_token(x_api_token: str = Header(default="demo-token")) -> str:
    if x_api_token != "demo-token":
        raise HTTPException(status_code=401, detail="无效的 X-API-Token")
    return x_api_token


@app.post("/api/echo")
async def echo(body: ChatInput, token: str = Depends(verify_token)):
    return {
        "session_id": body.session_id,
        "reply": f"已收到你的问题：{body.question}",
        "auth": token,
    }


async def fake_llm_stream(question: str) -> AsyncGenerator[str, None]:
    tokens = ["您好！", "这是", "通过", " FastAPI ", "SSE ", "实时推送的", "流式回答：", f"「{question}」"]
    for tok in tokens:
        await asyncio.sleep(0.18)
        payload = json.dumps({"delta": tok}, ensure_ascii=False)
        yield f"data: {payload}\n\n"
    yield "data: [DONE]\n\n"


@app.post("/api/chat/stream")
async def chat_stream(body: ChatInput, _token: str = Depends(verify_token)):
    return StreamingResponse(
        fake_llm_stream(body.question),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )
