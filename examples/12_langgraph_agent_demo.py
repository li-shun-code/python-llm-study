"""
案例 12：LangGraph 状态图与人工审批（Human-in-the-Loop）实战演示
运行方式：python examples/12_langgraph_agent_demo.py
说明：
- 如果已安装 langgraph（pip install langgraph），你可以直接把下方节点接入 StateGraph；
- 为了让零基础读者不装重型依赖也能秒跑看懂，本脚本自带一个极简透明的 StateGraph 引擎，
  核心概念（State 共享状态、节点、条件路由、人工审批断点）与 LangGraph 100% 一致！
"""
from typing import Optional, TypedDict


class RefundState(TypedDict):
    order_id: str
    amount: float
    need_human: bool
    approved: Optional[bool]
    reply: str


def parse_request_node(state: RefundState) -> RefundState:
    print(f"[节点 1 · 解析请求] 收到订单 {state['order_id']} 退款申请，金额 ¥{state['amount']}")
    state["need_human"] = state["amount"] > 200
    return state


def route_by_amount(state: RefundState) -> str:
    """条件边：金额超过 200 元必须人工审批，否则自动极速退款"""
    return "human_approval" if state["need_human"] else "auto_refund"


def auto_refund_node(state: RefundState) -> RefundState:
    print("[节点 2A · 自动极速退款] 金额 ≤ 200 元，直接调用退款接口！")
    state["approved"] = True
    state["reply"] = f"您的订单 {state['order_id']}（¥{state['amount']}）已自动退款，预计 10 分钟内到账。"
    return state


def human_approval_node(state: RefundState) -> RefundState:
    """模拟 LangGraph 的 interrupt() 人工断点：暂停等待主管审批"""
    print(f"[节点 2B · 人工审批断点] ⏸ 金额 ¥{state['amount']} > 200 元，流程暂停等待客服主管确认...")
    # 这里用模拟审批结果（实际项目中会在审批后台点按钮后恢复运行）
    supervisor_decision = True
    print(f"[人工恢复] 主管点击了：{'同意退款 ✅' if supervisor_decision else '驳回申请 ❌'}")
    state["approved"] = supervisor_decision
    if supervisor_decision:
        state["reply"] = f"您的订单 {state['order_id']}（¥{state['amount']}）大额退款已审批通过，1-3 个工作日原路退回。"
    else:
        state["reply"] = f"抱歉，订单 {state['order_id']} 暂未通过大额直退审核，专员将致电联系您。"
    return state


def run_refund_graph(order_id: str, amount: float) -> RefundState:
    state: RefundState = {
        "order_id": order_id,
        "amount": amount,
        "need_human": False,
        "approved": None,
        "reply": "",
    }
    state = parse_request_node(state)
    next_node = route_by_amount(state)
    if next_node == "human_approval":
        state = human_approval_node(state)
    else:
        state = auto_refund_node(state)
    return state


if __name__ == "__main__":
    print("=== 演示 1：小额退款（走自动极速通道）===")
    res1 = run_refund_graph("ORD-2026003", 89.0)
    print("最终回复：", res1["reply"])

    print("\n=== 演示 2：大额退款（触发人工审批断点）===")
    res2 = run_refund_graph("ORD-2026001", 1299.0)
    print("最终回复：", res2["reply"])
