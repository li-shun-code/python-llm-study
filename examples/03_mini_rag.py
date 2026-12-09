"""第 03 篇小案例：零外部向量库依赖的轻量 RAG 问答助手"""
import math
import re
from collections import Counter
from common import get_client

KNOWLEDGE_BASE = [
    {
        "source": "退换货政策-第1条",
        "content": "商品签收后 7 日内支持无理由退货，需保持商品完好、配件齐全、未激活使用。",
    },
    {
        "source": "运费规则-第2条",
        "content": "质量问题退货运费由商家全额承担；非质量问题退货若有运费险可抵扣首重，否则由买家承担。",
    },
    {
        "source": "发票规则-第5条",
        "content": "订单确认收货后可在“我的订单-申请开票”开具电子增值税普通发票，预计 24 小时内发送至邮箱。",
    },
    {
        "source": "保修政策-第3条",
        "content": "自营数码产品享受 1 年官方质保，非人为损坏可免费寄修或换新。",
    },
]


def text_to_vector(text: str) -> Counter:
    clean = re.sub(r"\s+", "", text.lower())
    grams = [clean[i : i + 2] for i in range(max(1, len(clean) - 1))]
    return Counter(grams)


def cosine_sim(v1: Counter, v2: Counter) -> float:
    common = set(v1.keys()) & set(v2.keys())
    dot = sum(v1[k] * v2[k] for k in common)
    norm1 = math.sqrt(sum(v * v for v in v1.values()))
    norm2 = math.sqrt(sum(v * v for v in v2.values()))
    return dot / (norm1 * norm2) if norm1 and norm2 else 0.0


def retrieve(query: str, top_k: int = 2) -> list[tuple[float, dict]]:
    q_vec = text_to_vector(query)
    scored = []
    for doc in KNOWLEDGE_BASE:
        score = cosine_sim(q_vec, text_to_vector(doc["content"] + doc["source"]))
        scored.append((score, doc))
    scored.sort(key=lambda x: x[0], reverse=True)
    return scored[:top_k]


def rag_answer(question: str) -> str:
    hits = retrieve(question, top_k=2)
    context = "\n".join(
        f"[{idx + 1}]（来源：{doc['source']}，相似度：{score:.2f}）{doc['content']}"
        for idx, (score, doc) in enumerate(hits)
    )
    print("=== 召回的参考资料 ===\n" + context + "\n")

    client, model = get_client()
    resp = client.chat.completions.create(
        model=model,
        temperature=0.1,
        messages=[
            {
                "role": "system",
                "content": (
                    "你是电商客服助手。请严格根据提供的【参考资料】回答问题，并在句末标注资料来源。"
                    "如果参考资料中没有相关信息，请明确告知用户暂未找到对应政策，严禁编造。"
                ),
            },
            {
                "role": "user",
                "content": f"【参考资料】\n{context}\n\n【用户问题】\n{question}",
            },
        ],
    )
    return resp.choices[0].message.content


if __name__ == "__main__":
    answer = rag_answer("我自己买错了想退货，快递费谁出？")
    print("=== RAG 生成回答 ===\n" + answer)
