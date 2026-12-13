---
title: 第 02 讲：Spring Boot 3 与中间件底座（AI 应用高频考点）
order: 2
---

# 第 02 讲：Spring Boot 3 与中间件底座（AI 应用高频考点）

在 Java 大模型应用开发中，模型调用只是冰山一角，真正决定系统稳定性、合规性与成本可控的是 **Spring Boot 3 底座** 与 **Redis / MySQL / 向量库 / MQ 中间件协同架构**。本讲拆解 2026 年面试最高频的框架机制、数据一致性铁律与中间件实战方案。

## 1. Spring Boot 3 核心机制与 AI 切面落地

### 1.1 自动装配演进与循环依赖避坑

- **自动装配（Spring Boot 3.x）**：彻底移除了旧版 `META-INF/spring.factories` 中 `EnableAutoConfiguration` 的加载方式，统一改为读取 `META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports` 文件。Spring AI、LangChain4j Starter 均通过 `@AutoConfiguration` 配合 `@ConditionalOnClass`、`@ConditionalOnMissingBean` 按需注入 `ChatClient`、`VectorStore` 等核心 Bean；业务方自定义覆盖时只需声明同类型 Bean 即可平滑替换默认实现。
- **Bean 生命周期与循环依赖**：核心阶段为「实例化 -> 属性填充 -> `BeanNameAware` 等回调 -> `BeanPostProcessor` 前置 -> `@PostConstruct` / `InitializingBean` -> `BeanPostProcessor` 后置（AOP 代理在此生成）-> 销毁」。Spring 通过三级缓存（`singletonObjects`、`earlySingletonObjects`、`singletonFactories`）解决 Setter/字段注入的循环依赖，但 **Spring Boot 3 默认关闭循环依赖（`spring.main.allow-circular-references=false`）**，构造器注入更是天然无法靠三级缓存解决。在 AI 项目中常见 `AgentOrchestrator` 与 `ToolRegistry` 互相引用，正确解法是 **事件解耦（`ApplicationEventPublisher`）**、**抽离第三层接口** 或仅在局部使用 `@Lazy`，绝不靠开启全局开关掩盖设计缺陷。

```java
// 自定义公司级 AI SDK Starter 自动装配类（需注册到 AutoConfiguration.imports）
@AutoConfiguration
@EnableConfigurationProperties(AiGatewayProperties.class)
@ConditionalOnClass(RestClient.class)
public class AiGatewayAutoConfiguration {

    @Bean
    @ConditionalOnMissingBean
    public LlmClient llmClient(RestClient.Builder builder, AiGatewayProperties props) {
        return new DefaultLlmClient(builder.baseUrl(props.getEndpoint()).build(), props.getApiKey());
    }
}
```

### 1.2 AOP 切面落地：审计日志、PII 脱敏与 Token 计量

企业级 AI 网关要求所有模型调用必须具备 **敏感信息（PII）脱敏、完整审计留痕与精准 Token 计量**。在非流式调用中可直接用 `@Around` 环绕通知；**高频避坑点**：如果方法是 WebFlux 流式返回 `Flux<ChatChunk>`，AOP 环绕通知会在返回 `Flux` 对象时立刻结束，此时流尚未真正消费！必须在切面中通过 `flux.doOnNext(...)` 与 `doFinally(...)` 挂接钩子才能拿到真实的末帧 Token 统计与总耗时。

```java
@Aspect
@Component
public class AiGovernanceAspect {
    private static final Pattern PHONE_MASK = Pattern.compile("(1[3-9]\\d)\\d{4}(\\d{4})");
    private final TokenAuditService auditService;

    public AiGovernanceAspect(TokenAuditService auditService) {
        this.auditService = auditService;
    }

    @Around("@annotation(aiAudited)")
    public Object auditAndDesensitize(ProceedingJoinPoint pjp, AiAudited aiAudited) throws Throwable {
        long startNs = System.nanoTime();
        Object[] args = pjp.getArgs();
        // 1. 入参 PII 脱敏（手机号、身份证号等，防止敏感数据外泄给公有云模型）
        for (Object arg : args) {
            if (arg instanceof AiChatRequest req) {
                String masked = PHONE_MASK.matcher(req.getPrompt()).replaceAll("$1****$2");
                req.setPrompt(masked);
            }
        }

        Object result = pjp.proceed(args);
        // 2. 流式场景：不能在此处直接记录耗时，需装饰 Flux 在流结束时上报
        if (result instanceof Flux<?> flux) {
            AtomicInteger outputTokens = new AtomicInteger(0);
            return flux.doOnNext(chunk -> {
                        if (chunk instanceof AiStreamChunk c && c.usage() != null) {
                            outputTokens.set(c.usage().totalTokens());
                        }
                    })
                    .doFinally(signal -> auditService.recordAsync(
                            aiAudited.scene(), outputTokens.get(),
                            (System.nanoTime() - startNs) / 1_000_000, signal.name()));
        }
        // 3. 同步场景：直接记录审计与 Token 消耗
        if (result instanceof AiChatResponse resp) {
            auditService.recordAsync(aiAudited.scene(), resp.totalTokens(),
                    (System.nanoTime() - startNs) / 1_000_000, "SYNC_OK");
        }
        return result;
    }
}
```

## 2. Redis 在大模型应用中的 4 大实战场景

### 2.1 多轮对话滑动窗口（List + TTL）

为控制上下文 Token 成本并保证毫秒级读取，热会话记忆通常存于 Redis：用 `RPUSH` 追加单轮 JSON 消息，紧接着 `LTRIM key -20 -1` 仅保留最近 10 轮（20 条消息），并用 `EXPIRE key 7200` 刷新滑动过期时间；超期或更早的历史归档至 MySQL 或压缩为摘要。若需按时间戳精确区间裁剪，则可换用 `ZSet`（`ZADD` + `ZREMRANGEBYRANK`）。

```java
@Service
public class ConversationMemoryService {
    private static final int MAX_MESSAGES = 20;
    private final StringRedisTemplate redisTemplate;

    public ConversationMemoryService(StringRedisTemplate redisTemplate) {
        this.redisTemplate = redisTemplate;
    }

    public void appendMessage(String sessionId, String role, String content) {
        String key = "ai:chat:mem:" + sessionId;
        String payload = "{\"role\":\"" + role + "\",\"content\":" + JsonUtil.quote(content) + "}";
        redisTemplate.opsForList().rightPush(key, payload);
        redisTemplate.opsForList().trim(key, -MAX_MESSAGES, -1);
        redisTemplate.expire(key, Duration.ofHours(2));
    }
}
```

### 2.2 语义缓存（Semantic Cache）

传统 KV 缓存要求 Key 完全一致，但用户提问“怎么报销差旅费”和“出差费用如何报销”语义相同。借助 Redis Stack（RediSearch 向量索引），先将用户 Query 转为 Embedding，检索 Top-1 相似度大于阈值（如 `0.95`）的缓存答案直接返回，可将高频 FAQ 延迟从 3 秒降至 30 毫秒。**避坑要点**：缓存键/过滤标签必须绑定 `tenantId + modelVersion + promptVersion`，且对包含“今天/实时/我的订单”等时效性或个性化意图跳过语义缓存。

### 2.3 基于 Lua 令牌桶的按用户 / Token 双维度限流

普通接口只按 QPS 限流，但 AI 接口一次 100 Token 请求和一次 32K Token 请求的算力成本相差数百倍。生产中必须采用 **Redis + Lua 令牌桶** 实现原子化的 **RPM（每分钟请求数）+ TPM（每分钟 Token 预算）双维度限流**——请求前按预估 Token 预扣，流结束后若实际消耗少于预估则异步返还差额。

```lua
-- KEYS[1]: 限流键 tpm:user:{uid}
-- ARGV[1]: 桶容量(max_tokens)  ARGV[2]: 每毫秒补充速率(refill_per_ms)
-- ARGV[3]: 当前毫秒时间戳(now) ARGV[4]: 本次预扣 Token 数(cost)
local data = redis.call('HMGET', KEYS[1], 'tokens', 'ts')
local tokens = tonumber(data[1]) or tonumber(ARGV[1])
local last_ts = tonumber(data[2]) or tonumber(ARGV[3])
local now = tonumber(ARGV[3])
local cost = tonumber(ARGV[4])

local delta = math.max(0, now - last_ts)
tokens = math.min(tonumber(ARGV[1]), tokens + delta * tonumber(ARGV[2]))

if tokens < cost then
    return 0
end

tokens = tokens - cost
redis.call('HMSET', KEYS[1], 'tokens', tokens, 'ts', now)
redis.call('PEXPIRE', KEYS[1], 120000)
return 1
```

### 2.4 分布式锁防 Agent 工具重复执行（幂等控制）

Agent 发生网络超时重试或模型幻觉重复输出同一 `tool_call`（如发起退款、创建工单）时，必须做双层幂等防护：入口层以 `lock:tool:{sessionId}:{toolCallId}` 为 Key，通过 Redisson `RLock`（开启 Watchdog 防锁提前过期）加锁；存储层在业务表建立 `(session_id, tool_call_id)` 唯一索引作为最终防线。

```sql
CREATE TABLE ai_tool_execution_log (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    session_id VARCHAR(64) NOT NULL,
    tool_call_id VARCHAR(64) NOT NULL,
    tool_name VARCHAR(64) NOT NULL,
    status VARCHAR(16) NOT NULL COMMENT 'RUNNING/SUCCESS/FAILED',
    result_json JSON,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_session_tool_call (session_id, tool_call_id)
);
```

## 3. MySQL + 向量库选型与事务边界铁律

### 3.1 主流向量库选型对比

| 选型方案 | 核心定位 | 混合检索（向量+全文） | 标量过滤性能 | 运维成本与适用场景 |
| :--- | :--- | :--- | :--- | :--- |
| **pgvector (PostgreSQL)** | 关系库扩展 | 强（原生 SQL + `tsvector`） | 极佳（与业务表同库 Join） | 低；千万级以下、强事务一致性与多租户权限过滤首选 |
| **Milvus** | 专用分布式向量库 | 支持（稀疏+稠密向量） | 强（Partition Key / 标量索引） | 较高（依赖 etcd/MinIO）；亿级向量、高并发专业检索首选 |
| **Elasticsearch 8+** | 搜索引擎 + HNSW | 极强（原生 BM25 + 向量 RRF） | 极佳（倒排索引过滤） | 中等；已有 ES 集群、重度依赖关键词+向量混合 RAG 首选 |
| **Redis Stack** | 内存向量索引 | 支持（RediSearch） | 极快（纯内存） | 内存成本高；百万级热数据、语义缓存与 Agent 短期记忆首选 |

### 3.2 事务边界铁律：严禁在 `@Transactional` 内调用 LLM

这是 Java AI 面试的“一票否决题”：**绝对禁止在数据库 `@Transactional` 事务内发起耗时 5~30 秒的 LLM HTTP 请求！**

- **灾难后果**：长事务会持续占用 HikariCP 数据库连接（默认仅 10~20 个），极低并发即可把连接池打满导致全站雪崩；同时持有行锁/间隙锁引发大面积锁等待，且活跃长事务阻止 InnoDB Purge 线程清理历史版本，导致 Undo Log 暴涨与主从同步延迟。
- **正确架构**：拆分为 **短事务本地落库 + 状态机 + 事务提交后异步执行 + 定时补偿**。

```mermaid
flowchart LR
    A["1. 本地短事务: 落库任务状态 PENDING"] --> B["2. 事务提交释放 DB 连接"]
    B --> C["3. 异步调用 LLM (耗时 10s, 无 DB 锁)"]
    C -->|"成功"| D["4. 短事务更新为 DONE + 写结果与 Token"]
    C -->|"超时/异常"| E["5. 更新为 FAILED 或由定时对账任务扫描重试"]
```

```java
@Service
public class AiTaskExecutionService {
    private final AiTaskMapper taskMapper;
    private final LlmClient llmClient;
    private final TransactionTemplate txTemplate;

    public AiTaskExecutionService(AiTaskMapper taskMapper, LlmClient llmClient,
                                  TransactionTemplate txTemplate) {
        this.taskMapper = taskMapper;
        this.llmClient = llmClient;
        this.txTemplate = txTemplate;
    }

    public AiTaskResult executeSafely(Long userId, String prompt) {
        // 阶段 1：编程式短事务落库，毫秒级提交并释放数据库连接
        Long taskId = txTemplate.execute(status -> {
            AiTaskEntity task = AiTaskEntity.pending(userId, prompt);
            taskMapper.insert(task);
            return task.getId();
        });

        // 阶段 2：事务外发起耗时的 LLM 网络调用
        LlmOutput output;
        try {
            output = llmClient.invoke(prompt);
        } catch (Exception ex) {
            txTemplate.executeWithoutResult(s -> taskMapper.markFailed(taskId, ex.getMessage()));
            throw ex;
        }

        // 阶段 3：CAS 状态机短事务落库结果（防并发重复更新）
        txTemplate.executeWithoutResult(status ->
                taskMapper.markDoneWithCas(taskId, output.content(), output.totalTokens()));
        return new AiTaskResult(taskId, output.content());
    }
}
```

CAS 状态机更新 SQL 示例（确保只有处于 `PENDING` 的任务才允许流转为终态）：

```sql
UPDATE ai_generation_task
SET status = 'DONE',
    result_text = #{content},
    total_tokens = #{tokens},
    updated_at = NOW()
WHERE id = #{taskId}
  AND status = 'PENDING';
```

## 4. Kafka / RocketMQ 异步解耦：文档入库与离线评测

知识库上传 100 页 PDF 后，若在 HTTP 请求内同步完成「OCR/文本解析 -> 语义切块 -> 批量调用 Embedding -> 写入向量库」，不仅极易 504 超时，还会拖垮在线对话节点。生产级标准链路基于 MQ 削峰解耦：

```mermaid
flowchart LR
    U["用户上传文档至 OSS"] --> DB["MySQL 写入 doc 状态 PARSING"]
    DB --> MQ["投递 MQ 消息 (docId + version)"]
    MQ --> W["独立解析 Worker 消费"]
    W -->|"幂等校验 + 切块 + Embedding"| VDB["批量写入向量库"]
    VDB --> OK["更新 MySQL 状态 READY"]
    W -->|"超过 3 次指数退避重试失败"| DLQ["转入死信队列 (DLQ) + 告警人工介入"]
```

- **离线评测削峰**：模型版本升级前需跑 5000 条评测集（LLM-as-a-Judge），通过 MQ 分片投递并由消费者按恒定速率（配合令牌桶）拉取评测，避免打爆生产推理算力。
- **消费幂等设计**：MQ 至少投递一次（At-Least-Once），重复消费同一文档会导致向量库出现重复切片。解法：按 `hash(docId + version + chunkIndex)` 生成确定性向量主键（Upsert 覆盖写入），并在 MySQL 维护文档版本号与状态机流转。
- **死信与重试**：区分 **可重试异常**（如 Embedding API 429 限流、网络抖动，走 RocketMQ 延迟级别或 Kafka 重试主题指数退避）与 **不可重试异常**（如加密 PDF、文件损坏，直接标为 `FAILED` 并记录原因，避免毒丸消息阻塞分区）。

## 5. 面试官高频连环追问（普通答法 vs 高分答法）

### 追问 1：用 AOP 统计大模型 Token 消耗时，上线后发现流式接口的耗时全是 5 毫秒且 Token 数为 0，原因是什么？
- **普通答法**：可能是 AOP 切点表达式没匹配上，或者动态代理同类内部调用失效了。
- **高分答法**：核心原因是 **响应式流（`Flux`）的惰性执行特性**。`@Around` 中的 `pjp.proceed()` 只是构造并返回了 `Flux` 流水线对象，真正的数据拉取发生在 Netty 订阅之后，所以切面立刻走完记录了 5ms 假耗时。正确做法是在切面中判断返回值类型，若是 `Flux` 则通过 `doOnNext` 捕获末帧 `usage` 字段，并在 `doFinally` 中触发异步审计落库，同时开启上游 `stream_options.include_usage=true` 确保流式末包携带精确 Token 数。

### 追问 2：你们项目的语义缓存怎么设计？遇到“今天北京天气”或者不同租户问同一个问题怎么防串数据？
- **普通答法**：把问题做 Embedding 存 Redis，下次查相似度大于 0.9 就返回缓存，加个 10 分钟过期时间。
- **高分答法**：语义缓存最怕“误命中”和“数据越权”。生产设计需四层防护：一、**强隔离前置过滤**，在向量检索的 Pre-filter 中强制加上 `tenantId`、`roleScope`、`modelVersion`、`promptVersion`；二、**高阈值 + 意图旁路**，阈值通常设为 0.95+，并由轻量意图路由跳过实时查询、工具调用和含指代词的多轮追问；三、**版本失效机制**，知识库更新时递增 `kbVersion` 实现逻辑秒级失效；四、**兜底异步校验**，对高价值业务定期抽检缓存命中准确率。

### 追问 3：为什么你们用 `TransactionTemplate` 而不是直接在 Service 方法上加 `@Transactional`？
- **普通答法**：`@Transactional` 容易因为同类调用或异常类型不对导致失效，`TransactionTemplate` 更稳。
- **高分答法**：除规避代理失效外，在 AI 应用中更关键的是 **精确收敛事务粒度**。一个完整的 AI 编排方法往往包含「鉴权校验 -> 查库 -> 调 LLM（10s）-> 写库 -> 发 MQ」，注解式 `@Transactional` 极易把外部 RPC/LLM 耗时裹进事务，瞬间打满 HikariCP 连接池并引发 Undo Log 膨胀。采用 `TransactionTemplate` 显式划定毫秒级短事务边界，配合 `PENDING -> DONE/FAILED` 状态机与 CAS 更新，才能兼顾并发吞吐与数据一致性。

### 追问 4：企业已有 MySQL 和 ES，做 RAG 知识库一定要再单独引入 Milvus 吗？
- **普通答法**：Milvus 是专业向量库性能最好，大厂都在用，建议直接上 Milvus。
- **高分答法**：架构选型应以数据规模和运维成本为先，切忌过度设计。如果知识库切片在千万级以内且重度依赖 **BM25 关键词 + 向量混合检索**，直接复用现有 **Elasticsearch 8+**（或业务库迁至 PostgreSQL + **pgvector**）能省去双写同步一致性难题与一套分布式中间件的运维成本；只有当向量规模达到数千万至亿级、多模态高频检索、且对召回延迟和水平扩缩容有极致要求时，引入 **Milvus** 才具备明确 ROI。

### 追问 5：文档解析任务通过 MQ 异步入库，如果消费者写完向量库后宕机，MySQL 状态还没改过来怎么办？
- **普通答法**：用分布式事务 Seata 把 MySQL 和向量库包起来，保证同时成功或同时回滚。
- **高分答法**：向量库不支持标准两阶段事务协议，强上分布式事务既不可行也严重拖慢吞吐。标准解法是 **幂等 Upsert + 最终一致性补偿**：每个切片使用确定性 ID（`hash(docId + version + chunkIndex)`）写入向量库，消费者宕机后 MQ 重新投递，再次执行会覆盖写入相同切片而不会产生脏重复；同时在最后一步通过 CAS 更新 MySQL 状态为 `READY`，并辅以定时任务扫描超时卡在 `PARSING` 状态的文档自动重新触发解析。

## 6. 本讲速记卡

- **Spring Boot 3 底座**：`AutoConfiguration.imports` 自动装配；默认禁用循环依赖，用事件或接口解耦；流式 AOP 必须通过 `Flux.doOnNext/doFinally` 统计真实耗时与 Token。
- **Redis 四件套**：`List`+`LTRIM`+`TTL` 管热会话、语义缓存严控租户隔离与意图旁路、Lua 令牌桶管 RPM+TPM 双限流、分布式锁 + DB 唯一键防 Agent 工具重复执行。
- **数据库与向量库**：中小规模混合检索优先复用 ES 8+ / pgvector，亿级再上 Milvus；**严禁 `@Transactional` 内调 LLM**，必须拆分为短事务 + 状态机 + 异步补偿。
- **MQ 异步解耦**：大文档解析与离线评测全走 MQ 削峰，确定性主键 Upsert 保消费幂等，区分可重试与不可重试异常并配置死信队列兜底。
