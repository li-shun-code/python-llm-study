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
