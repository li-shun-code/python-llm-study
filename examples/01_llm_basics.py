"""第 01 篇小案例：流式输出 + Pydantic 结构化信息提取"""
import json
from pydantic import BaseModel, Field
from common import get_client


class TicketSummary(BaseModel):
    category: str = Field(description="问题分类：物流/退款/商品咨询/投诉")
    urgency: str = Field(description="紧急程度：高/中/低")
    summary: str = Field(description="一句话概括用户核心诉求")


def demo_streaming() -> None:
    client, model = get_client()
    print("=== 1. 流式输出演示 ===")
    stream = client.chat.completions.create(
        model=model,
        temperature=0.3,
        stream=True,
        messages=[
            {"role": "system", "content": "你是一位擅长用生活化大白话讲解 AI 的耐心导师。"},
            {"role": "user", "content": "用 3 句大白话向零基础新手解释什么是 Token 和流式输出。"},
        ],
    )
    for chunk in stream:
        delta = chunk.choices[0].delta.content
        if delta:
            print(delta, end="", flush=True)
    print("\n")


def demo_structured_json() -> None:
    client, model = get_client()
    print("=== 2. 结构化输出演示 ===")
    user_feedback = "我买的耳机都 5 天了物流还卡在广州，明天就要出差用，赶紧帮我催一下！"

    response = client.chat.completions.create(
        model=model,
        temperature=0.0,
        response_format={"type": "json_object"},
        messages=[
            {
                "role": "system",
                "content": (
                    "你是工单提取助手。请严格输出 JSON，包含字段："
                    "category(物流/退款/商品咨询/投诉), urgency(高/中/低), summary(一句话总结)。"
                ),
            },
            {"role": "user", "content": user_feedback},
        ],
    )
    raw_json = response.choices[0].message.content
    ticket = TicketSummary.model_validate(json.loads(raw_json))
    print("解析后的强类型对象：", ticket.model_dump())


if __name__ == "__main__":
    demo_streaming()
    demo_structured_json()
