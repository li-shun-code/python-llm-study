"""
案例 10：真实文档表格提取 + RAG 两阶段检索（初筛 Recall + 精排 Rerank）
运行方式：python examples/10_pdf_doc_and_rerank.py
"""
from dataclasses import dataclass


@dataclass
class DocChunk:
    doc_id: str
    title: str
    content: str
    recall_score: float = 0.0
    rerank_score: float = 0.0


def extract_pdf_text_safely(pdf_path: str) -> str:
    """
    真实项目中提取 PDF 文本的标准写法（优先用 pymupdf / fitz，未安装时给出友好提示）。
    """
    try:
        import fitz  # pip install pymupdf

        pages = []
        with fitz.open(pdf_path) as doc:
            for idx, page in enumerate(doc, start=1):
                pages.append(f"--- 第 {idx} 页 ---\n{page.get_text('text').strip()}")
        return "\n\n".join(pages)
    except ImportError:
        return "（提示：安装 `pip install pymupdf` 后即可直接解析本地 PDF 文件）"


def simple_recall(query: str, chunks: list[DocChunk], top_k: int = 4) -> list[DocChunk]:
    """
    第一阶段【粗排 / 召回】：速度快，先从几万条资料里捞出 Top-K 候选片段。
    这里用字面重合度模拟粗排得分。
    """
    q_chars = set(query)
    scored = []
    for c in chunks:
        overlap = len(q_chars & set(c.content))
        c.recall_score = round(overlap / max(len(q_chars), 1), 3)
        scored.append(c)
    return sorted(scored, key=lambda x: x.recall_score, reverse=True)[:top_k]


def simple_rerank(query: str, candidates: list[DocChunk], top_n: int = 2) -> list[DocChunk]:
    """
    第二阶段【精排 / Rerank】：只对粗排捞出的几条候选做逐句深度语义打分。
    真实上线可替换为 BGE-Reranker（本地开源）或 Cohere / 阿里云百炼 Rerank API。
    """
    must_pairs = [
        ("已拆封", "不支持"),
        ("激活", "质量问题"),
        ("退货", "运费"),
    ]
    for c in candidates:
        score = c.recall_score * 0.4
        # 模拟 Cross-Encoder 同时看“问题 + 候选文档”的细粒度匹配能力
        for kw1, kw2 in must_pairs:
            if kw1 in query and (kw1 in c.content or kw2 in c.content):
                score += 0.35
        if "耳机" in query and "耳机" in c.content:
            score += 0.25
        c.rerank_score = round(min(score, 0.99), 3)
    return sorted(candidates, key=lambda x: x.rerank_score, reverse=True)[:top_n]


if __name__ == "__main__":
    # 模拟从 PDF / Word / 表格里解析出来的 4 段切片
    knowledge_chunks = [
        DocChunk("C1", "通用售后总则", "全站商品签收后 7 天内可申请退货，具体以各品类细则为准。"),
        DocChunk("C2", "数码耳机细则", "自营数码耳机未拆封未激活支持 7 天无理由退货；若已拆封或已激活，仅支持质量问题检测退换。"),
        DocChunk("C3", "服装退换规则", "服装类商品试穿不影响二次销售支持 7 天退货，吊牌不可拆除。"),
        DocChunk("C4", "会员积分说明", "购买耳机等数码产品满 1000 元可获得 200 会员积分。"),
    ]

    user_q = "我买的耳机已经拆封激活了，还能无理由退货吗？"
    print(f"用户问题：{user_q}\n")

    recalled = simple_recall(user_q, knowledge_chunks, top_k=4)
    print("【第一阶段：粗排召回（快，但排序不够精细）】")
    for c in recalled:
        print(f"  - {c.title} (粗排分={c.recall_score}): {c.content}")

    reranked = simple_rerank(user_q, recalled, top_n=2)
    print("\n【第二阶段：Rerank 精排（把真正能回答问题的条款顶到第 1 名）】")
    for i, c in enumerate(reranked, start=1):
        print(f"  第 {i} 名 [{c.title}] (精排分={c.rerank_score}) -> {c.content}")
