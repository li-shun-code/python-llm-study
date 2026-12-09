"""在线热更新 RAG 知识库引擎：混合检索（BM25 关键词 + 语义双字组）+ RRF 融合 + Rerank 精排"""
import math
import re
from collections import Counter
from typing import Any, Dict, List, Optional
from app.database import get_conn


def _tokenize_cn_en(text: str) -> List[str]:
    """轻量中英文分词：保留英文型号/数字整词，并对中文生成单字与双字词组（Bigram）"""
    text = text.lower()
    en_tokens = re.findall(r"[a-z0-9\-]+", text)
    cn_chars = re.findall(r"[\u4e00-\u9fff]", text)
    cn_bigrams = [cn_chars[i] + cn_chars[i + 1] for i in range(len(cn_chars) - 1)]
    return en_tokens + cn_chars + cn_bigrams


class HotReloadRAG:
    def __init__(self) -> None:
        self.docs: List[Dict[str, Any]] = []
        self._doc_tokens: List[List[str]] = []
        self._df: Counter = Counter()
        self._avg_len: float = 1.0
        self.reload()

    def reload(self) -> int:
        """从 SQLite kb_docs 表重新加载全部文档并重建检索索引（毫秒级热更新）"""
        with get_conn() as conn:
            rows = conn.execute("SELECT * FROM kb_docs ORDER BY doc_id ASC").fetchall()
        self.docs = [dict(r) for r in rows]
        self._doc_tokens = [_tokenize_cn_en(f"{d['title']} {d['category']} {d['content']}") for d in self.docs]
        self._df = Counter()
        total_len = 0
        for tokens in self._doc_tokens:
            total_len += len(tokens)
            for t in set(tokens):
                self._df[t] += 1
        self._avg_len = max(total_len / max(len(self.docs), 1), 1.0)
        return len(self.docs)

    def _bm25_score(self, q_tokens: List[str], doc_idx: int) -> float:
        tokens = self._doc_tokens[doc_idx]
        if not tokens:
            return 0.0
        tf = Counter(tokens)
        n = max(len(self.docs), 1)
        k1, b = 1.5, 0.75
        score = 0.0
        for qt in set(q_tokens):
            if qt not in tf:
                continue
            df = self._df.get(qt, 0)
            idf = math.log((n - df + 0.5) / (df + 0.5) + 1.0)
            freq = tf[qt]
            denom = freq + k1 * (1 - b + b * (len(tokens) / self._avg_len))
            score += idf * (freq * (k1 + 1)) / max(denom, 1e-6)
        return score

    def _semantic_overlap(self, q_tokens: List[str], doc_idx: int) -> float:
        """基于加权词组重合的轻量语义相似度（零重型模型依赖，秒启动）"""
        q_set = set(q_tokens)
        d_set = set(self._doc_tokens[doc_idx])
        if not q_set or not d_set:
            return 0.0
        common = q_set & d_set
        # 双字词组与英文型号权重更高
        weight_common = sum(2.0 if len(t) >= 2 else 0.6 for t in common)
        weight_q = sum(2.0 if len(t) >= 2 else 0.6 for t in q_set)
        return weight_common / max(weight_q, 1e-6)

    def _rerank_score(self, query: str, doc: Dict[str, Any], rrf_base: float) -> float:
        """二阶段精排打分：综合 RRF 粗排分 + 标题命中加权 + 核心业务意图标配"""
        score = rrf_base * 18.0
        title_text = doc["title"]
        full_text = f"{doc['title']} {doc['content']}"

        # 标题核心词命中额外加分
        q_bigrams = [t for t in _tokenize_cn_en(query) if len(t) >= 2]
        title_hits = sum(1 for bg in set(q_bigrams) if bg in title_text.lower())
        score += min(title_hits * 0.14, 0.35)

        # 典型业务同义意图精排校正
        intent_boosts = [
            (["运费", "快递费", "邮费"], ["运费", "运费险"]),
            (["退货", "无理由", "拆封", "激活"], ["退换货", "7 日", "无理由"]),
            (["发票", "开票", "税号", "报销"], ["发票", "开票"]),
            (["保修", "质保", "坏了", "维修", "寄修"], ["质保", "维修", "联保"]),
            (["发货", "几天到", "快递", "时效", "多久"], ["发货", "顺丰", "送达"]),
        ]
        for q_kws, d_kws in intent_boosts:
            if any(k in query for k in q_kws) and any(k in full_text for k in d_kws):
                score += 0.28

        return round(min(score, 0.99), 3)

    def search(self, query: str, top_k: int = 2, category: Optional[str] = None, min_score: float = 0.25) -> List[Dict[str, Any]]:
        if not self.docs:
            self.reload()
        q_tokens = _tokenize_cn_en(query)
        if not q_tokens:
            return []

        candidate_indices = [
            i for i, d in enumerate(self.docs) if not category or d["category"] == category
        ]
        if not candidate_indices:
            return []

        # 路线 1：BM25 关键词排序
        bm25_ranked = sorted(candidate_indices, key=lambda i: self._bm25_score(q_tokens, i), reverse=True)
        # 路线 2：语义词组排序
        sem_ranked = sorted(candidate_indices, key=lambda i: self._semantic_overlap(q_tokens, i), reverse=True)

        # RRF 倒数排名融合
        rrf_scores: Dict[int, float] = {}
        k_const = 60
        for rank, idx in enumerate(bm25_ranked, start=1):
            if self._bm25_score(q_tokens, idx) > 0:
                rrf_scores[idx] = rrf_scores.get(idx, 0.0) + 1.0 / (k_const + rank)
        for rank, idx in enumerate(sem_ranked, start=1):
            if self._semantic_overlap(q_tokens, idx) > 0.05:
                rrf_scores[idx] = rrf_scores.get(idx, 0.0) + 1.0 / (k_const + rank)

        if not rrf_scores:
            return []

        # 二阶段 Rerank 精排
        reranked = []
        for idx, rrf_val in rrf_scores.items():
            doc = self.docs[idx]
            final_score = self._rerank_score(query, doc, rrf_val)
            if final_score >= min_score:
                reranked.append(
                    {
                        "doc_id": doc["doc_id"],
                        "title": doc["title"],
                        "category": doc["category"],
                        "content": doc["content"],
                        "score": final_score,
                    }
                )
        reranked.sort(key=lambda x: x["score"], reverse=True)
        return reranked[:top_k]


rag_engine = HotReloadRAG()
