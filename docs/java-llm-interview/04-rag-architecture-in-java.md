---
title: 第 04 讲：企业级 RAG 架构设计与 Java 落地高频追问
order: 4
---

# 第 04 讲：企业级 RAG 架构设计与 Java 落地高频追问

> **面试定位**：RAG（检索增强生成）是 Java 大模型岗位**出现频率最高**的项目深挖题。Demo 级 RAG 只要 30 行代码，但企业级 RAG 真正决定成败的不是调大模型，而是**文档清洗、混合检索与精排、细粒度权限隔离，以及可量化的评测闭环**。

---

## 一、端到端企业级 RAG 架构全景

企业级 RAG 必须拆分为**离线数据工程管道（Offline Indexing）**与**在线检索生成管道（Online Querying）**两条解耦链路：

```mermaid
flowchart TB
    subgraph Offline["离线入库管道 (异步 MQ 驱动)"]
        RawDoc["原始文档 (PDF / Word / Wiki / DB)"] --> Parser["文档解析清洗 (Tika / MinerU 服务)"]
        Parser --> Dedup["增量校验 (doc_id + content_hash)"]
        Dedup --> Chunker["切块策略 (父子切片 / 语义切块)"]
        Chunker --> Meta["元数据与权限打标 (tenant_id / dept_ids / acl_roles)"]
        Meta --> Embed["向量化 (BGE-M3 / Text-Embedding)"]
        Embed --> IndexWrite["双写索引 (Milvus/PGVector + Elasticsearch BM25)"]
    end

    subgraph Online["在线检索与生成管道 (Java 实时编排)"]
        UserQ["用户提问 + JWT 身份上下文"] --> Router["意图路由与 Query 改写 (Agentic RAG)"]
        Router -->|"闲聊 / 无需知识库"| DirectLLM["直接调用 LLM 回复"]
        Router -->|"需查知识库"| PreFilter["构建前置权限过滤条件 (Pre-Filtering ACL)"]
        PreFilter --> VecSearch["稠密向量检索 (TopK=30)"]
        PreFilter --> BM25Search["BM25 关键词检索 (TopK=30)"]
        VecSearch --> RRF["Java RRF 倒数排名融合"]
        BM25Search --> RRF
        RRF --> Rerank["Cross-Encoder 精排 (TopN=5)"]
        Rerank --> ParentFetch["父块回溯与上下文拼装"]
        ParentFetch --> GroundLLM["防幻觉生成 (强制带引用编号 + 拒答策略)"]
    end

    IndexWrite -.-> VecSearch
    IndexWrite -.-> BM25Search
```

---

## 二、离线文档工程：Garbage In, Garbage Out 的破局之道

面试官常问：“你做 RAG 时遇到的最大坑是什么？”高分回答一定从**离线文档质量**切入，而不是一上来就谈换大模型。

### 2.1 PDF 表格、扫描件与页眉页脚清洗

- **纯文本/常规 Office 文档**：使用 **Apache Tika / PDFBox** 在 Java 侧轻量提取，但必须通过正则与版面坐标（页眉通常位于页面顶部 8% 区域、页脚位于底部 8% 且包含页码模式）剥离页眉、页脚、水印和目录页，避免噪音污染向量空间。
- **复杂排版/扫描件/跨页表格 PDF**：Tika 会把双栏排版读串行、把表格拍扁成乱码。生产方案是将 **MinerU** 或 **PaddleOCR** 封装为独立 Python HTTP/MQ 微服务，将 PDF 还原为**结构化 Markdown**（保留 `#` 标题层级与标准 Markdown 表格）。对于超大表格，额外生成一段“表格摘要”做向量索引，原文表格存为 payload，避免表格行被切碎。

### 2.2 切块策略横向对比

| 切块策略 | 核心原理 | 优点 | 缺点 | 适用场景 |
| :--- | :--- | :--- | :--- | :--- |
| **固定长度 + Overlap** | 按 500~800 Token 滑动切分，保留 10%~15% 重叠窗口 | 实现简单、可控性强、延迟最低 | 容易截断完整语义或表格结构 | 通用制度文档、FAQ、初期快速上线 |
| **语义切块 (Semantic)** | 计算相邻句子 Embedding 余弦相似度，低于阈值处切分 | 语义边界完整，减少主题混杂 | 入库耗时翻倍，阈值难统一调优 | 长篇技术文章、会议纪要、无清晰标题文本 |
| **Parent-Child 父子索引** | 小块（200 Token）做精准向量检索，命中后回溯大块（1000 Token）给 LLM | **兼顾检索精度与生成上下文完整度** | 存储体积略增，需维护 `parent_id` 映射 | **企业级 RAG 首选**：合同、财报、技术手册 |

### 2.3 文档增量更新与删除同步（防脏切片）

Wiki 或制度文件频繁修订时，如果只追加不清理，会导致新旧版本切片同时被召回，模型输出自相矛盾。标准工程实践是**基于 `doc_id` + `content_hash` + `version` 的原子化增量同步**：

```sql
CREATE TABLE kb_document_sync (
    doc_id        VARCHAR(64)  PRIMARY KEY COMMENT '源系统文档唯一ID',
    tenant_id     VARCHAR(32)  NOT NULL    COMMENT '租户ID',
    content_hash  CHAR(64)     NOT NULL    COMMENT '正文 SHA-256 哈希',
    chunk_version INT          NOT NULL DEFAULT 1 COMMENT '当前生效切片版本号',
    acl_version   INT          NOT NULL DEFAULT 1 COMMENT '权限版本号',
    status        VARCHAR(16)  NOT NULL    COMMENT 'ACTIVE / DELETED / FAILED',
    updated_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_tenant_status (tenant_id, status)
);
```

1. **入库前幂等校验**：计算文档正文 SHA-256 得到 `content_hash`，对比 `kb_document_sync`。若哈希未变直接跳过，避免重复消耗 Embedding 费用。
2. **先写新版本，再删旧版本**：若文档更新，将 `chunk_version` 递增为 `V+1`，先写入所有带 `version = V+1` 的新切片到向量库与 ES；确认双写全部成功后，再按 `doc_id = X AND version < V+1` 批量删除旧切片（而非先删后写，避免更新窗口期检索真空）。
3. **软硬删除联动**：源文档删除时，通过 MQ 发送 `DOC_DELETED` 事件，同步清理向量库与 ES 中的全部关联切片，并辅以每日凌晨的对账任务兜底。

---

## 三、在线检索与精排：把召回率拉满的组合拳

### 3.1 Query 改写与路由（Agentic RAG）

用户真实提问往往充满口语化省略（如多轮追问“那它的报销上限呢？”）或根本不需要查知识库（如“帮我把上面这段翻成英文”）。

- **意图路由**：使用轻量小模型（如 Qwen-Turbo / 意图分类器）在 150ms 内判断：`CHAT`（闲聊直出）、`RAG`（走知识库检索）、`TOOL`（查实时数据库/API），显著降低无效检索延迟与成本。
- **Query 改写**：结合最近 3~5 轮对话历史做指代消解，必要时做 **Multi-Query 扩写**（拆分为 2~3 个不同表述的子查询并行召回）或 **HyDE**（让模型先生成假设性回答再拿去向量检索）。

### 3.2 混合检索（BM25 + Dense）与手写 Java RRF 融合

纯向量检索对**专有名词、错误码（如 `ERR_40912`）、产品型号、精确人名**表现很差；纯 BM25 又无法理解同义词（“请假” vs “休假”）。因此生产必上**双路并行混合检索 + RRF（Reciprocal Rank Fusion）倒数排名融合**。

RRF 公式非常简洁：`score(d) = sum( 1 / (k + rank_i(d)) )`，其中平滑常数 `k` 通常取 `60`。它不依赖不同检索引擎的分数尺度（余弦相似度 0~1 vs BM25 无上限分数），仅依赖排名，鲁棒性极强。

```java
public record RetrievedChunk(String chunkId, String content, String parentId, double score) {}

public class HybridRrfFusion {

    private static final int DEFAULT_K = 60;

    /**
     * 使用 Java 21 融合多路召回结果（如 BM25 与 Dense 向量检索）
     */
    public static List<RetrievedChunk> fuse(List<List<RetrievedChunk>> rankedLists, int topK) {
        Map<String, Double> rrfScores = new HashMap<>();
        Map<String, RetrievedChunk> chunkIndex = new HashMap<>();

        for (List<RetrievedChunk> list : rankedLists) {
            for (int i = 0; i < list.size(); i++) {
                RetrievedChunk chunk = list.get(i);
                int rank = i + 1;
                double contribution = 1.0 / (DEFAULT_K + rank);
                rrfScores.merge(chunk.chunkId(), contribution, Double::sum);
                chunkIndex.putIfAbsent(chunk.chunkId(), chunk);
            }
        }

        return rrfScores.entrySet().stream()
            .sorted(Map.Entry.<String, Double>comparingByValue().reversed())
            .limit(topK)
            .map(entry -> {
                RetrievedChunk origin = chunkIndex.get(entry.getKey());
                return new RetrievedChunk(
                    origin.chunkId(), origin.content(), origin.parentId(), entry.getValue()
                );
            })
            .toList();
    }
}
```

### 3.3 Cross-Encoder Rerank 精排与 Java 21 并行编排

向量检索属于 Bi-Encoder（Query 和 Doc 分别独立编码，丢失词级细粒度交互）。经 RRF 粗排得到 Top 20~30 后，交给 **Cross-Encoder（如 BGE-Reranker-v2-m3 / Cohere Rerank）** 将 Query 与候选文本拼接后联合打分，截取 Top 5 并设置最低相关度阈值（如 `score >= 0.45`），过滤弱相关噪音后再回溯父块送入大模型。

```java
public List<String> retrieveTopParentContexts(String query, UserPrincipal user) {
    // 1. 基于 Java 21 虚拟线程并发执行 Dense 向量检索与 ES BM25 检索
    try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {
        Future<List<RetrievedChunk>> denseFuture = executor.submit(() -> denseSearch(query, user, 30));
        Future<List<RetrievedChunk>> bm25Future = executor.submit(() -> bm25Search(query, user, 30));

        List<RetrievedChunk> fused = HybridRrfFusion.fuse(
            List.of(denseFuture.get(), bm25Future.get()), 20
        );

        // 2. Cross-Encoder 精排 + 阈值过滤（Rerank 异常时可降级取 fused 前 5）
        List<RetrievedChunk> reranked = rerankClient.rerank(query, fused, 10).stream()
            .filter(chunk -> chunk.score() >= 0.45)
            .toList();

        // 3. 按 parentId 去重并回溯完整父块正文，避免同一父块重复占用 Token
        List<String> distinctParentIds = reranked.stream()
            .map(RetrievedChunk::parentId)
            .distinct()
            .limit(5)
            .toList();
        return parentChunkRepository.findContentsByIds(distinctParentIds);
    } catch (Exception e) {
        throw new IllegalStateException("混合检索链路异常", e);
    }
}
```

---

## 四、面试高频杀手题：企业级 RAG 细粒度权限隔离（RBAC / 部门/租户级）

> **为什么是杀手题？** 企业知识库里混杂着薪酬制度、财务报表、高管纪要和普通 SOP。一旦实习生通过 RAG 问出“研发总监年薪多少”，就是 P0 级数据泄露事故。**绝对不能靠 Prompt 约束模型“不要泄露机密”！**

### 4.1 核心原则：前置过滤（Pre-Filtering），严禁后置过滤（Post-Filtering）

- **后置过滤的致命缺陷**：先做 Top 10 向量检索，再在 Java 内存里剔除无权限文档——可能导致 10 条全被过滤掉（返回空结果），或者大量算力浪费在无权文档上。
- **前置过滤（Pre-Filtering）标准方案**：在向量库（Milvus / Qdrant / PGVector）和 ES 执行检索的**同一条查询语句中**，直接下推元数据过滤条件，只在当前用户有权访问的文档子空间内搜索 TopK。

### 4.2 入库 ACL 标签设计与 Spring AI 前置过滤代码示例

文档入库时，每个 Chunk 的 Metadata 必须打上结构化权限标签：

```json
{
  "doc_id": "DOC-2026-0881",
  "tenant_id": "T_1001",
  "visibility": "DEPT_RESTRICTED",
  "allowed_dept_ids": ["DEPT_FINANCE", "DEPT_EXEC"],
  "allowed_roles": ["ROLE_FINANCE_MGR", "ROLE_CFO"],
  "allowed_user_ids": ["U_9001"]
}
```

Java 侧在在线检索前，从当前安全上下文动态构造 Filter Expression 传入 `VectorStore`：

```java
public List<Document> secureSearch(String query, UserPrincipal user, int topK) {
    // 1. 强校验租户隔离 + 多维权限 OR 组合（公开文档 OR 命中部门 OR 命中角色 OR 命中个人）
    var b = new FilterExpressionBuilder();
    Filter.Expression tenantFilter = b.eq("tenant_id", user.tenantId()).build();
    Filter.Expression aclFilter = b.or(
        b.eq("visibility", "PUBLIC"),
        b.or(
            b.in("allowed_dept_ids", user.deptIds().toArray()),
            b.or(
                b.in("allowed_roles", user.roles().toArray()),
                b.in("allowed_user_ids", user.userId())
            )
        )
    ).build();

    SearchRequest request = SearchRequest.builder()
        .query(query)
        .topK(topK)
        .similarityThreshold(0.65)
        .filterExpression(b.and(tenantFilter, aclFilter).build())
        .build();

    return vectorStore.similaritySearch(request);
}
```

### 4.3 权限变更同步方案（面试官必追问）

- **场景 A：用户调岗 / 离职 / 角色变更（高频）**：因为权限判断是在线时动态读取 `UserPrincipal`（来自 SSO/Redis 最新会话缓存），**无需修改向量库任何切片**，秒级生效。
- **场景 B：单个文档权限变更（如某份文件从公开改为仅财务可见）**：监听文档管理系统权限变更事件，向 MQ 投递 `DOC_ACL_UPDATED`，仅调用向量库的 `upsert/update metadata` 接口更新该 `doc_id` 对应切片的 Metadata，**无需重新 Embedding**。
- **极端高敏场景（多租户物理/逻辑强隔离）**：对核心大客户按 `tenant_id` 启用 Milvus `Partition Key` 分区甚至独立 Collection，既防越权又避免大租户索引膨胀拖慢小租户查询。

---

## 五、防幻觉与 RAGAS 评测体系（60% -> 90%+ 复盘话术）

### 5.1 工程级防幻觉四道防线

1. **阈值拒答**：Rerank 后最高分低于阈值（如 `0.45`），直接短路返回预设拒答话术，不调用大模型。
2. **System Prompt 强约束**：明确指令“仅基于 `<context>` 内提供的片段作答，禁止引入外部常识推演；若信息不足请明确说明”。
3. **强制内联溯源引用**：要求模型在每句关键结论后标注 `[1]`、`[2]` 对应切片编号，前端渲染可点击的原文锚点，方便人工秒级核验。
4. **低温度采样**：知识库问答场景将 `temperature` 压低至 `0.0 ~ 0.2`，抑制发散性编造。

### 5.2 RAGAS 评测四核心指标

| 指标名称 | 评估环节 | 核心含义 | 偏低时的首要排查方向 |
| :--- | :--- | :--- | :--- |
| **Context Recall（上下文召回率）** | 检索端 | 标准答案所需信息是否被成功检索出来 | 文档清洗丢失、切块太碎、缺 BM25 混合检索或 Query 未改写 |
| **Context Precision（上下文精确率）** | 精排端 | 召回的 TopK 中，真正相关的切片是否排在最前面 | 缺少 Cross-Encoder Rerank、TopK 过大引入过多噪音 |
| **Faithfulness（忠实度）** | 生成端 | 回答中的每条陈述是否都能在召回上下文中找到依据（核心防幻觉指标） | Prompt 约束过弱、`temperature` 过高、模型自身指令遵循能力弱 |
| **Answer Relevancy（答案相关性）** | 生成端 | 生成的回答是否直接、完整地回应了用户问题 | 上下文过长导致 Lost in the Middle、Prompt 模板过于死板 |

### 5.3 “如何把 RAG 准确率从 60% 优化到 90%+”系统性复盘话术

> **高分 STAR 话术模板**：“上线初期用默认 PDFBox 解析 + 固定 500 字符切块 + 单路向量检索，在 200 条黄金测试集上端到端准确率只有约 62%。我们没有盲目换更贵的模型，而是先引入 **RAGAS** 拆解归因，发现 75% 的错误出在**检索端（Context Recall 仅 68%）**。随后分四步迭代：第一步用 **MinerU** 替换 PDFBox 解决跨页表格与双栏乱码，准确率升至 74%；第二步改用 **Parent-Child 父子切片**并加上文档标题前缀，解决上下文截断，升至 81%；第三步上线 **BM25 + 向量混合检索 + Java RRF + BGE-Reranker 精排**，并增加多轮指代消解改写，Recall 拉到 93%、端到端准确率升至 88%；第四步结合**拒答阈值 + 强制引用标注**把幻觉率压到 3% 以下，最终线上人工抽检满意度稳定在 91% 以上。”

---

## 六、面试官连环追问（附标准回答要点）

### 追问 1：百万级切片下，Milvus / PGVector 开启复杂 Pre-Filtering 导致查询变慢甚至召回不足，怎么优化？
- **要点**：第一，为高频过滤字段（如 `tenant_id`）配置 **Partition Key** 实现物理级分桶剪枝，避免全库扫描；第二，当过滤条件极度严格（仅命中不到 1% 数据）时，HNSW 图索引可能发生“断链”导致召回不足，可调大 `efSearch` 参数，或在过滤后候选集极小（如小于 5000 条）时由向量库自动退化为暴力精确扫描（Flat Search），既快又 100% 精确。

### 追问 2：父子切片（Parent-Child）回溯父块时，如果 Top 5 子块恰好命中同一个父块，会有什么问题？怎么处理？
- **要点**：会造成**重复上下文注入**，既浪费 Token 又挤压其他有效父块的额度。工程上必须在 Rerank 之后按 `parent_id` 做**去重聚合**（保留该父块下最高子块得分作为父块得分），并按去重后的顺序补足 Top N 个不重复父块，同时对拼装后的总 Token 做预算截断。

### 追问 3：如何处理“全局总结类”或“跨文档统计类”问题（例如“统计 2026 年所有华东区合同总金额”）？
- **要点**：这是传统 TopK 向量 RAG 的天然死穴（Top 5 切片不可能覆盖全部合同）。面试要果断指出**架构边界**：统计、聚合、排序类问题不应走向量检索，应在意图路由层识别后走 **Text-to-SQL / 预定义结构化 Tool 查询关系型数据库**；若涉及跨文档复杂实体关系推理，则引入 **GraphRAG**（知识图谱社区摘要 + 实体多跳检索）。

### 追问 4：生产环境如果要把 Embedding 模型从 `bge-large-zh` 升级到 `bge-m3`，怎么做到零停机平滑迁移？
- **要点**：不同 Embedding 模型的向量空间完全不兼容，严禁原地覆盖。标准做法是**蓝绿双写 + 别名切换**：新建 `kb_chunks_v2` Collection，开启新文档双写（同时写入 v1 和 v2），后台离线任务用 MQ 限速将存量文档全量重算写入 v2；抽样跑通 RAGAS 回归评测确认指标正向提升后，通过向量库 Collection Alias 原子切换在线读流量到 v2，观察一周无回滚需求再下线 v1。

### 追问 5：上线后怎么持续发现线上 Bad Case，而不是只靠开发初期的静态测试集？
- **要点**：建立**数据飞轮**：第一，前端埋点收集用户点踩、重新生成、以及引用原文点击率；第二，后台异步记录每次请求的 `query`、`rewritten_query`、`retrieved_chunks`、`rerank_scores` 和 `answer`；第三，每周用 LLM-as-a-Judge 离线抽样跑 RAGAS 评分，将低分案例和人工点踩案例沉淀回黄金测试集，每次改切块或换模型前必须跑通回归门禁。

---

## 七、本讲速记卡（考前 3 分钟冲刺）

- **RAG 提效第一铁律**：80% 的准确率问题在**数据清洗与检索端**，不在大模型本身；优先排查文档解析、切块边界和 Recall。
- **离线三板斧**：MinerU 治复杂 PDF/表格、Parent-Child 父子索引保精度与上下文、`doc_id + content_hash + version` 先写新再删旧防脏切片。
- **在线四步走**：Agentic 意图路由与改写 -> Pre-Filtering 权限前置过滤 -> 虚拟线程并发 BM25 + Dense + Java RRF（`1 / (60 + rank)`）-> Cross-Encoder 精排与父块去重。
- **权限隔离底线**：严禁 Prompt 控权、严禁纯 Post-Filtering；入库打多维 ACL Metadata，查询下推 Pre-Filtering，用户改权实时生效、文档改权只更 Metadata 不重算向量。
- **评测与复盘**：熟背 RAGAS 四指标（Recall / Precision / Faithfulness / Relevancy），用“先归因、再分层迭代、量化收益”的 STAR 结构讲清 60% -> 90%+ 的完整优化路径。
