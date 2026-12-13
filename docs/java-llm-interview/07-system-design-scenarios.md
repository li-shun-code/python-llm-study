---
title: 第 07 讲：高频系统设计题精讲（4 大真实业务架构）
order: 7
---

# 第 07 讲：高频系统设计题精讲（4 大真实业务架构）

系统设计题是 Java 大模型应用开发岗（P6+/P7 及以上）拉开薪资差距的分水岭。面试官考的从来不是"怎么调用 OpenAI SDK"，而是你能否把**高并发、状态机、权限隔离、资金安全、降级熔断**这些 Java 后端基本功，与**非确定性推理、流式输出、Token 成本、上下文窗口限制**这些大模型新特性无缝融合。

答题时务必遵循四步法：**先澄清业务边界与 SLA -> 画清核心链路架构图 -> 落盘关键表结构与接口契约 -> 主动抛深水区难点与高分取舍**。

## 场景一：高并发企业级智能客服系统

### 1. 需求澄清与边界界定

在画架构图前，主动向面试官确认以下量化边界，体现工程严谨性：
- **并发与延迟指标**：日常 QPS 200，大促峰值 QPS 2000；首字延迟（TTFT）控制在 1.5 秒内，整句输出 6 秒内完成，支持前端 SSE 逐字流式渲染。
- **核心能力范围**：支持多轮对话记忆（最近 10 轮原文 + 历史摘要）、商品/售后政策混合 RAG 检索、订单查询与退换货 Tool Calling。
- **资损与安全红线**：普通查询直接自动闭环；涉及**大额退款（如金额超过 500 元）或异常高频退单**，必须挂起流程进入 HIL（Human-in-the-Loop）人工审批，严禁模型直接放款。
- **容错降级目标**：大模型超时或限流时，自动降级至备选模型或规则兜底卡片，并支持一键转人工坐席且完整带入历史上下文。

### 2. 系统架构设计

```mermaid
flowchart TB
    Client["用户端 (App/小程序 SSE长连接)"] --> GW["API 网关 (鉴权/限流/会话亲和)"]
    GW --> Orch["Spring Boot 智能客服编排服务 (WebFlux/虚拟线程)"]
    Orch --> Mem["多轮记忆模块 (Redis热窗 + MySQL冷存)"]
    Orch --> RAG["混合 RAG 检索 (ES BM25 + Milvus向量 + Rerank)"]
    Orch --> Router["AI 网关 (多模型路由/Token限流)"]
    Orch --> Tool["工具执行引擎 (幂等校验/参数验签)"]
    Tool --> OrderSvc["订单与售后微服务 (Dubbo/Feign)"]
    Tool --> HIL["HIL 人工审批状态机 (MQ事件驱动)"]
    HIL --> Workbench["人工客服工作台 (审批通过/驳回)"]
    Workbench --> HIL
    HIL --> Orch
```

### 3. 核心表结构与接口设计

核心难点在于**对话状态持久化**与**HIL 异步挂起恢复**，不能靠内存变量维护状态：

```sql
CREATE TABLE cs_chat_session (
    session_id      VARCHAR(64) PRIMARY KEY COMMENT '会话唯一ID',
    user_id         BIGINT NOT NULL COMMENT '用户ID',
    summary_text    TEXT COMMENT '历史轮次异步压缩摘要',
    status          VARCHAR(32) NOT NULL COMMENT 'ACTIVE/WAITING_HIL/CLOSED',
    active_hil_id   VARCHAR(64) COMMENT '当前挂起的审批单ID',
    updated_at      DATETIME NOT NULL,
    KEY idx_user_updated (user_id, updated_at)
);

CREATE TABLE cs_hil_approval_task (
    task_id         VARCHAR(64) PRIMARY KEY COMMENT '审批任务ID',
    session_id      VARCHAR(64) NOT NULL,
    tool_name       VARCHAR(64) NOT NULL COMMENT '挂起工具名如 refund_order',
    tool_args_json  JSON NOT NULL COMMENT '工具入参快照',
    idempotency_key VARCHAR(64) NOT NULL COMMENT '防重幂等键',
    amount_cents    BIGINT NOT NULL COMMENT '涉及金额(分)',
    approval_status VARCHAR(32) NOT NULL COMMENT 'PENDING/APPROVED/REJECTED/EXPIRED',
    auditor_id      BIGINT COMMENT '审批坐席ID',
    version         INT NOT NULL DEFAULT 0 COMMENT '乐观锁版本号',
    created_at      DATETIME NOT NULL,
    UNIQUE KEY uk_idem (idempotency_key),
    KEY idx_session_status (session_id, approval_status)
);
```

服务端流式接口与 HIL 挂起恢复的核心契约设计如下：

```java
@RestController
@RequestMapping("/api/v1/cs/chat")
public class CustomerServiceChatController {

    @PostMapping(value = "/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public Flux<ServerSentEvent<ChatEventDto>> streamChat(@RequestBody ChatReq req) {
        // 1. 若会话处于 WAITING_HIL，拦截重复发起退款，仅允许普通咨询或查询审批进度
        // 2. 并行加载 Redis 最近 10 轮消息 + 混合 RAG 召回 + 用户画像
        // 3. 流式接收模型输出；遇到 ToolCall 时拦截执行，大额退款写库并推 HIL_PENDING 事件
        return chatOrchestrator.executeStream(req);
    }

    @PostMapping("/hil/callback")
    public ApiResponse<Void> onHilDecision(@RequestBody HilDecisionReq decision) {
        // 乐观锁更新审批状态 -> 若 APPROVED 则凭 idempotency_key 执行退款 -> 推送结果给前端
        hilResumeService.resumeAfterApproval(decision);
        return ApiResponse.ok();
    }
}
```

### 4. 关键难点与高分答法

- **难点一：高并发 SSE 长连接如何避免打满 Tomcat 线程池？**
  - **高分答法**：传统 Tomcat BIO/NIO 同步阻塞模型在 2000 并发 SSE（每次占用 5 秒）下瞬间耗尽默认 200 线程。方案一是采用 **Spring WebFlux（Netty 事件循环）** 全链路响应式非阻塞；若团队习惯传统同步代码，方案二是升级 **JDK 21 虚拟线程（Virtual Threads）** 配合 `SseEmitter` + 独立异步回调，并配置 Nginx `proxy_buffering off` 与心跳保活（每 15 秒发 `event: ping` 防止网关断链），同时在客户端断连时通过 `onCompletion/onTimeout` 主动取消下游 LLM 请求，避免白白消耗 Token。
- **难点二：HIL 人工审批可能耗时数分钟，如何做到不占连接、断点续传？**
  - **高分答法**：绝对不能在 Tool 执行线程里 `Thread.sleep` 或阻塞等待审批。正确做法是**检查点持久化（Checkpoint）+ 事件驱动恢复**：当风控规则判定金额超阈值，工具层返回结构化状态 `PENDING_APPROVAL` 给编排器，将工具入参与上下文快照落库 `cs_hil_approval_task`，立即通过 SSE 向用户推送"已提交专员加急审核"卡片并结束本次 HTTP 流。坐席审批后发送 MQ 事件，消费者通过乐观锁 + `idempotency_key` 幂等调用退款接口，再通过 WebSocket 或站内信推送最终结果。
- **难点三：模型幻觉触发重复退款或篡改订单号怎么办？**
  - **高分答法**：**身份与权限上下文绝不交由 LLM 传递**。`user_id` 必须从服务端登录态（JWT/ThreadLocal）强制注入工具层，工具执行前校验 `order.owner_id == current_user_id`；所有写操作强制携带 `session_id + tool_name + order_id` 生成的幂等键，并叠加金额上限与单日频次的风控拦截器。

## 场景二：企业私有知识库问答平台

### 1. 需求澄清与边界界定

- **文档规模与形态**：万级至十万级企业文档，涵盖 PDF（含扫描件与跨页表格）、Word、Excel、Confluence/飞书 Wiki，单文件最大 100MB。
- **增量同步 SLA**：文档新增、修改或删除后，5 分钟内完成增量索引更新，且更新期间不能出现检索空窗期。
- **权限与安全红线**：严格遵循企业组织架构与 RBAC/ACL 权限模型（租户 + 部门 + 角色 + 文档级白名单）。核心硬指标：**员工离职、调岗或文档权限收回后，必须在秒级生效，绝对不允许召回越权片段**。

### 2. 系统架构设计

```mermaid
flowchart LR
    Src["数据源 (OSS/飞书/Confluence)"] --> CDC["增量监听与哈希比对 (SHA-256)"]
    CDC --> MQ["RocketMQ/Kafka (削峰与优先级队列)"]
    MQ --> Worker["Python 文档解析集群 (版面还原/表格转Markdown)"]
    Worker --> Chunk["Java 切分与入库服务 (父子分段 + 蓝绿版本写入)"]
    Chunk --> VecDB["Milvus 向量库 (仅存 doc_id/tenant_id/version)"]
    Chunk --> ES["Elasticsearch (BM25 全文倒排索引)"]
    IAM["企业 IAM/RBAC 权限中心 (MySQL + Redis缓存)"] --> Query["在线问答检索服务"]
    User["员工提问"] --> Query
    Query --> VecDB
    Query --> ES
    VecDB --> Rerank["重排与引用溯源 (Rerank + 页码高亮)"]
    ES --> Rerank
    Rerank --> LLM["大模型生成 (附带文档溯源角标)"]
```

### 3. 核心表结构与权限过滤设计

向量库只存轻量级元数据，绝不把成千上万个 `user_id` 塞进向量字段：

```sql
CREATE TABLE kb_document (
    doc_id          VARCHAR(64) PRIMARY KEY,
    tenant_id       VARCHAR(32) NOT NULL,
    title           VARCHAR(255) NOT NULL,
    content_hash    CHAR(64) NOT NULL COMMENT 'SHA-256防重复解析',
    active_version  INT NOT NULL DEFAULT 1 COMMENT '当前生效索引版本',
    acl_scope       VARCHAR(32) NOT NULL COMMENT 'PUBLIC/DEPT/CUSTOM',
    parse_status    VARCHAR(32) NOT NULL COMMENT 'PENDING/READY/FAILED',
    updated_at      DATETIME NOT NULL,
    KEY idx_tenant_status (tenant_id, parse_status)
);

CREATE TABLE kb_doc_acl (
    id              BIGINT PRIMARY KEY AUTO_INCREMENT,
    doc_id          VARCHAR(64) NOT NULL,
    subject_type    VARCHAR(16) NOT NULL COMMENT 'ROLE/DEPT/USER',
    subject_id      VARCHAR(64) NOT NULL,
    perm_level      VARCHAR(16) NOT NULL COMMENT 'READ/WRITE',
    UNIQUE KEY uk_doc_subject (doc_id, subject_type, subject_id),
    KEY idx_subject_doc (subject_type, subject_id, doc_id)
);
```

Milvus 与 ES 中每条 Chunk 的元数据负载保持极简，并与 `acl_tags` 解耦：

```json
{
  "chunk_id": "doc_8821_v3_014",
  "doc_id": "doc_8821",
  "tenant_id": "t_corp_01",
  "version": 3,
  "acl_tags": ["dept:finance", "role:auditor", "user:u_902"],
  "page_no": 12,
  "parent_chunk_id": "doc_8821_v3_p04"
}
```

### 4. 关键难点与高分答法

- **难点一：为什么权限变更秒级生效是 RAG 最大坑？前置过滤 vs 后置过滤怎么选？**
  - **高分答法**：如果把用户 ID 写死在向量元数据里，一旦部门调整或员工离职，就要全量重建数百万条向量，根本无法实时生效。工程上采用**主体标签化 + 动态两阶段鉴权**：
    1. **中小权限集（用户可见标签少于 200 个，如所属租户 + 部门链 + 角色集）**：使用 **Pre-filtering（前置过滤）**。查询时先从 Redis 毫秒级拉取用户当前最新的 `principal_tags`（如 `["dept:fin", "role:pm", "user:1024"]`），直接作为 Milvus 的 `ARRAY_CONTAINS_ANY(acl_tags, ...)` 与 ES 的 `terms` 过滤条件。员工离职时直接清空 Redis 令牌并在网关拦截，权限变更只需更新 `kb_doc_acl` 与单文档少量 Chunk 元数据或刷新缓存。
    2. **超大细粒度文档白名单（单文档独立授权极多）**：前置传入上万个 `doc_id` 会拖垮向量库性能。此时采用 **租户/空间粗过滤 + 过召回（Over-fetch，如 TopK 从 10 放大到 80）+ 内存/Redis Bitmap 实时 Post-filtering（后置校验）**，既保证向量检索毫秒级响应，又确保权限变更零延迟生效、零越权泄露。
- **难点二：万级文档增量更新时，如何避免"先删后写"导致的检索真空期？**
  - **高分答法**：采用**蓝绿版本号切换（Versioned Swap）**。检测到 `content_hash` 变更后，解析并写入 `version = active_version + 1` 的新 Chunk；全部写入成功后，在 MySQL 原子更新 `active_version`，检索层查询条件始终携带有效版本过滤或通过轻量级状态表过滤旧版本；最后由定时任务异步物理清理 `version < active_version` 的历史碎片。
- **难点三：万级文档解析耗时极长且 PDF 格式千奇百怪，如何保证吞吐与稳定性？**
  - **高分答法**：采用**快慢队列隔离 + 死信重试 + 断点续传**。纯文本/Markdown 走快队列（秒级），扫描件 PDF/OCR 走慢队列独立 GPU/CPU 池，防止大文件堵死常规文档更新；按页并行切分解析并保留章节标题与 Markdown 表格结构，结合**父子分段（Small-to-Big）**——用小块（300 字）做精准向量召回，送给 LLM 时回填其父块（1200 字），兼顾召回精度与上下文完整性。

## 场景三：智能问数 Text2SQL Copilot

### 1. 需求澄清与边界界定

- **数据规模**：数仓包含 100~300 张宽表/事实表、数千个字段，绝对无法把全量 DDL 塞进 Prompt。
- **安全与权限红线**：只允许执行**只读分析查询（SELECT）**，严禁任何写操作、系统表探测或跨租户数据泄露；必须支持行级权限自动注入（如区域经理只能看华东区数据）。
- **稳定性目标**：禁止慢 SQL 拖垮在线数据库，单次查询超时 10 秒强制熔断，返回行数强制限制在 1000 行以内；支持多轮追问（如"按月拆一下"）和 SQL 报错自动纠错。

### 2. 系统架构设计

```mermaid
flowchart TB
    Q["业务人员自然语言提问"] --> Rewrite["多轮意图改写 (结合上轮SQL与对话上下文)"]
    Rewrite --> SchemaRAG["Schema 与指标语义层召回 (表/字段/口径/Few-Shot)"]
    SchemaRAG --> Gen["SQL 生成器 (M-Schema精简DDL + 思维链)"]
    Gen --> AST["SQL AST 安全校验与改写 (Druid/JSqlParser)"]
    AST -->|"校验失败(语法/越权)"| Heal["自愈纠错循环 (最多重试2次)"]
    AST -->|"校验通过"| Exec["只读沙箱执行器 (只读从库/OLAP + 超时熔断)"]
    Exec -->|"执行报错"| Heal
    Heal --> Gen
    Exec -->|"返回结果集"| Viz["数据解读与图表推荐 (JSON ChartSpec + 结论)"]
```

### 3. 核心表结构与 AST 安全校验设计

解决百张表"找不准表、算错口径"的关键是建立**业务指标语义层**，而非只存裸 DDL：

```sql
CREATE TABLE bi_metric_semantic (
    metric_id       VARCHAR(64) PRIMARY KEY,
    metric_name     VARCHAR(128) NOT NULL COMMENT '指标名称如 有效GMV',
    synonyms_json   JSON COMMENT '同义词如 ["成交额","销售额"]',
    formula_sql     TEXT NOT NULL COMMENT '标准口径片段 SUM(pay_amt - refund_amt)',
    base_tables     JSON NOT NULL COMMENT '依赖表清单',
    join_graph_json JSON NOT NULL COMMENT '标准关联路径与关联键',
    updated_at      DATETIME NOT NULL
);

CREATE TABLE text2sql_audit_log (
    trace_id        VARCHAR(64) PRIMARY KEY,
    user_id         BIGINT NOT NULL,
    question        TEXT NOT NULL,
    generated_sql   TEXT,
    rewritten_sql   TEXT COMMENT '注入租户条件与LIMIT后的最终SQL',
    exec_ms         INT,
    status          VARCHAR(32) NOT NULL COMMENT 'SUCCESS/BLOCKED/TIMEOUT/FAILED',
    error_msg       VARCHAR(512),
    created_at      DATETIME NOT NULL
);
```

Java 侧使用 **Alibaba Druid SQL Parser** 做强类型 AST 校验与安全改写（绝不能只用正则拦截）：

```java
public String validateAndRewriteSql(String rawSql, String tenantId, Set<String> allowedTables) {
    List<SQLStatement> stmts = SQLUtils.parseStatements(rawSql, DbType.mysql);
    if (stmts.size() != 1 || !(stmts.get(0) instanceof SQLSelectStatement selectStmt)) {
        throw new SecurityException("仅允许执行单条 SELECT 查询语句");
    }
    SchemaStatVisitor visitor = new SchemaStatVisitor(DbType.mysql);
    selectStmt.accept(visitor);
    // 1. 校验所有涉及的表均在当前用户白名单内，阻断 information_schema 等系统库探测
    for (TableStat.Name table : visitor.getTables().keySet()) {
        if (!allowedTables.contains(table.getName().toLowerCase())) {
            throw new SecurityException("存在未授权数据表访问: " + table.getName());
        }
    }
    // 2. 强制注入 LIMIT 1000 与行级租户过滤条件 (对每个查询块注入 tenant_id = ?)
    SQLSelectQueryBlock queryBlock = selectStmt.getSelect().getQueryBlock();
    if (queryBlock.getLimit() == null) {
        queryBlock.setLimit(new SQLLimit(new SQLIntegerExpr(1000)));
    }
    queryBlock.addWhere(SQLUtils.toSQLExpr("tenant_id = '" + tenantId + "'", DbType.mysql));
    return SQLUtils.toMySqlString(selectStmt);
}
```

### 4. 关键难点与高分答法

- **难点一：数据库有 200 张表，怎么精准召回所需 Schema 且不爆 Token？**
  - **高分答法**：采用**三路召回 + 血缘图补全 + 紧凑 M-Schema 表达**。首先离线为每张表生成业务描述、核心指标口径（`bi_metric_semantic`）与高频历史问答对（Few-Shot）并向量化；查询时并行召回 Top-8 相关表、Top-5 业务指标和 Top-3 相似历史 SQL；接着利用离线构建的**表关联图（Foreign Key Graph）**自动补齐缺失的中间桥接表；最后用精简的 M-Schema 格式（只保留表名、中文注释、关键字段类型及高频枚举值样例，如 `status: [PAID, REFUNDED]`）拼装 Prompt，将上下文压缩 60% 以上同时显著提升字段匹配率。
- **难点二：为什么不能用正则防 SQL 注入？AST 校验有哪些细节？**
  - **高分答法**：正则极易被注释符（`/**/`）、换行、大小写混淆或子查询绕过。使用 Druid 或 JSqlParser 将 SQL 解析为抽象语法树后，必须做到四点：一是严格白名单只放行单条 `SQLSelectStatement`；二是递归遍历所有子查询、CTE 与 `UNION` 分支，确保每个查询块的表都在白名单内且均注入租户/行级权限条件；三是禁用危险函数（如 `SLEEP`、`BENCHMARK`、`LOAD_FILE`）；四是强制封顶 `LIMIT`。
- **难点三：慢查询把数仓打挂怎么办？多轮追问怎么纠错？**
  - **高分答法**：执行层必须实现**物理隔离 + 事前评估 + 事中熔断**：独立只读从库/OLAP 连接池 + 数据库账号最小权限（仅 `SELECT`）；执行前可选跑 `EXPLAIN` 检查扫描行数是否超阈值；JDBC 层设置 `Statement.setQueryTimeout(10)`，并配合 Resilience4j 信号量舱壁隔离防止并发慢查占满连接。多轮追问时，将**上一轮验证通过的最终 SQL** 作为锚点上下文传入（而非只传聊天文本），遇到数据库字段或语法报错时，把精简后的 DB 错误信息回喂给 LLM 触发**自愈重试（严格限制最多 2 次）**，仍失败则向用户澄清歧义字段。

## 场景四：Java + Python 企业级 AI 网关与中台

### 1. 需求澄清与边界界定

- **核心定位**：作为公司所有业务线调用大模型的唯一统一出口，对外提供标准 OpenAI 兼容协议，屏蔽底层公有云 API（OpenAI/Claude/通义千问/DeepSeek）与私有化部署（vLLM）的差异。
- **核心能力**：统一 AK/SK 鉴权、多模型动态路由与故障降级、RPM + TPM 双维度限流与精确成本计费、Prompt 版本化管理与灰度发布。
- **团队协作边界**：清晰划分 Java 工程中台与 Python 算法/推理服务的职责，避免跨语言扯皮与性能瓶颈。

### 2. 系统架构设计

```mermaid
flowchart TB
    Apps["内部业务系统 (客服/知识库/研发Copilot)"] --> Gateway["Java AI 网关 (Spring Cloud Gateway + WebFlux)"]
    subgraph ControlPlane["Java 控制面与治理能力"]
        Auth["统一鉴权与配额校验 (Redis)"]
        Limiter["RPM/TPM 双维度限流 (Redis Lua)"]
        Router["多模型路由与熔断降级 (Resilience4j)"]
        PromptReg["Prompt 版本中心与灰度分流 (MySQL + Nacos)"]
    end
    Gateway --> Auth
    Gateway --> Limiter
    Gateway --> PromptReg
    Gateway --> Router
    Router --> PublicLLM["公有云大模型 API (Qwen/DeepSeek/OpenAI)"]
    Router --> PrivateVLLM["私有化推理集群 (Python vLLM/SGLang)"]
    Router --> PyAlgo["Python 算法微服务 (Rerank/OCR/向量化 gRPC)"]
    Gateway -.->|"异步非阻塞上报"| Kafka["Kafka 计量与审计队列"]
    Kafka --> Billing["计费与可观测平台 (ClickHouse + Prometheus)"]
```

### 3. 核心表结构与路由配置设计

Prompt 版本管理与灰度分流、租户配额计费的核心数据模型如下：

```sql
CREATE TABLE ai_prompt_version (
    id              BIGINT PRIMARY KEY AUTO_INCREMENT,
    prompt_key      VARCHAR(64) NOT NULL COMMENT '业务场景标识如 cs_refund_v1',
    version_no      VARCHAR(32) NOT NULL COMMENT '语义版本号如 v1.2.0',
    system_prompt   TEXT NOT NULL,
    model_params    JSON COMMENT 'temperature/top_p/max_tokens',
    traffic_weight  INT NOT NULL DEFAULT 0 COMMENT '灰度流量权重 0-100',
    status          VARCHAR(16) NOT NULL COMMENT 'DRAFT/CANARY/PUBLISHED/ROLLBACK',
    created_by      VARCHAR(64) NOT NULL,
    updated_at      DATETIME NOT NULL,
    UNIQUE KEY uk_key_ver (prompt_key, version_no)
);

CREATE TABLE ai_call_billing_log (
    request_id      VARCHAR(64) PRIMARY KEY,
    app_id          VARCHAR(64) NOT NULL COMMENT '调用方应用ID',
    model_name      VARCHAR(64) NOT NULL,
    prompt_tokens   INT NOT NULL,
    completion_tokens INT NOT NULL,
    cost_micro_usd  BIGINT NOT NULL COMMENT '费用(微美元/厘,防浮点误差)',
    ttft_ms         INT NOT NULL COMMENT '首字延迟',
    total_ms        INT NOT NULL,
    status_code     INT NOT NULL,
    created_at      DATETIME NOT NULL,
    KEY idx_app_time (app_id, created_at)
);
```

多模型路由、超时与降级策略通过配置中心动态热更新（`yaml`）：

```yaml
ai-gateway:
  routes:
    - route-id: general-chat-tier1
      primary:
        provider: deepseek
        model: deepseek-chat
        ttft-timeout-ms: 2500
        weight: 80
      fallbacks:
        - provider: dashscope
          model: qwen-plus
          ttft-timeout-ms: 3000
        - provider: private-vllm
          model: qwen2.5-32b-instruct
          ttft-timeout-ms: 4000
      circuit-breaker:
        failure-rate-threshold: 30
        slow-call-ttft-ms: 3500
        wait-duration-open-s: 30
```

### 4. 关键难点与高分答法

- **难点一：流式（SSE）场景下，输出 Token 数在请求前未知，TPM 限流和计费怎么做才准？**
  - **高分答法**：采用**预扣减 + 结束核销（Two-Phase Token Accounting）**机制。请求进入网关时，先用 Java 轻量级分词库（如 JTokkit）或字符启发式快速估算 `prompt_tokens + max_tokens * 0.5` 作为预估配额，通过 **Redis Lua 脚本**原子扣减该应用的 TPM 令牌桶；请求流式返回时，开启上游 `stream_options: {"include_usage": true}`，在最后一个 SSE Chunk 提取权威 `usage` 字段，异步回补或补扣差额；若客户端中途断连导致上游未返回 `usage`，则由网关侧对已下发的文本片段本地计 Token 兜底，确保绝不漏计费、不超卖预算。
- **难点二：多模型降级如何做到对业务无感，且不会因为"首字慢"拖垮全链路？**
  - **高分答法**：传统 HTTP 熔断只看 5xx 错误率，但在大模型场景下，**TTFT（首字延迟）飙升**往往比报错更致命。网关需要把 `TTFT > 阈值` 定义为慢调用纳入熔断统计，一旦主模型连续触发 429 限流、5xx 或首字超时，且尚未向客户端吐出第一个有效字符，网关可直接透明重试备用模型（Failover）；若已吐出部分字符后中断，则不再重发，而是返回结构化中断事件由前端决定是否续写。同时配合**成本分层路由**：简单意图分类/摘要走小模型（低成本低延迟），复杂推理走旗舰模型，整体成本可降 40%~60%。
- **难点三：Prompt 迭代频繁，如何做到不发版就能灰度验证与一键回滚？**
  - **高分答法**：彻底把 Prompt 从 Java 代码硬编码中剥离，纳入 **Prompt Registry（MySQL 存版本 + Nacos/Redis 推热缓存）**。支持按 `hash(user_id) % 100` 做确定性灰度分流，将 `prompt_key + version_no` 透传写入 Trace 与计费日志。上线前跑离线黄金数据集回归，灰度期间对比新旧版本的点赞率、工具调用成功率与平均 Token 消耗，发现指标劣化可在控制台秒级切回上一稳定版本。
- **难点四：Java 与 Python 在 AI 中台中的职责边界如何划分？**
  - **高分答法**：遵循**"Java 管工程控制面，Python 管算法数据面"**。Java 凭借强类型、成熟微服务生态和高并发 I/O 能力，负责统一网关、鉴权计费、限流熔断、业务编排、状态机与事务一致性；Python 凭借 AI 生态优势，负责非结构化文档解析、Embedding/Rerank 推理、模型微调与 vLLM 部署。两者通过 **gRPC（低延迟二进制传输）或标准化 HTTP + MQ（异步长任务）** 通信，并以明确的 Proto/OpenAPI 契约与全链路 TraceID（OpenTelemetry）打通排查闭环。
