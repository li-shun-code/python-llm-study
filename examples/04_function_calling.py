"""第 04 篇小案例：Function Calling 查询本地订单库"""
import json
from common import get_client

MOCK_ORDERS = {
    "ORD-2026001": {
        "order_id": "ORD-2026001",
        "product": "主动降噪无线耳机 Pro",
        "status": "已发货",
        "carrier": "顺丰速运",
        "tracking_no": "SF10293847",
        "amount": 599.0,
    },
    "ORD-2026002": {
        "order_id": "ORD-2026002",
        "product": "机械键盘 87 键",
        "status": "待发货",
        "carrier": None,
        "tracking_no": None,
        "amount": 329.0,
    },
}


def query_order(order_id: str) -> dict:
    order = MOCK_ORDERS.get(order_id.upper())
    if not order:
        return {"error": f"未找到订单 {order_id}，请核对订单号是否正确。"}
    return order


TOOL_REGISTRY = {"query_order": query_order}

TOOLS_SCHEMA = [
    {
        "type": "function",
        "function": {
            "name": "query_order",
            "description": "根据订单号查询商品名称、发货状态、快递公司及运单号。",
            "parameters": {
                "type": "object",
                "properties": {
                    "order_id": {
                        "type": "string",
                        "description": "订单号，例如 ORD-2026001",
                    }
                },
                "required": ["order_id"],
            },
        },
    }
]


def chat_with_tools(user_question: str) -> str:
    client, model = get_client()
    messages = [
        {"role": "system", "content": "你是电商客服助手，需要查订单时请调用 query_order 工具，严禁凭空编造物流信息。"},
        {"role": "user", "content": user_question},
    ]

    first_resp = client.chat.completions.create(
        model=model,
        temperature=0.0,
        messages=messages,
        tools=TOOLS_SCHEMA,
    )
    msg = first_resp.choices[0].message

    if not msg.tool_calls:
        return msg.content

    messages.append(msg)

    for tc in msg.tool_calls:
        fn_name = tc.function.name
        fn_args = json.loads(tc.function.arguments)
        print(f"[本地执行工具] {fn_name}({fn_args})")
        func = TOOL_REGISTRY.get(fn_name)
        result = func(**fn_args) if func else {"error": f"未知工具 {fn_name}"}
        messages.append(
            {
                "role": "tool",
                "tool_call_id": tc.id,
                "content": json.dumps(result, ensure_ascii=False),
            }
        )

    second_resp = client.chat.completions.create(
        model=model,
        temperature=0.2,
        messages=messages,
    )
    return second_resp.choices[0].message.content


if __name__ == "__main__":
    print(chat_with_tools("帮我查一下订单 ORD-2026001 发货了吗？快递单号是多少？"))
