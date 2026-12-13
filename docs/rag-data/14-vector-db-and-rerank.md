---
title: 14. 向量数据库、混合检索与 Rerank 重排序实战
order: 14
---

# 14. 向量数据库、混合检索与 Rerank 重排序实战

把文档切片并向量化只是 RAG 的起点。真正决定问答准确率的是**检索链路（Retrieval Pipeline）**：数据量上百万后如何毫秒级召回、如何防止多租户越权串文档、纯语义检索漏掉型号与错误码怎么办、以及如何用极低成本把 Top 20 候选精排成最精准的 Top 3。

本章围绕生产级 RAG 检索架构展开，配套可运行脚本 `examples/07_chroma_hybrid_rag.py` 与 `examples/10_pdf_doc_and_rerank.py`。

## 1. 向量数据库底层核心原理：大白话讲透 HNSW

如果知识库只有 1,000 条切片，用 NumPy 逐条计算余弦相似度（暴力精确检索，Flat / Brute-Force）不到 2 毫秒。但如果规模涨到 **1,000 万条 1536 维 float32 向量**：
- 仅原始向量就占约 **61 GB 内存**；
- 每次查询都要做 1,000 万次 1536 维点积（153 亿次浮点运算），单次耗时直接飙升到数秒，高并发下 CPU 会瞬间打满。

因此，向量数据库普遍采用 **ANN（Approximate Nearest Neighbor，近似最近邻）** 索引，其中工业界最主流的是 **HNSW（Hierarchical Navigable Small World，分层可导航小世界图）**。

可以把 HNSW 想象成**“高铁 -> 地铁 -> 步行”**的三层出行网络：
- **顶层（高铁网）**：节点极少、边跨度极大，从入口点出发几跳就能锁定目标所在“城市”（粗定位）；
- **中层（地铁网）**：节点加密、边跨度适中，迅速缩小到目标“商圈”；
- **底层（步行街道）**：包含全部向量节点，在局部邻居中精查最近邻，把 1,000 万次比对压缩到几百次距离计算，延迟稳定在 **5～20 ms**。

HNSW 本质上是用**极小的召回率损失换取数量级的速度提升**，核心调优参数决定了 Recall（召回率）与延迟/内存的权衡：
- `M`（建图每层最大连边数，常用 16～32）：越大召回越高，但内存占用与建图耗时同步上升；
- `ef_construction`（建图搜索宽度，常用 100～200）：决定索引图质量，越大建库越慢但查询更准；
- `ef_search`（查询搜索宽度，常用 64～256）：可按单次请求动态调大，立竿见影提升 Recall@10，代价是查询延迟略增。

## 2. 2025–2026 主流向量库工程选型矩阵

没有“全场景最强”的向量库，选型核心取决于**向量规模、现有基础设施与过滤查询模式**：

| 数据库 | 底层与定位 | 适用规模 | 核心优势 | 主要短板与选型建议 |
| :--- | :--- | :--- | :--- | :--- |
| **Chroma** | 轻量开源（Rust 重写核心），极速上手 | 万级～数百万 | 零配置本地持久化、Python API 极简，MVP 与教学首选 | 超千万级吞吐与分布式运维偏弱；适合原型验证与中小知识库 |
| **PostgreSQL (`pgvector`)** | PG 扩展（配合 `pgvectorscale` / HNSW） | 万级～五千万 | **杀手锏：与业务表强一致事务 + SQL `JOIN`/`WHERE` 联合过滤**，少维护一套库 | 亿级高 QPS 需精细调优与硬件投入；已有 PG 团队优先选它 |
| **Qdrant** | Rust 原生编写，高性能自托管 | 百万级～五千万 | 内存效率极高、支持 Payload 强过滤、原生 Sparse（BM25/SPLADE）混合检索 | 超大规模分布式集群不如 Milvus 成熟；中小到中大型独立部署首选 |
| **Milvus** | 存算分离分布式架构（托管版 Zilliz） | 千万级～百亿级 | 多索引类型、GPU 加速、高吞吐低存储成本，原生多路混合检索 | 组件较多（etcd/MinIO 等），单机运维偏重；亿级大数据团队首选 |

## 3. Chroma 生产级用法实战

教学示例常使用内存版 `EphemeralClient()`，进程重启数据就丢。落地项目至少要做到：**磁盘持久化、显式指定 Embedding 函数、Metadata 权限预过滤、按 `doc_id` 幂等更新与清理旧切片**。

```python
import chromadb
from chromadb.api.types import Documents, EmbeddingFunction, Embeddings


class CustomEmbeddingFunction(EmbeddingFunction[Documents]):
    """自定义 Embedding 适配层：可无缝替换为 OpenAI / BGE-M3 / SiliconFlow 接口。"""

    def __call__(self, input: Documents) -> Embeddings:
        # 生产环境替换为真实批量向量接口；此处用固定维度示意
        return [[float((len(text) + i) % 7) / 7.0 for i in range(8)] for text in input]


client = chromadb.PersistentClient(path="./chroma_prod_db")
collection = client.get_or_create_collection(
    name="enterprise_kb",
    embedding_function=CustomEmbeddingFunction(),
    metadata={"hnsw:space": "cosine"},  # 显式指定余弦距离
)


def upsert_document(doc_id: str, tenant_id: str, dept: str, chunks: list[str]) -> None:
    """更新文档前先按 doc_id 清理全部旧切片，彻底杜绝新旧规则并存打架。"""
    collection.delete(where={"doc_id": doc_id})
    ids = [f"{doc_id}#chunk_{i}" for i in range(len(chunks))]
    metadatas = [
        {"doc_id": doc_id, "tenant_id": tenant_id, "dept": dept, "chunk_index": i}
        for i in range(len(chunks))
    ]
    collection.add(ids=ids, documents=chunks, metadatas=metadatas)


upsert_document(
    doc_id="policy_2026_v2",
    tenant_id="tenant_a",
    dept="finance",
    chunks=["差旅住宿一线城市上限 600 元/晚。", "发票需在出差结束后 15 日内提交。"],
)

# Metadata 预过滤：用 $and 与 $in 强制隔离租户与部门权限，防止跨租户越权召回
result = collection.query(
    query_texts=["一线城市出差住酒店报销标准"],
    n_results=3,
    where={
        "$and": [
            {"tenant_id": {"$eq": "tenant_a"}},
            {"dept": {"$in": ["finance", "public"]}},
        ]
    },
)
print("隔离召回结果:", result["documents"][0])
```

## 4. 混合检索（Hybrid Search）与 RRF 算法手写实现

### 4.1 为什么纯向量检索必须搭配 BM25

Embedding 模型擅长理解语义近义词（如“报销额度”匹配“差旅上限”），但对**专有编号、型号、报错码、人名**极度迟钝：
- 用户搜 `WH-1000XM5 固件升级失败` 或 `网关报错 E403`，稠密向量可能把 `WH-1000XM4` 或 `E502` 排到第一，因为它们在语义空间几乎重合。
- **BM25（稀疏关键词检索）** 基于词频（TF）与逆文档频率（IDF），对精确字面命中极其敏感。中文场景下务必先用 **`jieba.cut_for_search()`** 分词，否则整句当成一个词会导致命中率为零。

### 4.2 RRF（Reciprocal Rank Fusion，倒数排名融合）原理与实现

向量检索返回的是余弦相似度（区间 0～1），BM25 返回的是无上界正实数（如 8.5、23.1），两路分数**量纲完全不同，绝不能直接相加**。

**RRF 算法** 巧妙地抛弃了原始分数，只依赖每条文档在各路召回中的**排名位次**进行融合：

`score(d) = sum(1 / (k + rank_i(d)))`

其中 `rank_i(d)` 是文档 `d` 在第 `i` 路检索中的排名（从 1 开始），平滑常数 `k` 工业界默认取 **60**（防止单路排第 1 的文档权重过度垄断）。在多路中同时靠前的文档会自动跃居榜首。

```python
from collections import defaultdict


def reciprocal_rank_fusion(
    ranked_lists: list[list[str]],
    k: int = 60,
    weights: list[float] | None = None,
) -> list[tuple[str, float]]:
    """对多路检索返回的 doc_id 列表执行 RRF 融合，无需分数归一化。"""
    if weights is None:
        weights = [1.0] * len(ranked_lists)

    fused_scores: dict[str, float] = defaultdict(float)
    for weight, doc_ids in zip(weights, ranked_lists, strict=True):
        for rank, doc_id in enumerate(doc_ids, start=1):
            fused_scores[doc_id] += weight / (k + rank)

    return sorted(fused_scores.items(), key=lambda item: item[1], reverse=True)


dense_top = ["doc_xm4", "doc_xm5", "doc_qc45", "doc_e403"]
bm25_top = ["doc_xm5", "doc_e403", "doc_xm4"]

merged = reciprocal_rank_fusion([dense_top, bm25_top], k=60)
for doc_id, score in merged:
    print(f"{doc_id}: {score:.6f}")  # doc_xm5 双路靠前，稳居第一
```

完整结合 Chroma 向量检索 + `rank_bm25` + `jieba` 分词 + RRF 融合的端到端实战代码，可直接运行并对照学习：`examples/07_chroma_hybrid_rag.py`。

## 5. 二阶段精排：Bi-Encoder vs Cross-Encoder Rerank

RRF 融合后的候选集虽然兼顾了语义与关键词，但仍属于“粗排”。2025–2026 年生产级 RAG 投入产出比（ROI）最高的黄金范式是**“二阶段检索：粗排（Top 20～50）+ 精排（Top 3～5）”**：

```mermaid
flowchart LR
    Q["用户查询 Query"] --> Dense["向量检索 (Bi-Encoder Top 20)"]
    Q --> Sparse["BM25 关键词检索 (Top 20)"]
    Dense --> RRF["RRF 融合去重 (Top 20)"]
    Sparse --> RRF
    RRF --> Rerank["Cross-Encoder Rerank (精排打分)"]
    Rerank --> TopK["输出高相关 Top 3~5 送入 LLM"]
```

为什么不能一步到位？核心在于两类编码器的结构差异：
- **Bi-Encoder（双塔，用于 Embedding 粗排）**：Query 和文档各自独立编码为固定向量，文档向量可提前离线入库，百万级毫秒召回；缺点是编码时二者“互不见面”，会丢失细粒度词级交互。
- **Cross-Encoder（交叉编码器，用于 Rerank 精排）**：把 `[Query, Document]` 拼成一对同时输入 Transformer，让每个 Token 做全量 Self-Attention 深度交互后输出精确相关性分数。精度极高，但无法离线缓存，因此**只用来对粗排出的 20～50 条候选打分**（耗时通常 50～150 ms）。

2025–2026 主流 Rerank 选型：
- **开源私有化首选**：`BAAI/bge-reranker-v2-m3`（568M 参数，支持百余种语言，中文表现优异，单张消费级 GPU 或 CPU 均可部署）。
- **云端托管 API 首选**：`Cohere Rerank 3.5`（多语言、支持 JSON/表格等半结构化文本）或国内 SiliconFlow / DashScope 托管的 BGE-Reranker 接口。

```python
import httpx


def rerank_via_api(
    query: str,
    documents: list[str],
    api_key: str,
    base_url: str = "https://api.siliconflow.cn/v1/rerank",
    model: str = "BAAI/bge-reranker-v2-m3",
    top_n: int = 3,
) -> list[dict[str, object]]:
    """调用兼容 Cohere/SiliconFlow 规范的 Rerank API 对候选切片精排。"""
    resp = httpx.post(
        base_url,
        headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
        json={"model": model, "query": query, "documents": documents, "top_n": top_n},
        timeout=httpx.Timeout(connect=5.0, read=20.0, write=5.0, pool=5.0),
    )
    resp.raise_for_status()
    results = resp.json()["results"]
    return [
        {"index": item["index"], "score": item["relevance_score"], "text": documents[item["index"]]}
        for item in results
    ]
```

> 若在本地 GPU 直接加载开源模型，可使用 `sentence_transformers.CrossEncoder("BAAI/bge-reranker-v2-m3")` 或 `FlagEmbedding.FlagReranker`。完整 PDF 解析 + 混合检索 + Rerank 重排实战请运行脚本：`examples/10_pdf_doc_and_rerank.py`。

## 6. 高频生产坑 FAQ 与分层课后练习

### 高频生产坑 FAQ

1. **为什么换了 Embedding 模型后检索全乱了？**
   不同 Embedding 模型的向量空间完全不兼容（哪怕维度相同）。切换模型必须**新建 Collection 并全量重算向量**，切忌混写。
2. **Metadata 过滤后返回条数少于 `n_results` 甚至为空？**
   如果使用的是后过滤（Post-filtering）且过滤条件过于苛刻，粗排 Top K 可能全部被筛掉。应确认向量库开启预过滤（Pre-filtering）或 PG 的 `pgvector` 迭代索引扫描（Iterative Scan），并适当调大粗排召回量。
3. **Rerank 分数很低，还要硬塞给 LLM 吗？**
   不要！生产环境应设置**相关性阈值（Threshold）**，例如 BGE-Reranker 归一化分数全部低于 `0.35` 时直接拒答或触发联网兜底，避免把无关片段喂给大模型诱发幻觉。

### 基础练习：给 Chroma 增加租户过滤与幂等更新

在现有知识库中，同一份制度文档 `doc_hr_01` 由旧版（“年假 5 天”）更新为新版（“年假 10 天”），且仅允许 `dept` 为 `hr` 或 `admin` 的用户查询。请补全 `update_and_query()` 函数，保证查询不会召回旧版“5 天”切片，且非授权部门无法查到。

::: details 参考答案
```python
import chromadb


def update_and_query() -> None:
    client = chromadb.EphemeralClient()
    col = client.get_or_create_collection("hr_kb")

    # 1. 写入旧版文档
    col.add(
        ids=["doc_hr_01#0"],
        documents=["员工入职满一年享有年假 5 天。"],
        metadatas=[{"doc_id": "doc_hr_01", "dept": "hr", "version": 1}],
    )

    # 2. 幂等更新：先按 doc_id 彻底删除旧切片，再写入新版
    col.delete(where={"doc_id": "doc_hr_01"})
    col.add(
        ids=["doc_hr_01#0", "doc_hr_01#1"],
        documents=["2026 新规：员工入职满一年享有年假 10 天。", "年假需提前 3 个工作日申请。"],
        metadatas=[
            {"doc_id": "doc_hr_01", "dept": "hr", "version": 2},
            {"doc_id": "doc_hr_01", "dept": "hr", "version": 2},
        ],
    )

    # 3. 授权部门查询（应命中新版 10 天）
    ok_res = col.query(
        query_texts=["年假有几天"],
        n_results=2,
        where={"dept": {"$in": ["hr", "admin"]}},
    )
    print("授权查询:", ok_res["documents"][0])

    # 4. 非授权部门查询（应返回空列表）
    denied_res = col.query(
        query_texts=["年假有几天"],
        n_results=2,
        where={"dept": {"$in": ["sales"]}},
    )
    print("越权拦截:", denied_res["documents"][0])
```
:::

### 进阶练习：实现带最低阈值兜底的“混合检索 + Rerank”流水线

编写一个 `retrieve_and_rerank()` 函数：接收向量召回列表 `dense_ids`、BM25 召回列表 `bm25_ids`、文档字典 `doc_store` 以及一个可注入的打分函数 `rerank_fn(query, docs) -> list[float]`。要求：
1. 先用 RRF（`k=60`）融合两路召回并截取前 `candidate_k=10` 条；
2. 调用 `rerank_fn` 对候选打分并降序排序；
3. 过滤掉分数低于 `min_score=0.4` 的低相关片段，最终最多返回 `top_n=3` 条。

::: details 参考答案
```python
from collections import defaultdict
from collections.abc import Callable


def retrieve_and_rerank(
    query: str,
    dense_ids: list[str],
    bm25_ids: list[str],
    doc_store: dict[str, str],
    rerank_fn: Callable[[str, list[str]], list[float]],
    candidate_k: int = 10,
    top_n: int = 3,
    min_score: float = 0.4,
) -> list[dict[str, object]]:
    # 1. RRF 粗排融合
    rrf_scores: dict[str, float] = defaultdict(float)
    for ranked in (dense_ids, bm25_ids):
        for rank, doc_id in enumerate(ranked, start=1):
            rrf_scores[doc_id] += 1.0 / (60 + rank)

    candidates = [
        doc_id for doc_id, _ in sorted(rrf_scores.items(), key=lambda x: x[1], reverse=True)
    ][:candidate_k]
    if not candidates:
        return []

    # 2. Cross-Encoder 精排打分
    docs = [doc_store[doc_id] for doc_id in candidates]
    scores = rerank_fn(query, docs)

    # 3. 阈值截断与降序输出
    ranked_items = [
        {"doc_id": doc_id, "score": score, "text": text}
        for doc_id, text, score in zip(candidates, docs, scores, strict=True)
        if score >= min_score
    ]
    ranked_items.sort(key=lambda x: float(x["score"]), reverse=True)
    return ranked_items[:top_n]
```
:::
