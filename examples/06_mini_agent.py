"""第 06 篇小案例：带最大步数熔断的多工具 ReAct Agent"""
import json
from common import get_client

ORDERS = {
    "ORD-2026002": {
        "product": "入耳式降噪耳机",
        "category": "数码配件",
        "days_since_signed": 5,
        "activated": False,
    }
}

POLICIES = {
    "数码配件": "数码配件签收 7 日内且未激活、包装完好，支持 7 天无理由退货；已激活则仅支持质量问题退换。",
    "生鲜食品": "生鲜食品不支持 7 天无理由退货，如出现变质可拍照申请全额退款。",
}


def query_order(order_id: str) -> dict:
    return ORDERS.get(order_id.upper(), {"error": "订单不存在"})


def search_policy(category: str) -> dict:
    for k, v in POLICIES.items():
        if k in category:
            return {"category": k, "policy": v}
    return {"policy": "通用商品签收 7 日内包装完好支持无理由退货。"}


TOOL_MAP = {"query_order": query_order, "search_policy": search_policy}

TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "query_order",
            "description": "根据订单号查询商品类目、签收天数与是否已激活。",
            "parameters": {
                "type": "object",
                "properties": {"order_id": {"type": "string"}},
                "required": ["order_id"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "search_policy",
            "description": "根据商品类目查询对应的退换货政策细则。",
            "parameters": {
                "type": "object",
                "properties": {"category": {"type": "string"}},
                "required": ["category"],
            },
        },
    },
]


def run_agent(question: str, max_steps: int = 5) -> str:
    client, model = get_client()
    messages = [
        {
            "role": "system",
            "content": "你是售后审核 Agent。回答退货资格问题时，必须先查订单详情，再查对应类目的退货政策，综合判断后回复。",
        },
        {"role": "user", "content": question},
    ]

    for step in range(1, max_steps + 1):
        resp = client.chat.completions.create(
            model=model, temperature=0.0, messages=messages, tools=TOOLS
        )
        msg = resp.choices[0].message

        if not msg.tool_calls:
            print(f"[Step {step}] Agent 得出最终结论")
            return msg.content

        messages.append(msg)
        for tc in msg.tool_calls:
            args = json.loads(tc.function.arguments)
            print(f"[Step {step}] 调用工具: {tc.function.name}({args})")
            obs = TOOL_MAP[tc.function.name](**args)
            print(f"[Step {step}] 观察结果: {obs}")
            messages.append(
                {
                    "role": "tool",
                    "tool_call_id": tc.id,
                    "content": json.dumps(obs, ensure_ascii=False),
                }
            )

    return "抱歉，问题较复杂，已为您转接人工客服继续处理。"


if __name__ == "__main__":
    print("\n最终回复：\n" + run_agent("订单 ORD-2026002 可以申请 7 天无理由退货吗？"))
