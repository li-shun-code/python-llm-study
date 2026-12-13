---
title: 第 03 讲：Spring AI、LangChain4j 与 Spring AI Alibaba 深度对比
order: 3
---

# 第 03 讲：Spring AI、LangChain4j 与 Spring AI Alibaba 深度对比

> **面试定位**：2026 年 Java 大模型应用岗的必考架构题。面试官不再只问“会不会调 OpenAI 接口”，而是考察你是否理解主流框架的底层抽象、拦截器扩展机制、多模型治理，以及在企业真实项目中如何做技术选型与 Java + Python 混合架构落地。

---

## 一、2026 Java AI 三大框架横向对比

在 Java 生态中，大模型应用开发已形成 **Spring AI**、**LangChain4j** 与 **Spring AI Alibaba** 三足鼎立的格局。面试时建议按“定位、API 风格、国产适配、编排能力、MCP 支持、选型建议”六个维度结构化作答：

| 对比维度 | Spring AI (1.0+/1.1+) | LangChain4j (1.x) | Spring AI Alibaba |
| :--- | :--- | :--- | :--- |
| **核心定位** | Spring 官方 AI 基础设施标准层，主打企业级标准化与可观测性 | 独立于框架的 Java AI 全栈工具箱，灵感源自 Python LangChain | 阿里基于 Spring AI 扩展的企业级 Agent 框架，深度整合阿里云生态 |
| **API 风格** | `ChatClient` Fluent 链式风格，高度贴合 `RestClient` / `WebClient` | `AiServices` 动态代理声明式接口 + 低阶 `ChatModel` API | 兼容 Spring AI `ChatClient`，额外提供 Graph 工作流编排 API |
| **国产模型适配** | 通过 OpenAI 兼容协议接入 DeepSeek/通义/智谱，原生适配偏少 | 内置 Qwen、Zhipu、DeepSeek、Ollama 等独立 Starter，开箱即用 | **最强**，原生深度适配 DashScope（通义千问/百炼）及国产推理服务 |
| **Agent / Graph 编排** | 偏基础工具调用与简单路由，复杂多智能体需自行封装状态机 | 内置较完善的 Agent/RAG/Memory 组件，社区编排插件丰富 | **核心优势**：内置 `StateGraph` 多智能体有向图编排，对标 LangGraph |
| **MCP 协议支持** | 官方原生提供 MCP Client / Server Boot Starter（Stdio/SSE/Streamable HTTP） | 提供 `langchain4j-mcp` 模块，支持动态发现与工具注入 | 全面兼容 Spring AI MCP，并集成 Nacos MCP Registry 实现分布式服务发现 |
| **生态与治理** | 无缝集成 Micrometer、OpenTelemetry、Spring Security、Spring Boot | 轻量零强依赖，可跑在 Quarkus、Micronaut、纯 Java 或 Spring 中 | 深度集成 Nacos（Prompt/模型动态配置）、Higress AI 网关与 ARMS 监控 |
| **选型建议** | 强 Spring Boot 团队、出海/通用 OpenAI 协议、重可观测性与规范 | 非 Spring 技术栈、快速 POC 验证、需要声明式极简编码与丰富组件 | 国内政企/电商/阿里云体系、需要复杂 Multi-Agent 工作流与治理能力 |

> **选型一句话总结**：**底座规范看 Spring AI，声明式开发与快速落地看 LangChain4j，国内复杂 Multi-Agent 与微服务治理看 Spring AI Alibaba。**

---

## 二、Spring AI 核心架构与源码级考点

### 2.1 `ChatClient` Fluent API 与底层抽象

Spring AI 遵循 Spring 一贯的“门面 + 适配器”设计：`ChatModel` 屏蔽不同厂商的 HTTP 协议差异，而 `ChatClient` 则是面向业务开发者的流式门面，内部通过 `ChatClientRequest` 和 `ChatClientResponse` 贯穿整条调用链。

```java
@Service
public class ContractReviewService {

    private final ChatClient chatClient;

    public ContractReviewService(ChatClient.Builder builder,
                                 ChatMemory chatMemory,
                                 VectorStore vectorStore,
                                 PiiAndTokenAuditAdvisor auditAdvisor,
                                 OrderQueryTools orderTools) {
        this.chatClient = builder
            .defaultSystem("你是资深企业法务与订单合规助手，回答必须严谨、简洁。")
            .defaultAdvisors(
                auditAdvisor,
                MessageChatMemoryAdvisor.builder(chatMemory).build(),
                QuestionAnswerAdvisor.builder(vectorStore).build()
            )
            .defaultTools(orderTools)
            .build();
    }

    public String ask(String conversationId, String question) {
        return chatClient.prompt()
            .user(question)
            .advisors(spec -> spec.param(ChatMemory.CONVERSATION_ID, conversationId))
            .call()
            .content();
    }
}
```

### 2.2 `CallAdvisor` / `StreamAdvisor` 责任链拦截器机制

这是 Spring AI 源码级**最高频考点**。Spring AI 借鉴了 Servlet Filter / Spring AOP 思想，设计了 `Advisor` 责任链（同步实现 `CallAdvisor`，流式实现 `StreamAdvisor`）：

- **执行顺序**：通过 `getOrder()` 控制优先级，数值越小越靠外层（请求先进入，响应后离开，呈洋葱模型）。
- **核心内置 Advisor**：
  1. `MessageChatMemoryAdvisor`：请求前根据 `conversationId` 加载历史对话拼装进 `Prompt`，响应后异步/同步写回记忆存储（Redis/JDBC）。
  2. `QuestionAnswerAdvisor`：请求前用 `userText` 检索 `VectorStore`，将召回文档注入 System/User 上下文，实现开箱即用的 RAG。
  3. `SafeGuardAdvisor`：敏感词前置拦截，命中直接短路返回，不消耗大模型 Token。

**面试手写题：自定义 PII 脱敏 + Token 统计双模式 Advisor**

```java
@Component
public class PiiAndTokenAuditAdvisor implements CallAdvisor, StreamAdvisor {

    private static final Pattern PHONE_PATTERN = Pattern.compile("1[3-9]\\d{9}");
    private static final Pattern ID_CARD_PATTERN = Pattern.compile("\\d{17}[\\dXx]");
    private final MeterRegistry meterRegistry;

    public PiiAndTokenAuditAdvisor(MeterRegistry meterRegistry) {
        this.meterRegistry = meterRegistry;
    }

    @Override
    public String getName() {
        return "PiiAndTokenAuditAdvisor";
    }

    @Override
    public int getOrder() {
        return Ordered.HIGHEST_PRECEDENCE + 10; // 置于外层，优先脱敏
    }

    @Override
    public ChatClientResponse adviseCall(ChatClientRequest request, CallAdvisorChain chain) {
        ChatClientRequest sanitized = maskPii(request);
        ChatClientResponse response = chain.nextCall(sanitized);
        recordTokenUsage(response);
        return response;
    }

    @Override
    public Flux<ChatClientResponse> adviseStream(ChatClientRequest request, StreamAdvisorChain chain) {
        ChatClientRequest sanitized = maskPii(request);
        return chain.nextStream(sanitized)
            .doOnNext(this::recordTokenUsage);
    }

    private ChatClientRequest maskPii(ChatClientRequest request) {
        var maskedMessages = request.prompt().getInstructions().stream()
            .map(msg -> {
                if (msg instanceof UserMessage userMsg) {
                    String safeText = PHONE_PATTERN.matcher(userMsg.getText()).replaceAll("[PHONE]");
                    safeText = ID_CARD_PATTERN.matcher(safeText).replaceAll("[ID_CARD]");
                    return new UserMessage(safeText);
                }
                return msg;
            })
            .toList();
        return request.mutate()
            .prompt(new Prompt(maskedMessages, request.prompt().getOptions()))
            .build();
    }

    private void recordTokenUsage(ChatClientResponse response) {
        var chatResp = response.chatResponse();
        if (chatResp != null && chatResp.getMetadata() != null
                && chatResp.getMetadata().getUsage() != null) {
            var usage = chatResp.getMetadata().getUsage();
            if (usage.getTotalTokens() != null && usage.getTotalTokens() > 0) {
                meterRegistry.counter("llm.tokens.prompt").increment(usage.getPromptTokens());
                meterRegistry.counter("llm.tokens.completion").increment(usage.getCompletionTokens());
            }
        }
    }
}
```

> **流式坑点提示**：OpenAI / DeepSeek 等流式接口默认不在最后一个 Chunk 返回 `usage`，必须在 `application.yml` 中开启 `stream-usage: true`，否则 `adviseStream` 中统计到的 Token 为 0。

### 2.3 `BeanOutputConverter` 强类型结构化输出与 `@Tool` 工具注册

1. **强类型结构化输出**：Spring AI 通过 `BeanOutputConverter<T>` 将 Java 21 `record` 自动转为 JSON Schema 注入提示词（或配合模型原生 `response_format: json_schema`），再通过 Jackson 反序列化为强类型对象，彻底告别正则抠 JSON。
2. **`@Tool` 工具注册**：在 Spring Bean 方法上标注 `@Tool` 与 `@ToolParam`，框架自动生成 Function Calling 的 JSON Schema 并在模型返回 `tool_calls` 时通过反射执行本地方法、将结果回传模型完成多轮闭环。

```java
public record TicketTriageResult(
    String category,
    int priority,
    boolean needHumanEscalation,
    String summary
) {}

@Component
public class OrderQueryTools {

    @Tool(description = "根据订单号查询订单实时物流与支付状态")
    public String queryOrderStatus(
            @ToolParam(description = "18位纯数字订单号") String orderNo) {
        // 实际场景应做权限校验与只读限流
        return """
               {"orderNo":"%s","status":"SHIPPED","carrier":"SF","updatedAt":"2026-12-12 18:30"}
               """.formatted(orderNo);
    }
}

// 强类型输出调用示例
TicketTriageResult result = chatClient.prompt()
    .user("用户反馈订单 202612120001889922 扣款两次且无法退款，请工单定级")
    .call()
    .entity(TicketTriageResult.class); // 底层自动委托给 BeanOutputConverter
```

---

## 三、LangChain4j 核心机制与取舍话术

### 3.1 `AiServices` 动态代理声明式开发

LangChain4j 最受 Java 开发者欢迎的设计是 `AiServices`——风格酷似 **MyBatis Mapper / OpenFeign**：开发者只需定义接口和注解，框架在运行期通过 **JDK 动态代理** 自动织入提示词模板、上下文记忆（`ChatMemory`）、RAG 检索器（`ContentRetriever`）、工具调用与 JSON 结构化反序列化。

```java
public interface SupportAssistant {

    @SystemMessage("""
        你是企业技术支持专家。仅根据检索到的知识库文档回答，
        如果知识库无相关内容，请直接说明“当前知识库未收录该问题”。
        当前日期：{{current_date}}
        """)
    @UserMessage("客户提问：{{question}}")
    TicketTriageResult handleTicket(@MemoryId String userId,
                                    @V("question") String question);
}

// 声明式装配（Java 21）
SupportAssistant assistant = AiServices.builder(SupportAssistant.class)
    .chatModel(chatModel)
    .chatMemoryProvider(memoryId -> MessageWindowChatMemory.builder()
        .id(memoryId)
        .maxMessages(20)
        .chatMemoryStore(redisChatMemoryStore)
        .build())
    .contentRetriever(EmbeddingStoreContentRetriever.builder()
        .embeddingStore(milvusEmbeddingStore)
        .embeddingModel(bgeEmbeddingModel)
        .maxResults(5)
        .minScore(0.72)
        .build())
    .tools(new OrderQueryTools())
    .build();
```

### 3.2 核心组件剖析与选型取舍话术

- **`ChatMemory` 两种淘汰策略**：`MessageWindowChatMemory` 按最近 N 条消息截断（实现简单、延迟低）；`TokenWindowChatMemory` 按精准 Token 上限截断（防超上下文窗口，需配套 `Tokenizer` 计算）。生产环境必须自定义 `ChatMemoryStore` 持久化到 Redis/MySQL，避免重启丢记忆。
- **`ContentRetriever` 可插拔检索链**：支持封装向量检索、BM25 全文检索、甚至通过 `DefaultRetrievalAugmentor` 组合 `QueryTransformer`（改写）与 `ContentAggregator`（RRF 融合 + Rerank）。
- **面试标准取舍话术**：
  > “在我们团队的选型评审中，如果项目是标准 Spring Boot 微服务架构，且强依赖统一可观测性（Micrometer/OTel）、网关鉴权和官方长期维护，我会优先用 **Spring AI**（国内复杂 Multi-Agent 编排叠加 **Spring AI Alibaba** 的 `StateGraph`）；如果是独立工具服务、非 Spring 框架，或者团队希望用类似 Feign 的极简声明式接口快速迭代 RAG/Agent 原型，我会选择 **LangChain4j**。两者在底层都支持 OpenAI 兼容协议和 MCP，核心业务 Prompt、工具逻辑与向量库 Schema 应该抽离在框架之外，降低迁移成本。”

---

## 四、Java + Python 混合架构怎么设计（高频必考题）

在真实企业级大模型落地中，**纯 Java** 或 **纯 Python** 往往都不是最优解，90% 的中大型项目采用 **Java + Python 异构协同架构**，核心原则是：**控制面与业务面归 Java，算法面与 GPU 推理面归 Python**。

```mermaid
flowchart LR
    Client["Web / App / 企微客户端"] --> Gateway["Java AI 业务网关 (鉴权/限流/计费)"]
    Gateway --> Core["Java 核心编排服务 (Spring AI / StateGraph)"]
    Core -->|"HTTP/SSE 流式"| LLM["大模型服务 (DeepSeek / Qwen / vLLM)"]
    Core -->|"gRPC 同步低延迟"| PyInfer["Python 算法推理服务 (Embedding / Rerank)"]
    Core -->|"MQ 异步解耦 (Kafka/RocketMQ)"| PyDoc["Python 文档解析 Worker (MinerU / OCR / 表格提取)"]
    PyDoc -->|"写入清洗后切片"| VecDB["向量与全文引擎 (Milvus / ES / PGVector)"]
    Core -->|"混合检索 + ACL 过滤"| VecDB
    Core -->|"持久化会话/账单/审计"| DB["MySQL + Redis"]
    PyEval["Python 离线评测流水线 (RAGAS / DeepEval)"] -.->|"定时抽样回归"| DB
```

### 职责边界与通信协议选型

1. **Java 侧职责（强工程、高并发、强事务）**：
   - 统一 AI 网关：多租户 RBAC 鉴权、Token 配额限流、费用核算、PII 脱敏审计、SSE 流式输出推送。
   - 业务编排与状态机：基于 Spring AI / Spring AI Alibaba 编排 Tool Calling，对接内部 ERP/CRM/订单 RPC 接口，保障分布式事务与幂等性。
2. **Python 侧职责（强生态、GPU 密集、算法迭代快）**：
   - 非结构化文档工程：PDF 版面分析、OCR、跨页复杂表格还原（MinerU / PaddleOCR / Unstructured）。
   - 小模型推理：BGE-M3 Embedding、BGE-Reranker Cross-Encoder 精排推理（基于 FastAPI + ONNX/vLLM/TEI 部署）。
   - 模型微调与离线评测：LoRA/QLoRA 微调训练、RAGAS / DeepEval 自动化指标回归。
3. **跨语言解耦策略**：
   - **在线强实时链路**（如 Rerank 精排、Embedding 计算）：走 **gRPC (Protobuf)** 或高并发 HTTP/2 连接池，严格配置超时（如 300ms~800ms）与熔断降级（Rerank 挂掉自动降级为纯 RRF 排序）。
   - **离线重计算链路**（如大 PDF 解析、批量向量化、评测任务）：走 **MQ（RocketMQ / Kafka）** 异步削峰填谷，Python Worker 消费任务并回调状态，防止大文件 OOM 拖垮在线业务。

---

## 五、面试官高频追问（附标准回答要点）

### 追问 1：Spring AI 的 `CallAdvisor` 链在流式输出（`StreamAdvisor`）场景下，怎么解决 Token 统计不准或中断请求丢账单的问题？
- **要点**：第一，流式接口需显式配置 `stream-usage: true`，在 `Flux` 最后一个携带 `Usage` 的 Chunk 中采集真实 Token；第二，若客户端中途断开 SSE（触发 `doOnCancel`），模型端可能不会下发 `Usage` Chunk，此时需在 `doOnCancel` 回调中将已收到的 `StringBuilder` 文本用本地 Tokenizer（如 `jtokkit`）做兜底估算并落库扣费，避免恶意断连白嫖算力。

### 追问 2：大模型执行 `@Tool` 写操作（如取消订单、发起退款）时，如何防止模型幻觉导致误操作或越权？
- **要点**：第一，**最小权限原则**，工具方法入参绝不信任模型传入的 `userId` 或 `tenantId`，必须从服务端 `SecurityContext` / `ThreadLocal`（虚拟线程可用 `ScopedValue`）透传当前登录态；第二，**人机协同（Human-in-the-Loop）**，写操作工具不直接执行，而是生成“待确认工单/卡片”返回给前端，用户二次点击确认后再走标准业务接口执行，同时加幂等 Token 防止模型重试触发双倍扣款。

### 追问 3：LangChain4j 的 `AiServices` 底层用了动态代理，如果高并发下出现性能瓶颈或需要自定义重试熔断，你怎么排查和治理？
- **要点**：JDK 动态代理本身的反射开销在微秒级，大模型调用瓶颈 99% 在网络 I/O 和模型推理（秒级），因此瓶颈通常来自**阻塞线程池耗尽**而非动态代理。治理手段包括：在 Java 21 下开启虚拟线程（`spring.threads.virtual.enabled=true`）替代平台线程等待 I/O；底层 HTTP 客户端显式配置连接池与读写超时；在外层包裹 Resilience4j 实现按模型维度的熔断、降级路由（如主模型 429/503 自动切换备用渠道）。

### 追问 4：Spring AI Alibaba 的 `StateGraph` 相比普通 `if-else` 代码编排有什么本质优势？
- **要点**：普通代码编排难以处理**循环反思（Reflection）、人机中断恢复（Interrupt/Resume）与断点续传**。`StateGraph` 将多步 Agent 抽象为“节点（Node）+ 条件边（Conditional Edge）+ 全局状态（`OverAllState`）”，每次状态流转都可落盘做 Checkpoint，天然支持“审批挂起 -> 次日人工通过 -> 从断点继续执行”以及流式推送每个节点的思考进度。

### 追问 5：如果老板要求“全栈只用 Java，不引入 Python”，你能落地哪些部分？哪些地方会踩坑？
- **要点**：在线对话、Prompt 管理、Function Calling、MCP、常规向量检索、BM25 混合检索、甚至通过 DJL / ONNX Runtime 加载轻量 Embedding/Rerank 模型都可以纯 Java 落地；真正容易踩坑的是**复杂扫描件/双栏/跨页表格 PDF 解析**（Java 生态的 PDFBox/Tika 版面还原远不如 Python 的 MinerU/PaddleOCR）以及**算法评测与微调生态**。建议如实向老板说明边界：文档解析可用独立容器化的 MinerU HTTP 服务，其余 90% 工程全部用 Java，既控制团队维护成本，又不牺牲核心召回准确率。

---

## 六、本讲速记卡（考前 3 分钟冲刺）

- **框架选型口诀**：Spring AI 拼标准与可观测，LangChain4j 拼声明式与无框架依赖，Spring AI Alibaba 拼国产模型、Nacos/Higress 治理与 `StateGraph` 多智能体编排。
- **Spring AI 必背四件套**：`ChatClient`（门面）、`CallAdvisor/StreamAdvisor`（洋葱模型责任链）、`BeanOutputConverter`（强类型结构化输出）、`@Tool`（工具调用）。
- **LangChain4j 必背三件套**：`AiServices`（JDK 动态代理声明式接口）、`ChatMemory`（消息窗口 vs Token 窗口 + 外部持久化）、`ContentRetriever`（可插拔检索增强）。
- **混合架构黄金法则**：Java 管网关、权限、账单、状态机与业务工具；Python 管 OCR/版面解析、Rerank 推理、微调与离线评测；实时走 gRPC + 熔断降级，离线走 MQ 异步解耦。
- **生产避坑三条线**：流式计费防断连白嫖（`stream-usage` + `doOnCancel` 兜底）、写工具强制上下文鉴权 + 人工确认、Java 21 虚拟线程扛住慢 I/O。
