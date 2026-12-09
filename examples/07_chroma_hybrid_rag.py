"""第 08 篇实战案例：元数据预过滤 + 向量检索 + BM25 关键词检索 + RRF 融合排序"""
import math
import re
from collections import Counter

DOCUMENTS = [
    {
        "id": "doc_1",
        "category": "after_sales",
        "source": "退换货政策-耳机类",
        "content": "自营数码耳机 WH-1000XM5 签收 7 日内未激活支持无理由退货；若已激活仅支持质量问题检测退换。",
    },
    {
        "id": "doc_2",
        "category": "after_sales",
        "source": "运费险规则",
        "content": "非质量问题退货时，已购运费险可抵扣首重运费，未购买则由买家自行承担。",
    },
    {
        "id": "doc_3",
        "category": "product_spec",
        "source": "WH-1000XM5 参数规格",
        "content": "WH-1000XM5 支持 30 小时超长续航、多点蓝牙连接与 8 麦克风主动降噪。",
    },
    {
        "id": "doc_4",
        "category": "merchant",
        "source": "商家入驻招商政策",
        "content": "品牌旗舰店入驻需缴纳 5 万元保证金，审核周期 3~5 个工作日。",
    },
]


def tokenize(text: str) -> list[str]:
    en_tokens = re.findall(r"[a-z0-9\-]+", text.lower())
    zh_chars = re.findall(r"[\u4e00-\u9fff]", text)
    zh_bigrams = [zh_chars[i] + zh_chars[i + 1] for i in range(max(0, len(zh_chars) - 1))]
    return en_tokens + zh_chars + zh_bigrams


def vector_rank(query: str, docs: list[dict]) -> list[str]:
    q_vec = Counter(tokenize(query))
    scored = []
    for d in docs:
        d_vec = Counter(tokenize(d["source"] + " " + d["content"]))
        common = set(q_vec) & set(d_vec)
        dot = sum(q_vec[k] * d_vec[k] for k in common)
        denom = math.sqrt(sum(v * v for v in q_vec.values())) * math.sqrt(sum(v * v for v in d_vec.values()))
        scored.append((dot / denom if denom else 0.0, d["id"]))
    scored.sort(reverse=True)
    return [doc_id for _, doc_id in scored]


def bm25_rank(query: str, docs: list[dict], k1: float = 1.5, b: float = 0.75) -> list[str]:
    tokenized_docs = [tokenize(d["source"] + " " + d["content"]) for d in docs]
    avg_len = sum(len(t) for t in tokenized_docs) / max(1, len(tokenized_docs))
    n_docs = len(docs)
    q_terms = tokenize(query)

    scores = []
    for doc, tokens in zip(docs, tokenized_docs):
        tf = Counter(tokens)
        score = 0.0
        for term in q_terms:
            df = sum(1 for t in tokenized_docs if term in t)
            if df == 0:
                continue
            idf = math.log((n_docs - df + 0.5) / (df + 0.5) + 1.0)
            freq = tf[term]
            score += idf * (freq * (k1 + 1)) / (freq + k1 * (1 - b + b * len(tokens) / avg_len))
        scores.append((score, doc["id"]))
    scores.sort(reverse=True)
    return [doc_id for _, doc_id in scores]


def rrf_fusion(rank_lists: list[list[str]], k: int = 60) -> list[tuple[str, float]]:
    rrf_scores: dict[str, float] = {}
    for ranks in rank_lists:
        for position, doc_id in enumerate(ranks, start=1):
            rrf_scores[doc_id] = rrf_scores.get(doc_id, 0.0) + 1.0 / (k + position)
    return sorted(rrf_scores.items(), key=lambda x: x[1], reverse=True)


def hybrid_search(query: str, category_filter: str | None = None, top_k: int = 2) -> list[dict]:
    candidates = [
        d for d in DOCUMENTS if (category_filter is None or d["category"] == category_filter)
    ]
    v_ranks = vector_rank(query, candidates)
    b_ranks = bm25_rank(query, candidates)
    fused = rrf_fusion([v_ranks, b_ranks])
    doc_map = {d["id"]: d for d in candidates}
    return [{**doc_map[doc_id], "rrf_score": round(score, 5)} for doc_id, score in fused[:top_k]]


if __name__ == "__main__":
    hits = hybrid_search("WH-1000XM5 拆封激活后能退货吗？", category_filter="after_sales", top_k=2)
    for h in hits:
        print(f"[{h['source']}] RRF={h['rrf_score']} -> {h['content']}")
