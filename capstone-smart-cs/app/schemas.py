"""接口请求与响应数据模型（Pydantic 数据安检员）"""
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class ChatRequest(BaseModel):
    session_id: str = Field(default="demo-user", min_length=1, max_length=64)
    message: str = Field(..., min_length=1, max_length=2000)
    image_base64: Optional[str] = Field(default=None, description="可选：买家上传的商品破损图或发票 Base64")
    image_name: Optional[str] = Field(default=None, description="可选：图片文件名")


class SourceItem(BaseModel):
    doc_id: str = ""
    title: str
    category: str = ""
    score: float


class TraceInfo(BaseModel):
    trace_id: str = ""
    mode: str
    route: str
    pii_masked: bool
    tools_called: List[str] = Field(default_factory=list)
    latency_ms: int = 0


class ChatResponse(BaseModel):
    session_id: str
    message_id: int = 0
    reply: str
    handoff_to_human: bool = False
    ticket_id: Optional[str] = None
    approval_id: Optional[str] = None
    sources: List[SourceItem] = Field(default_factory=list)
    trace: TraceInfo


class FeedbackRequest(BaseModel):
    feedback: int = Field(..., description="1 表示满意点赞，-1 表示不满意点踩")


class KBDocCreate(BaseModel):
    title: str = Field(..., min_length=2, max_length=120)
    category: str = Field(default="售后政策", min_length=1, max_length=40)
    content: str = Field(..., min_length=5, max_length=5000)


class TicketUpdateRequest(BaseModel):
    status: str = Field(..., pattern="^(open|in_progress|resolved)$")
    agent_note: str = Field(default="", max_length=1000)


class RefundDecisionRequest(BaseModel):
    decision: str = Field(..., pattern="^(approved|rejected)$")
    reviewer_note: str = Field(default="", max_length=500)


class GenericResponse(BaseModel):
    status: str
    data: Optional[Dict[str, Any]] = None
