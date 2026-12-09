---
title: 27. 从零实现智能客服（三）：组装大脑、SSE 流式与双端工作台
order: 27
---

# 27. 从零实现智能客服（三）：组装大脑、SSE 流式与双端工作台

> **本篇目标（把所有零件组装成完整网站）**
> 1. 写出 `app/llm_client.py` 与 `app/agent.py`：串联隐私脱敏、多模态看图、工具调用闭环、Trace 审计与 **SSE 流式打字机推送**。
> 2. 写出 `app/main.py`：用 FastAPI 暴露买家端、坐席审批台、知识库管理与运营看板 4 大组接口。
> 3. 写出 `static/index.html`：零前端框架编译负担，纯 HTML/CSS/JS 实现清爽白色 **4 标签双端工作台**。

## 1. 写出 `app/agent.py`：智能客服大脑的 5 道标准流水线

每一次买家发来消息（或者顺手上传了一张商品破损照片），`SmartCSAgent.handle()` 都会按严格的 5 道工序处理：

```mermaid
flowchart LR
    In["买家消息 / 图片"] --> P1["① 隐私打码\n手机号/邮箱/身份证脱敏"]
    P1 --> P2["② 投诉与转人工护栏\n命中直接建工单+AI摘要"]
    P2 -->|正常咨询| P3["③ 多模态识图 + 意图路由\n云端 Function Calling / 本地闭环引擎"]
    P3 --> P4["④ 执行 5 大业务工具\n查单/改址/退款/RAG"]
    P4 --> P5["⑤ 落库持久化 + Trace 审计\n写入 messages 与 audit_traces"]
```

### 重点 1：隐私脱敏（`mask_pii`）
在把文字存库或发给云端大模型前，先用 3 行正则把手机号、邮箱、18 位身份证号全部替换成 `[手机号已脱敏]`，并在 Trace 审计日志里打上 `pii_masked = True` 标记。

### 重点 2：多模态看图分析（`_analyze_image`）
如果买家点击了聊天框左下角的「📷 传图」上传了商品破损图或发票照片，前端会把图片转成 Base64 传给后端：
- 配了真实 API Key 时，调用多模态视觉模型（如 `qwen-vl-plus`）客观核验图片内容；
- 没配 Key 时，走本地仿真视觉质检引擎，依然能完整跑通“看图 + 结合售后运费政策答复”的流程！

### 重点 3：SSE 流式打字机接口（`handle_stream`）
相比传统一次性干等好几秒，我们的 `handle_stream()` 会分三种事件实时推给浏览器：
1. `{"type": "step", "text": "已调用工具：query_order、search_knowledge_base"}` → 前端在气泡上方实时提示正在干嘛；
2. `{"type": "token", "text": "..."}` → 逐块打字机流式渲染；
3. `{"type": "done", "payload": {...}}` → 推送 `message_id`、引用来源和耗时，立刻挂上 👍/👎 满意度反馈按钮。

## 2. 写出 `app/main.py`：4 大模块 API 全览

打开 `capstone-smart-cs/app/main.py`，所有接口按业务域清晰分成 4 组，启动后访问 `localhost:8000/docs` 就能在线交互调试：

| 业务分组 | 核心接口 | 作用 |
| --- | --- | --- |
| **买家聊天与多会话** | `POST /api/chat/stream`、`GET /api/sessions`、`POST /api/messages/{id}/feedback` | 流式对话、历史会话持久化切换、点赞/点踩 |
| **坐席工单与审批台** | `GET /api/refunds`、`POST /api/refunds/{id}/decision`、`PATCH /api/tickets/{id}`、`GET /api/orders` | 主管同意/驳回大额退款、坐席跟进结单、查看实时订单 |
| **知识库在线管理** | `GET/POST /api/kb`、`PUT/DELETE /api/kb/{id}` | 网页端增删改查政策，自动触发 RAG 索引热更新 |
| **运营看板与审计** | `GET /api/analytics`、`GET /api/traces`、`GET /api/health` | AI 解决率、满意度、待审批数与全链路 Trace 明细 |

## 3. 写出 `static/index.html`：纯白 4 标签双端工作台

为了让零基础同学不需要折腾 Node/Webpack/React 也能直接拥有商业级交互界面，我们把整个双端工作台写成了一份干净的 `static/index.html`：
- **Tab 1 · 买家聊天端**：左侧多会话列表 + 顶部 6 个一键体验快捷按钮 + `fetch` 读取 SSE 流式打字机 + 传图按钮 + 每条回复带路由标签与 👍/👎 按钮；
- **Tab 2 · 坐席工单与审批**：大额退款队列（直接点「同意退款」或「驳回」）+ 人工工单表（清晰高亮 🤖 AI 交接摘要）+ 实时订单表；
- **Tab 3 · 知识库在线管理**：填标题、选分类、写正文，点一下保存，回到 Tab 1 立刻就能问到刚加的新政策；
- **Tab 4 · 运营看板与 Trace**：7 张实时 KPI 卡片 + 完整 Trace 审计日志表格。

## 完整源码对照（可直接复制到你新建的对应文件）

::: details 📋 展开完整可复制代码：app/llm_client.py（支持网页热切换的模型客户端完整代码）

```python
"""统一 LLM 客户端封装（支持网页端热切换 DeepSeek / 通义千问 / Ollama / 零 Key 演示模式）"""
from typing import Any, Dict, Optional
from app.config import settings


class LLMClientWrapper:
    def __init__(self) -> None:
        self._client: Optional[Any] = None
        self.reconfigure(settings.LLM_API_KEY, settings.LLM_BASE_URL, settings.LLM_MODEL)

    def reconfigure(self, api_key: str, base_url: str, model: str) -> Dict[str, Any]:
        """支持在管理后台热切换模型与密钥，无需重启服务"""
        settings.LLM_API_KEY = (api_key or "").strip()
        settings.LLM_BASE_URL = (base_url or "https://api.deepseek.com").strip()
        settings.LLM_MODEL = (model or "deepseek-chat").strip()
        self._client = None

        if settings.is_llm_configured:
            try:
                from openai import OpenAI

                self._client = OpenAI(
                    api_key=settings.LLM_API_KEY,
                    base_url=settings.LLM_BASE_URL,
                )
            except ImportError:
                self._client = None
        return self.get_public_config()

    def get_public_config(self) -> Dict[str, Any]:
        masked_key = ""
        if settings.is_llm_configured:
            k = settings.LLM_API_KEY
            masked_key = k[:4] + "****" + k[-4:] if len(k) > 8 else "****"
        return {
            "mode": "llm" if self.enabled else "local_demo",
            "base_url": settings.LLM_BASE_URL,
            "model": settings.LLM_MODEL,
            "has_api_key": settings.is_llm_configured,
            "masked_api_key": masked_key,
        }

    @property
    def enabled(self) -> bool:
        return self._client is not None

    @property
    def raw(self) -> Any:
        if self._client is None:
            raise RuntimeError("LLM_API_KEY 未配置或未安装 openai 包，当前处于本地演示模式")
        return self._client

    @property
    def model(self) -> str:
        return settings.LLM_MODEL


llm_client = LLMClientWrapper()
```

:::

::: details 📋 展开完整可复制代码：app/agent.py（客服大脑 + 多模态 + SSE 流式完整代码）

```python
"""智能客服大脑 v2.0：隐私脱敏 + 多模态看图 + 5 工具业务闭环 + 人工审批 + Trace 审计 + SSE 流式输出"""
import asyncio
import json
import re
import time
from typing import Any, AsyncGenerator, Dict, List, Optional, Tuple
from app.config import settings
from app.llm_client import llm_client
from app.memory import memory_store
from app.schemas import ChatResponse, SourceItem, TraceInfo
from app.tools import (
    TOOLS_SCHEMA,
    apply_refund,
    escalate_to_human,
    query_order,
    save_audit_trace,
    search_knowledge_base,
    update_shipping_address,
)

ORDER_ID_RE = re.compile(r"\bORD-\d{4,}\b", re.IGNORECASE)
PHONE_RE = re.compile(r"(?<!\d)(1[3-9]\d{9})(?!\d)")
EMAIL_RE = re.compile(r"[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+")
IDCARD_RE = re.compile(r"(?<!\d)(\d{17}[\dXx])(?!\d)")

HANDOFF_KEYWORDS = ("转人工", "找人工", "投诉", "太差了", "骗子", "工商局", "12315", "发错货", "要求赔偿")
REFUND_KEYWORDS = ("申请退款", "我要退款", "帮我退货", "退一下", "办理退款", "申请退货")
ADDR_KEYWORDS = ("改地址", "修改地址", "换个地址", "收货地址改为", "地址改成", "寄到")

SYSTEM_PROMPT = """你是星辰商城的官方智能客服「小星」。请严格遵守以下规则：
1. 回答政策类问题时，先调用 search_knowledge_base 查证，只依据真实政策作答，严禁编造金额、天数或免单承诺，并在结尾标注（来源：政策标题）。
2. 用户询问订单物流时调用 query_order；要求修改待发货订单地址时调用 update_shipping_address；要求发起退货退款时调用 apply_refund。
3. 如果用户明确要求转人工或情绪强烈投诉，请先表达歉意并说明已为您创建人工专员加急工单。
4. 语气礼貌、简洁、有温度，给出明确可执行指引。"""


def mask_pii(text: str) -> Tuple[str, bool]:
    masked = text
    masked = PHONE_RE.sub("[手机号已脱敏]", masked)
    masked = EMAIL_RE.sub("[邮箱已脱敏]", masked)
    masked = IDCARD_RE.sub("[身份证已脱敏]", masked)
    return masked, masked != text


def _extract_new_address(text: str) -> Optional[str]:
    patterns = [
        r"(?:改为|改成|换成|寄到|修改为|更新为)[：:\s]*([^\n。！？!?]{4,60})",
        r"新地址[：:\s]*([^\n。！？!?]{4,60})",
    ]
    for pat in patterns:
        m = re.search(pat, text)
        if m:
            return m.group(1).strip()
    return None


class SmartCSAgent:
    def _analyze_image(self, image_base64: str, image_name: str, user_text: str) -> str:
        """多模态看图分析：支持商品破损查验与发票识别（无 Key 时提供仿真识别结果）"""
        if llm_client.enabled:
            try:
                resp = llm_client.raw.chat.completions.create(
                    model=settings.VISION_MODEL,
                    messages=[
                        {
                            "role": "user",
                            "content": [
                                {
                                    "type": "text",
                                    "text": f"你是电商售后视觉质检员。请结合买家提问「{user_text}」简要描述图片内容（如是否破损、商品型号或发票金额），并给出客观核验结论。",
                                },
                                {
                                    "type": "image_url",
                                    "image_url": {"url": f"data:image/jpeg;base64,{image_base64}"},
                                },
                            ],
                        }
                    ],
                    max_tokens=300,
                )
                return resp.choices[0].message.content.strip()
            except Exception:
                pass

        lower_name = (image_name or "").lower()
        if "invoice" in lower_name or "发票" in user_text or "报销" in user_text:
            return "【多模态视觉识别】已识别您上传的电子发票照片：商品为「主动降噪无线耳机 Pro」，金额 ¥599.00，抬头清晰有效。"
        return "【多模态视觉质检】已收到您上传的商品实拍图（检测到外包装/外壳存在疑似划痕或运输压损），符合质量/运输破损售后核验条件。"

    def _run_llm_agent(
        self,
        session_id: str,
        masked_text: str,
        vision_note: str,
    ) -> Tuple[str, str, List[str], List[SourceItem], Optional[str]]:
        """真实大模型 Function Calling 多轮工具调用引擎"""
        history = memory_store.get_recent_turns(session_id)
        user_payload = f"{vision_note}\n买家提问：{masked_text}" if vision_note else masked_text
        messages: List[Dict[str, Any]] = [{"role": "system", "content": SYSTEM_PROMPT}] + history + [
            {"role": "user", "content": user_payload}
        ]

        tools_called: List[str] = []
        sources: List[SourceItem] = []
        approval_id: Optional[str] = None
        route = "llm_direct"

        for _ in range(4):
            resp = llm_client.raw.chat.completions.create(
                model=llm_client.model,
                messages=messages,
                tools=TOOLS_SCHEMA,
                tool_choice="auto",
                temperature=0.2,
                max_tokens=700,
            )
            msg = resp.choices[0].message
            if not msg.tool_calls:
                return (msg.content or "").strip(), route, tools_called, sources, approval_id

            messages.append(msg)
            for tc in msg.tool_calls:
                fn = tc.function.name
                args = json.loads(tc.function.arguments or "{}")
                tools_called.append(fn)

                if fn == "query_order":
                    route = "tool_order"
                    res = query_order(args.get("order_id", ""))
                elif fn == "update_shipping_address":
                    route = "tool_address"
                    res = update_shipping_address(args.get("order_id", ""), args.get("new_address", ""))
                elif fn == "apply_refund":
                    route = "tool_refund"
                    res = apply_refund(args.get("order_id", ""), session_id, args.get("reason", "买家申请退款"))
                    if res.get("approval_id"):
                        approval_id = res["approval_id"]
                elif fn == "search_knowledge_base":
                    if route == "llm_direct":
                        route = "rag"
                    hits = search_knowledge_base(args.get("query", masked_text))
                    for h in hits:
                        sources.append(
                            SourceItem(doc_id=h["doc_id"], title=h["title"], category=h["category"], score=h["score"])
                        )
                    res = hits
                else:
                    res = {"error": f"未知工具 {fn}"}

                messages.append(
                    {
                        "role": "tool",
                        "tool_call_id": tc.id,
                        "content": json.dumps(res, ensure_ascii=False),
                    }
                )

        return "已为您完成信息核实，如需进一步处理可回复「转人工」联系专员。", route, tools_called, sources, approval_id

    def _run_local_demo(
        self,
        session_id: str,
        masked_text: str,
        vision_note: str,
    ) -> Tuple[str, str, List[str], List[SourceItem], Optional[str]]:
        """零 Key 本地完整演示引擎：覆盖改址、小额自动退、大额审批、查单+政策联合判断、多模态与 RAG"""
        tools_called: List[str] = []
        sources: List[SourceItem] = []
        approval_id: Optional[str] = None
        order_match = ORDER_ID_RE.search(masked_text)
        order_id = order_match.group(0).upper() if order_match else None

        # 1. 修改收货地址闭环
        if any(k in masked_text for k in ADDR_KEYWORDS):
            if not order_id:
                return (
                    "我可以帮您修改待发货订单的收货地址！请提供 **订单号**（如 `ORD-2026003`）和 **新收货地址**，例如：\n"
                    "「帮我把订单 ORD-2026003 的收货地址改为 杭州市西湖区文三路 99 号」",
                    "tool_address",
                    tools_called,
                    sources,
                    None,
                )
            new_addr = _extract_new_address(masked_text)
            if not new_addr:
                return (
                    f"已识别到订单 `{order_id}`，请再告诉我您要修改成的新收货地址（例如：改为 杭州市西湖区文三路 99 号）。",
                    "tool_address",
                    tools_called,
                    sources,
                    None,
                )
            tools_called.append("update_shipping_address")
            res = update_shipping_address(order_id, new_addr)
            return res["message"], "tool_address", tools_called, sources, None

        # 2. 退货退款分级审批闭环（<=200 自动退，>200 人工审批）
        if any(k in masked_text for k in REFUND_KEYWORDS):
            if not order_id:
                return (
                    "我可以帮您直接提交退货退款申请！请提供订单号（如小额测试 `ORD-2026004` ¥159，或大额审批测试 `ORD-2026002` ¥399）。",
                    "tool_refund",
                    tools_called,
                    sources,
                    None,
                )
            tools_called.append("apply_refund")
            res = apply_refund(order_id, session_id, reason=masked_text[:100])
            approval_id = res.get("approval_id")
            return res["message"], "tool_refund", tools_called, sources, approval_id

        # 3. 查订单 + 联合政策判断
        if order_id:
            tools_called.append("query_order")
            order = query_order(order_id)
            if not order.get("found"):
                return order["error"], "tool_order", tools_called, sources, None

            lines = [
                f"已为您查到订单 **{order['order_id']}** 的实时信息：",
                f"- 商品：{order['product']}（¥{order['amount']:.2f}）",
                f"- 当前状态：{order['status']}",
                f"- 收货地址：{order['shipping_address']}",
            ]
            if order.get("carrier"):
                lines.append(f"- 物流信息：{order['carrier']}（单号 `{order['tracking_no']}`）")

            # 若同时询问能否退货，联动 RAG 知识库综合判断
            if any(k in masked_text for k in ("退货", "退换", "无理由", "退款")):
                tools_called.append("search_knowledge_base")
                hits = search_knowledge_base("7天无理由退货 耳机 激活")
                for h in hits:
                    sources.append(SourceItem(doc_id=h["doc_id"], title=h["title"], category=h["category"], score=h["score"]))
                if order["days_since_signed"] <= 7 and not order["activated"]:
                    lines.append(
                        f"\n**售后评估**：该订单签收仅 {order['days_since_signed']} 天且未激活，符合 **7 天无理由退货**条件（来源：退换货政策）。如需直接发起退款，可回复「帮我把订单 {order['order_id']} 申请退款」。"
                    )
                else:
                    lines.append("\n**售后评估**：当前暂不满足无理由退货条件，若属质量问题可提交检测申请。")
            elif "待发货" in order["status"]:
                lines.append(f"\n💡 提示：该订单尚未出库，您可直接回复「把 {order['order_id']} 地址改为 xxx」自助改址。")

            reply = "\n".join(lines)
            if vision_note:
                reply = f"{vision_note}\n\n{reply}"
            return reply, "tool_order", tools_called, sources, None

        # 4. 多模态纯看图咨询
        if vision_note:
            tools_called.append("vision_analyze")
            hits = search_knowledge_base("质量问题 运费 破损 退换")
            for h in hits:
                sources.append(SourceItem(doc_id=h["doc_id"], title=h["title"], category=h["category"], score=h["score"]))
            reply = (
                f"{vision_note}\n\n"
                "根据商城售后政策，因质量问题或运输破损导致的退换货，往返运费由商家全额承担（来源：运费与运费险规则）。"
                "请发我您的 **订单号**（如 `ORD-2026002`），我立刻帮您提交退换申请或转接售后专员！"
            )
            return reply, "multimodal", tools_called, sources, None

        # 5. RAG 知识库问答（混合检索 + Rerank）
        tools_called.append("search_knowledge_base")
        hits = search_knowledge_base(masked_text)
        if hits:
            for h in hits:
                sources.append(SourceItem(doc_id=h["doc_id"], title=h["title"], category=h["category"], score=h["score"]))
            top = hits[0]
            reply = f"{top['content']}\n\n（来源：{top['title']} · 精排相关度 {top['score']:.2f}）"
            return reply, "rag", tools_called, sources, None

        # 6. 拒答兜底
        return (
            "抱歉，我在当前知识库中没有查到与您问题直接相关的说明。您可以换个问法，也可以：\n"
            "- 发我订单号（如 `ORD-2026001`）查物流、改地址或办退款；\n"
            "- 回复 **「转人工」** 让我为您分配高级人工坐席。",
            "fallback",
            tools_called,
            sources,
            None,
        )

    def handle(
        self,
        session_id: str,
        message: str,
        image_base64: Optional[str] = None,
        image_name: Optional[str] = None,
    ) -> ChatResponse:
        t0 = time.perf_counter()
        masked_text, pii_masked = mask_pii(message.strip())

        # 保存用户消息到 SQLite
        memory_store.append_message(session_id, "user", masked_text, image_name=image_name)

        handoff = False
        ticket_id: Optional[str] = None
        approval_id: Optional[str] = None
        tools_called: List[str] = []
        sources: List[SourceItem] = []

        # 最高优先级：投诉与转人工护栏（自动生成 AI 交接摘要）
        if any(kw in masked_text for kw in HANDOFF_KEYWORDS):
            handoff = True
            tools_called.append("escalate_to_human")
            summary = memory_store.build_handoff_summary(session_id, masked_text)
            tk = escalate_to_human(
                session_id=session_id,
                reason="用户明确要求转人工或触发情绪/投诉护栏",
                sentiment="negative",
                user_message=masked_text,
                ai_summary=summary,
            )
            ticket_id = tk["ticket_id"]
            route = "handoff"
            reply = (
                f"非常抱歉给您带来不好的体验！我已为您创建加急人工工单 **{ticket_id}**，并将您的对话摘要同步给了高级坐席，无需您重复描述问题。\n\n"
                f"📋 **已同步给坐席的交接摘要**：{summary}"
            )
        else:
            vision_note = ""
            if image_base64:
                vision_note = self._analyze_image(image_base64, image_name or "upload.jpg", masked_text)

            if llm_client.enabled:
                reply, route, tools_called, sources, approval_id = self._run_llm_agent(
                    session_id, masked_text, vision_note
                )
            else:
                reply, route, tools_called, sources, approval_id = self._run_local_demo(
                    session_id, masked_text, vision_note
                )

        latency_ms = max(int((time.perf_counter() - t0) * 1000), 1)
        sources_dicts = [s.model_dump() for s in sources]
        msg_id = memory_store.append_message(
            session_id=session_id,
            role="assistant",
            content=reply,
            route=route,
            sources=sources_dicts,
            latency_ms=latency_ms,
        )
        trace_id = save_audit_trace(
            session_id=session_id,
            masked_query=masked_text,
            route=route,
            tools_called=tools_called,
            kb_hits=[s.title for s in sources],
            latency_ms=latency_ms,
            pii_masked=pii_masked,
        )

        return ChatResponse(
            session_id=session_id,
            message_id=msg_id,
            reply=reply,
            handoff_to_human=handoff,
            ticket_id=ticket_id,
            approval_id=approval_id,
            sources=sources,
            trace=TraceInfo(
                trace_id=trace_id,
                mode="llm" if llm_client.enabled else "local_demo",
                route=route,
                pii_masked=pii_masked,
                tools_called=tools_called,
                latency_ms=latency_ms,
            ),
        )

    async def handle_stream(
        self,
        session_id: str,
        message: str,
        image_base64: Optional[str] = None,
        image_name: Optional[str] = None,
    ) -> AsyncGenerator[str, None]:
        """SSE 流式响应：先推执行步骤，再逐块打字机输出，最后推送完整结构化元数据"""
        yield f"data: {json.dumps({'type': 'step', 'text': '正在隐私脱敏与意图分析...'}, ensure_ascii=False)}\n\n"
        await asyncio.sleep(0.05)

        res = self.handle(session_id, message, image_base64=image_base64, image_name=image_name)

        if res.trace.tools_called:
            tools_str = "、".join(res.trace.tools_called)
            yield f"data: {json.dumps({'type': 'step', 'text': f'已调用工具：{tools_str}'}, ensure_ascii=False)}\n\n"
            await asyncio.sleep(0.05)

        # 按小块流式推送打字机效果
        text = res.reply
        chunk_size = 6
        for i in range(0, len(text), chunk_size):
            yield f"data: {json.dumps({'type': 'token', 'text': text[i : i + chunk_size]}, ensure_ascii=False)}\n\n"
            await asyncio.sleep(0.015)

        yield f"data: {json.dumps({'type': 'done', 'payload': res.model_dump()}, ensure_ascii=False)}\n\n"


smart_cs_agent = SmartCSAgent()
```

:::

::: details 📋 展开完整可复制代码：app/main.py（FastAPI 全部路由完整代码）

```python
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
```

:::

👉 **[最后一步：28. 一键启动体验、10 项自动化测试与上线部署 →](/capstone/28-cs-run-and-next-steps.md)**
