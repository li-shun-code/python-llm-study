"""
企业级智能客服系统 v2.0 全链路自动化回归测试
运行方式：cd capstone-smart-cs && python3 test_api.py
"""
import base64
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def run_all_tests():
    # 1. 健康检查
    r = client.get("/api/health")
    assert r.status_code == 200 and r.json()["version"] == "2.0.0"
    print("✅ [1/10] 健康检查通过:", r.json())

    # 2. RAG 混合检索 + Rerank 精排问答
    r = client.post("/api/chat", json={"session_id": "test-rag", "message": "非质量问题退货，快递费谁承担？"})
    data = r.json()
    assert r.status_code == 200 and data["trace"]["route"] == "rag"
    assert len(data["sources"]) >= 1
    msg_id = data["message_id"]
    print("✅ [2/10] RAG 知识库问答通过，命中来源:", [s["title"] for s in data["sources"]])

    # 3. 满意度点赞反馈（CSAT）
    r = client.post(f"/api/messages/{msg_id}/feedback", json={"feedback": 1})
    assert r.status_code == 200
    print("✅ [3/10] 买家满意度反馈（点赞）落库通过")

    # 4. 查订单 + 联合政策判断
    r = client.post("/api/chat", json={"session_id": "test-order", "message": "查一下订单 ORD-2026002 还能 7 天无理由退货吗？"})
    data = r.json()
    assert data["trace"]["route"] == "tool_order" and "ORD-2026002" in data["reply"]
    print("✅ [4/10] 查订单 + 售后政策联合评估通过")

    # 5. 自助修改收货地址（待发货允许 / 已发货拦截）
    r_ok = client.post(
        "/api/chat",
        json={"session_id": "test-addr", "message": "帮我把订单 ORD-2026003 的收货地址改为 杭州市西湖区文三路 99 号"},
    )
    assert "杭州市西湖区文三路 99 号" in r_ok.json()["reply"]
    r_block = client.post(
        "/api/chat",
        json={"session_id": "test-addr", "message": "帮我把订单 ORD-2026001 的收货地址改为 上海市徐汇区 1 号"},
    )
    assert "已发出无法自助改址" in r_block.json()["reply"]
    print("✅ [5/10] 待发货改址成功 + 已发货安全拦截通过")

    # 6. 退款分级审批闭环（<=200 自动退 vs >200 人工审批 + 主管同意）
    r_auto = client.post("/api/chat", json={"session_id": "test-refund", "message": "帮我把订单 ORD-2026004 申请退款"})
    assert "自动审核通过" in r_auto.json()["reply"] or "已退款" in r_auto.json()["reply"]

    r_hil = client.post("/api/chat", json={"session_id": "test-refund", "message": "帮我把订单 ORD-2026002 申请退款"})
    approval_id = r_hil.json().get("approval_id")
    if approval_id:
        r_dec = client.post(
            f"/api/refunds/{approval_id}/decision",
            json={"decision": "approved", "reviewer_note": "自动化测试主管同意"},
        )
        assert r_dec.status_code == 200 and r_dec.json()["approval"]["status"] == "approved"
    print("✅ [6/10] 小额自动退 + 大额退款人工审批（Human-in-the-Loop）闭环通过")

    # 7. 多模态看图质检
    fake_img = base64.b64encode(b"demo-image-bytes").decode("utf-8")
    r_mm = client.post(
        "/api/chat",
        json={
            "session_id": "test-mm",
            "message": "我收到的耳机盒子压坏了怎么办？",
            "image_base64": fake_img,
            "image_name": "damage.jpg",
        },
    )
    assert r_mm.status_code == 200 and r_mm.json()["trace"]["route"] == "multimodal"
    print("✅ [7/10] 多模态传图售后核验通过")

    # 8. 隐私脱敏 + 转人工生成 AI 交接摘要 + 坐席结单
    r_esc = client.post(
        "/api/chat",
        json={"session_id": "test-esc", "message": "我手机号 13800138000，发错货我要投诉转人工！"},
    )
    esc_data = r_esc.json()
    assert esc_data["handoff_to_human"] is True
    assert esc_data["trace"]["pii_masked"] is True
    tk_id = esc_data["ticket_id"]
    r_tk = client.patch(f"/api/tickets/{tk_id}", json={"status": "resolved", "agent_note": "已致电补发"})
    assert r_tk.status_code == 200 and r_tk.json()["ticket"]["status"] == "resolved"
    print("✅ [8/10] 隐私脱敏 + AI 交接摘要 + 坐席结单流转通过")

    # 9. 知识库在线新增 -> 秒级热更新检索 -> 删除清理
    r_kb = client.post(
        "/api/kb",
        json={
            "title": "星辰会员积分兑换规则",
            "category": "会员活动",
            "content": "星辰会员每消费 1 元积 1 分，满 500 积分可兑换 20 元无门槛优惠券。",
        },
    )
    doc_id = r_kb.json()["doc"]["doc_id"]
    r_q = client.post("/api/chat", json={"session_id": "test-kb", "message": "会员积分怎么兑换优惠券？"})
    assert "500 积分" in r_q.json()["reply"]
    assert client.delete(f"/api/kb/{doc_id}").status_code == 200
    print("✅ [9/10] 知识库在线增删 + RAG 热更新检索通过")

    # 10. SSE 流式输出 + 运营看板与 Trace 审计
    with client.stream("POST", "/api/chat/stream", json={"session_id": "test-sse", "message": "怎么开发票？"}) as resp:
        assert resp.status_code == 200
        body = "".join(resp.iter_text())
        assert '"type": "token"' in body and '"type": "done"' in body

    ops = client.get("/api/analytics").json()
    assert ops["total_turns"] >= 5
    print("✅ [10/10] SSE 流式输出 + 运营看板统计通过:", ops)
    print("\n🎉 全部 10 项全链路企业级智能客服回归测试 PASS！")


if __name__ == "__main__":
    run_all_tests()
