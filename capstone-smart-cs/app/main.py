"""FastAPI 应用总入口：买家聊天（含 SSE 流式）+ 坐席工单/退款审批 + 知识库热更新 + 运营看板"""
from pathlib import Path
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from app.agent import smart_cs_agent
from app.config import BASE_DIR, settings
from app.memory import memory_store
from app.schemas import (
    ChatRequest,
    ChatResponse,
    FeedbackRequest,
    KBDocCreate,
    RefundDecisionRequest,
    TicketUpdateRequest,
)
from app.tools import (
    create_kb_doc,
    decide_refund_approval,
    delete_kb_doc,
    get_analytics_summary,
    list_audit_traces,
    list_kb_docs,
    list_orders,
    list_refund_approvals,
    list_tickets,
    update_kb_doc,
    update_ticket,
)

app = FastAPI(
    title="企业级智能客服系统 v2.0（双端工作台 + 业务闭环 + 在线运维）",
    version="2.0.0",
)

STATIC_DIR = Path(BASE_DIR) / "static"
app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")


@app.get("/")
def index():
    return FileResponse(STATIC_DIR / "index.html")


@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "version": "2.0.0",
        "mode": "llm" if settings.is_llm_configured else "local_demo",
        "model": settings.LLM_MODEL if settings.is_llm_configured else "local-closed-loop-demo",
        "auto_refund_limit": settings.AUTO_REFUND_LIMIT,
    }


# ======================== 买家聊天与多会话 API ========================

@app.post("/api/chat", response_model=ChatResponse)
def chat(req: ChatRequest) -> ChatResponse:
    return smart_cs_agent.handle(
        session_id=req.session_id,
        message=req.message,
        image_base64=req.image_base64,
        image_name=req.image_name,
    )


@app.post("/api/chat/stream")
async def chat_stream(req: ChatRequest):
    return StreamingResponse(
        smart_cs_agent.handle_stream(
            session_id=req.session_id,
            message=req.message,
            image_base64=req.image_base64,
            image_name=req.image_name,
        ),
        media_type="text/event-stream",
    )


@app.get("/api/sessions")
def get_sessions():
    return {"sessions": memory_store.list_sessions()}


@app.get("/api/sessions/{session_id}/messages")
def get_session_messages(session_id: str):
    return {"session_id": session_id, "messages": memory_store.get_session_messages(session_id)}


@app.post("/api/reset/{session_id}")
def reset_session(session_id: str):
    memory_store.reset(session_id)
    return {"status": "reset", "session_id": session_id}


@app.post("/api/messages/{message_id}/feedback")
def submit_feedback(message_id: int, req: FeedbackRequest):
    if req.feedback not in (1, -1):
        raise HTTPException(status_code=400, detail="feedback 必须为 1 或 -1")
    ok = memory_store.set_feedback(message_id, req.feedback)
    if not ok:
        raise HTTPException(status_code=404, detail="消息不存在")
    return {"status": "ok", "message_id": message_id, "feedback": req.feedback}


# ======================== 坐席工单、订单与大额退款审批 API ========================

@app.get("/api/orders")
def get_orders():
    return {"orders": list_orders()}


@app.get("/api/tickets")
def get_tickets():
    return {"tickets": list_tickets()}


@app.patch("/api/tickets/{ticket_id}")
def patch_ticket(ticket_id: str, req: TicketUpdateRequest):
    updated = update_ticket(ticket_id, req.status, req.agent_note)
    if not updated:
        raise HTTPException(status_code=404, detail="工单不存在")
    return {"status": "ok", "ticket": updated}


@app.get("/api/refunds")
def get_refunds():
    return {"refunds": list_refund_approvals()}


@app.post("/api/refunds/{approval_id}/decision")
def decide_refund(approval_id: str, req: RefundDecisionRequest):
    updated = decide_refund_approval(approval_id, req.decision, req.reviewer_note)
    if not updated:
        raise HTTPException(status_code=404, detail="退款审批单不存在")
    return {"status": "ok", "approval": updated}


# ======================== 知识库在线管理（热更新）API ========================

@app.get("/api/kb")
def get_kb():
    return {"docs": list_kb_docs()}


@app.post("/api/kb")
def add_kb(req: KBDocCreate):
    doc = create_kb_doc(req.title, req.category, req.content)
    return {"status": "created", "doc": doc}


@app.put("/api/kb/{doc_id}")
def edit_kb(doc_id: str, req: KBDocCreate):
    doc = update_kb_doc(doc_id, req.title, req.category, req.content)
    if not doc:
        raise HTTPException(status_code=404, detail="知识库文档不存在")
    return {"status": "updated", "doc": doc}


@app.delete("/api/kb/{doc_id}")
def remove_kb(doc_id: str):
    if not delete_kb_doc(doc_id):
        raise HTTPException(status_code=404, detail="知识库文档不存在")
    return {"status": "deleted", "doc_id": doc_id}


# ======================== 运营看板与 Trace 审计 API ========================

@app.get("/api/analytics")
def analytics():
    return get_analytics_summary()


@app.get("/api/traces")
def traces(limit: int = 30):
    return {"traces": list_audit_traces(limit=limit)}


@app.get("/api/settings/llm")
def get_llm_settings():
    from app.llm_client import llm_client

    return llm_client.get_public_config()


@app.post("/api/settings/llm")
def update_llm_settings(body: dict):
    from app.llm_client import llm_client

    updated = llm_client.reconfigure(
        api_key=str(body.get("api_key", "")),
        base_url=str(body.get("base_url", settings.LLM_BASE_URL)),
        model=str(body.get("model", settings.LLM_MODEL)),
    )
    return {"status": "updated", "config": updated}
