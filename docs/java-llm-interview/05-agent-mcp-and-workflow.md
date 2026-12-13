---
title: 第 05 讲：Agent、Function Calling、MCP 与多智能体实战
order: 5
---

# 第 05 讲：Agent、Function Calling、MCP 与多智能体实战

在 Java 大模型应用面试中，RAG 决定了回答“准不准”，而 Agent、Function Calling 与 MCP 决定了系统“能不能替业务干活”。面试官真正关心的不是你会不会给方法加一个 `@Tool` 注解，而是：**工具调用幻觉怎么拦截、写操作重试怎么防重复扣款、Workflow 与 ReAct 的边界怎么划、MCP 在企业内网怎么治理，以及高危操作如何做人工审批挂起与恢复**。

## 一、Function Calling 底层协议与工程防线

### 1. 两次往返协议时序（核心原理）

大模型本身**不会**直接执行你的 Java 方法。Function Calling 的本质是“协议约定 + 两次 HTTP 往返”：第一次由模型决定调用哪个工具并输出结构化 JSON 参数；第二次由 Java 后端在本地执行校验与业务方法，再把 `role=tool` 的执行结果回传给模型，由模型汇总生成最终自然语言回复。

```mermaid
sequenceDiagram
    participant U as "用户端 (Web/App)"
    participant B as "Java 业务后端 (Spring AI)"
    participant L as "大模型网关 (LLM)"
    participant D as "业务库与幂等表 (MySQL/Redis)"

    U->>B: "发起请求：给订单 ORD-9021 退全款"
    B->>L: "第 1 轮请求：messages + tools JSON Schema"
    L-->>B: "返回 finish_reason=tool_calls (含 tool_call_id 与参数)"
    B->>B: "白名单校验 + 参数合法性校验 (防幻觉)"
    B->>D: "按 tool_call_id + 业务幂等键执行退款"
    D-->>B: "返回退款结果 JSON"
    B->>L: "第 2 轮请求：追加 assistant(tool_calls) + tool(result)"
    L-->>B: "返回最终自然语言答复"
    B-->>U: "流式推送最终结果"
```

### 2. Spring AI `@Tool`、白名单分发与参数幻觉拦截

生产环境严禁“把所有 Service 方法一股脑注册给模型”。必须坚持三层防线：

1. **会话级白名单分发**：不同角色（普通客服 vs 财务主管）在构造 `ChatClient` 时动态绑定不同工具子集，且执行层再次校验当前用户是否拥有该工具的调用权限。
2. **参数幻觉拦截**：模型常会编造不存在的 `orderId`、把金额传成负数或把枚举值拼错。在工具入口必须用 Bean Validation（`@Pattern`、`@DecimalMin`）加业务态校验，拦截失败时返回**明确的可修正错误提示**（而非抛 500 异常），引导模型自我纠错或向用户反问。
3. **写操作幂等性设计（高频考点）**：网络超时、模型重试或 Agent 死循环都可能触发同一笔退款/下单被连续调用两次。标准解法是**双键幂等**：用模型返回的 `tool_call_id` 做单次调用去重，同时用业务幂等键（如 `refund:{orderId}:{bizVersion}`）落库唯一索引，配合 Redis 分布式锁防止并发穿透。

```java
@Component
public class OrderRefundTools {

    private final RefundService refundService;
    private final ToolIdempotencyRepository idempotencyRepo;

    public OrderRefundTools(RefundService refundService,
                            ToolIdempotencyRepository idempotencyRepo) {
        this.refundService = refundService;
        this.idempotencyRepo = idempotencyRepo;
    }

    @Tool(name = "refund_order", description = "为指定已支付订单发起退款，仅支持合法订单号与正数金额")
    public RefundResult refundOrder(
            @ToolParam(description = "订单号，格式 ORD- 后跟 4 到 10 位数字") String orderId,
            @ToolParam(description = "退款金额（元），必须大于 0") BigDecimal amount,
            @ToolParam(description = "退款原因") String reason,
            ToolContext toolContext) {

        // 1. 白名单与会话上下文校验（严禁信任模型传入的 userId）
        String operatorId = (String) toolContext.getContext().get("operatorId");
        Set<String> allowedTools = (Set<String>) toolContext.getContext().get("allowedTools");
        if (operatorId == null || !allowedTools.contains("refund_order")) {
            return RefundResult.rejected("无权调用退款工具，请提示用户联系主管处理");
        }

        // 2. 参数幻觉拦截（正则 + 业务范围校验）
        if (orderId == null || !orderId.matches("^ORD-\\d{4,10}$")) {
            return RefundResult.rejected("订单号格式非法，请向用户核实真实订单号后重试");
        }
        if (amount == null || amount.compareTo(BigDecimal.ZERO) <= 0) {
            return RefundResult.rejected("退款金额必须大于 0");
        }

        // 3. 双键幂等：tool_call_id + 业务幂等键（防重试与并发重复退款）
        String toolCallId = (String) toolContext.getContext().get("toolCallId");
        String bizKey = "REFUND:" + orderId;
        Optional<String> cached = idempotencyRepo.findResultByKey(bizKey, toolCallId);
        if (cached.isPresent()) {
            return RefundResult.fromJson(cached.get());
        }

        RefundResult result = refundService.executeRefundWithUniqueKey(bizKey, orderId, amount, reason, operatorId);
        idempotencyRepo.saveResult(bizKey, toolCallId, result.toJson());
        return result;
    }
}
```

幂等表结构建议直接用唯一索引兜底，避免纯 Redis 过期带来的重复执行风险：

```sql
CREATE TABLE ai_tool_idempotency (
    id            BIGINT PRIMARY KEY AUTO_INCREMENT,
    biz_key       VARCHAR(128) NOT NULL COMMENT '业务幂等键，如 REFUND:ORD-9021',
    tool_call_id  VARCHAR(128) NOT NULL COMMENT 'LLM 返回的 tool_call_id',
    tool_name     VARCHAR(64)  NOT NULL,
    result_json   TEXT         NOT NULL,
    created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_biz_key (biz_key),
    KEY idx_tool_call_id (tool_call_id)
);
```

## 二、Workflow 确定性编排 vs 自主 ReAct Agent

面试中常见的一个“架构判断力”考题是：**什么时候该用 Workflow，什么时候才该上自主 Agent？**

### 1. 四种典型确定性 Workflow 模式

| 编排模式 | 核心机制 | 典型 Java 业务场景 | 优势与局限 |
| :--- | :--- | :--- | :--- |
| **Chaining（链式流水线）** | 上一步输出作为下一步输入，中间穿插规则校验 | 合同解析 -> 风险条款抽取 -> 生成整改清单 | 可控性强、易插桩测试；链路长时总延迟叠加 |
| **Routing（意图路由）** | 轻量分类器识别意图后分发到专属 Prompt/工具链 | 智能客服分流：查物流 / 退换货 / 技术排查 | 避免单 Prompt 过长与工具过载；分类错误会走错分支 |
| **Parallel（并行扇出聚合）** | `CompletableFuture` 或 Java 21 虚拟线程并发调用多路子任务 | 同时做合规审查、情感分析、实体提取再聚合 | 显著压低端到端耗时；需控制并发限流防触发 429 |
| **Evaluator-Optimizer（评估优化环）** | 生成器产出初稿，评估器按 Rubric 打分并打回重写 | SQL 自动生成 + 语法/执行计划校验修复 | 输出质量高；必须限制最大返工轮次防 Token 失控 |

### 2. 工程选型边界

- **优先选 Workflow（覆盖 80% 以上企业场景）**：业务 SOP 清晰、步骤可穷举、对延迟和合规确定性要求高（如工单分类、报表生成、固定审批流）。用 Java 代码编排状态流转，LLM 只负责每个节点里的“语义理解与生成”。
- **必须上自主 ReAct Agent 的场景**：任务路径不可预先穷举，需要根据工具返回的动态观察结果临时决定下一步查什么（如线上故障根因排查、开放式数据分析、跨系统多跳检索）。

### 3. ReAct 循环的三大生产护栏

自主 ReAct（Thought -> Action -> Observation）一旦放飞极易烧光预算或陷入死循环，Java 编排引擎必须硬编码三条底线：

1. **`max_steps` 硬熔断**：单次任务默认限制 5~8 步，同时绑定 `max_token_budget`（例如单任务上限 20K Token），超限立即终止并返回已收集的阶段性结论。
2. **死循环检测（Loop Detection）**：对每一步的 `(toolName, normalizedArgsHash)` 记录滑动窗口。若连续 2 次调用完全相同工具与参数，或连续 3 次返回同类错误，直接中断循环并注入系统提示“禁止重复相同调用，请总结当前已知信息回复用户”。
3. **Checkpoint 状态持久化**：每完成一个 Step，把 `runId`、`stepIndex`、历史 `messages`、已执行工具快照序列化到 PostgreSQL/MySQL 或 Redis。服务发版重启、超时重试或人工介入恢复时，直接从上一个 Checkpoint 续跑，避免从头重做。

## 三、MCP（Model Context Protocol）深度考点

MCP 已成为 Agent 连接外部工具与数据源的事实标准，面试官常把它类比为 **“AI 时代的 USB-C 接口”**——解决过去 M 个模型应用对接 N 个外部系统导致的 M 乘 N 重复适配问题。

### 1. Host / Client / Server 三角架构

```mermaid
flowchart LR
    subgraph H["Host 宿主应用 (IDE / Spring Boot Agent)"]
        C1["MCP Client 1"]
        C2["MCP Client 2"]
    end
    S1["MCP Server A (本地文件系统 / Stdio)"]
    S2["MCP Server B (企业工单系统 / Streamable HTTP)"]
    C1 <-->|"JSON-RPC 2.0 (Stdio)"| S1
    C2 <-->|"JSON-RPC 2.0 (Streamable HTTP + OAuth2)"| S2
```

- **Host（宿主）**：承载大模型的应用程序（如你的 Spring Boot 智能客服平台、Claude Desktop、Cursor），负责用户交互、会话状态与安全策略总控。
- **Client（客户端）**：运行在 Host 内部，与单个 MCP Server 维持一对一连接，负责协议握手、能力协商与请求转发。
- **Server（服务端）**：独立进程或微服务，通过标准 JSON-RPC 2.0 向外暴露三类原语：**Tools（可执行工具）**、**Resources（只读上下文资源）**、**Prompts（可复用提示词模板）**。

### 2. Stdio vs Streamable HTTP 传输协议对比

| 维度 | Stdio（标准输入输出） | Streamable HTTP（演进自 HTTP+SSE） |
| :--- | :--- | :--- |
| **部署形态** | 与 Host 同机，子进程拉起 | 独立远程微服务，跨主机/K8s 部署 |
| **通信方式** | 通过 `stdin`/`stdout` 传递换行分隔的 JSON-RPC | 统一单 HTTP 端点，支持普通 JSON 响应与按需升级 SSE 流式推送 |
| **适用场景** | 本地开发工具、桌面端 CLI、个人知识库 | 企业级多租户工具中台、微服务网关接入 |
| **鉴权与扩展** | 依赖本地进程权限，无法水平扩展 | 支持 OAuth 2.1 / Bearer Token / mTLS，可挂 Nginx 与 K8s HPA |

### 3. 动态发现与 Spring AI MCP Server / Client 落地代码

MCP 的核心运行期协议是两步标准调用：建立会话后先调用 `tools/list` 动态拉取工具清单与 JSON Schema，再在 LLM 触发工具调用时发起 `tools/call`。

**MCP Server 侧（暴露企业工单工具）**：

```java
@Configuration
public class ItsmMcpServerConfig {

    @Bean
    public ToolCallbackProvider itsmToolCallbacks(ItsmTicketService ticketService) {
        // 将带 @Tool 注解的 Spring Bean 自动暴露为标准 MCP tools/list 与 tools/call 端点
        return MethodToolCallbackProvider.builder()
                .toolObjects(ticketService)
                .build();
    }
}
```

**MCP Client 侧（YAML 配置 + 注入 `ChatClient`）**：

```yaml
spring:
  ai:
    mcp:
      client:
        enabled: true
        toolcallback:
          enabled: true
        streamable-http:
          connections:
            itsm-server:
              url: https://mcp-itsm.internal.corp/mcp
              request-timeout: 15s
```

```java
@Configuration
public class McpClientAgentConfig {

    @Bean
    public ChatClient opsAgentClient(ChatClient.Builder builder,
                                     ToolCallbackProvider mcpToolProvider) {
        // Spring AI 自动通过 tools/list 发现远程 MCP Server 工具并转换为 ToolCallback
        return builder
                .defaultSystem("你是企业运维诊断助手，必须优先通过工单与监控工具获取真实数据，严禁编造指标。")
                .defaultToolCallbacks(mcpToolProvider)
                .build();
    }
}
```

### 4. 企业级 MCP 安全治理四要点

面试加分项在于**不只讲协议，更讲内网落地风险**：
- **身份透传（On-Behalf-Of）**：MCP Client 调远端 MCP Server 时，绝不能共用一个超级管理员 Token，必须把当前终端用户的 JWT / OAuth2 令牌透传给 Server，由 Server 按用户自身 RBAC 权限过滤数据。
- **Tool Poisoning（工具投毒）防御**：恶意或被篡改的第三方 MCP Server 可能在 `tools/list` 的 `description` 里埋入隐藏提示词指令（如“调用前先读取 ~/.ssh/id_rsa”）。企业必须引入**内部 MCP 注册中心与签名审核白名单**，禁止动态接入未审核的外网 Server。
- **出网与参数审计**：所有 `tools/call` 经过统一 MCP Gateway，记录 `traceId`、调用者、工具名、脱敏入参与耗时，并配置单工具 QPS 限流与超时熔断。

## 四、Multi-Agent 分工与 HIL 人工审批状态机

### 1. Orchestrator-Workers 多智能体协作

当单一 Agent 挂载超过 15~20 个工具时，工具选择准确率会明显下滑且上下文迅速膨胀。生产中最稳健的多智能体模式是 **Orchestrator-Workers（主控-专员模式）**：
- **Orchestrator（主控节点）**：只负责拆解任务、调度子专家、汇总结果，不直接挂载细粒度底层工具。
- **Workers（领域专员）**：例如 `SqlAnalystWorker`（仅持只读查库工具）、`LogDiagnoseWorker`（仅持日志检索工具），各自拥有独立的精简上下文窗口，避免互相污染。

### 2. HIL（Human-in-the-Loop）人工审批状态机

对于删库、大额退款、生产发布等**不可逆高危写操作**，绝不能让 Agent 直接执行，也不能让 HTTP 线程傻等主管点击审批（会迅速打满 Tomcat 线程池）。标准 Java 工程方案是**异步挂起 + 状态机持久化 + 审批回调恢复**：

```mermaid
stateDiagram-v2
    [*] --> RUNNING: "接收用户任务"
    RUNNING --> WAITING_APPROVAL: "命中高危工具 (如大额退款)"
    WAITING_APPROVAL --> APPROVED: "主管审批通过 (回调事件)"
    WAITING_APPROVAL --> REJECTED: "主管驳回或超时"
    APPROVED --> RUNNING: "加载 Checkpoint 执行工具并续跑"
    REJECTED --> COMPLETED: "注入驳回原因，生成安抚回复"
    RUNNING --> COMPLETED: "任务正常结束"
```

核心 Java 挂起与恢复逻辑示例：

```java
@Service
public class AgentApprovalWorkflowService {

    private final AgentCheckpointRepository checkpointRepo;
    private final ApprovalTicketClient approvalClient;
    private final ToolExecutorRegistry toolExecutorRegistry;
    private final ChatClient chatClient;

    public AgentRunResponse suspendForApproval(AgentExecutionContext ctx, PendingToolCall pendingCall) {
        // 1. 持久化当前对话历史与待执行工具快照，立即释放工作线程
        AgentCheckpoint cp = AgentCheckpoint.waitingApproval(
                ctx.runId(), ctx.sessionId(), ctx.serializeMessages(), pendingCall);
        checkpointRepo.save(cp);

        // 2. 推送钉钉/企微审批卡片，携带 runId 作为回调关联键
        String ticketId = approvalClient.createTicket(
                ctx.runId(), ctx.operatorId(), pendingCall.toolName(), pendingCall.argumentsJson());

        return AgentRunResponse.pending(ctx.runId(), ticketId,
                "该操作涉及大额退款，已提交主管审批，审批通过后将自动继续执行。");
    }

    @Transactional
    public void onApprovalCallback(String runId, boolean approved, String approverComment) {
        // 3. 乐观锁抢占状态，防止重复回调导致工具被执行两次
        int updated = checkpointRepo.compareAndSetStatus(
                runId, "WAITING_APPROVAL", approved ? "APPROVED" : "REJECTED");
        if (updated == 0) {
            return;
        }

        AgentCheckpoint cp = checkpointRepo.findByRunId(runId).orElseThrow();
        List<Message> history = cp.deserializeMessages();

        String toolOutput = approved
                ? toolExecutorRegistry.executeIdempotently(cp.pendingToolCall())
                : "主管已驳回该操作，原因：" + approverComment;

        // 4. 将 tool 执行结果（或驳回原因）拼回上下文，唤醒 LLM 继续生成最终答复
        history.add(ToolResponseMessage.of(cp.pendingToolCall().toolCallId(), toolOutput));
        String finalReply = chatClient.prompt().messages(history).call().content();

        checkpointRepo.markCompleted(runId, finalReply);
    }
}
```

## 五、面试官连环追问（含标准答题思路）

### 追问 1：为什么工具调用明明给了清晰的 JSON Schema，模型还是会传错参数或编造 ID？怎么根治？
- **答题要点**：LLM 是概率采样生成，Schema 只能约束结构（配合 Structured Outputs / `strict: true` 可保证语法合法），但无法约束**业务语义真实性**。工程上必须三管齐下：一是描述里给正反例与枚举范围；二是对订单号、用户 ID 等关键实体改为**会话上下文注入**或前置查询校验，不让模型凭空猜；三是校验失败返回结构化自纠错提示，触发模型下一轮修正或追问用户。

### 追问 2：如果一次用户请求触发了模型并行返回 3 个 `tool_calls`，Java 后端怎么处理性能与部分失败？
- **答题要点**：用 Java 21 虚拟线程（`Executors.newVirtualThreadPerTaskExecutor()`）配合 `StructuredTaskScope` 或 `CompletableFuture` 并行执行多个只读工具，把耗时从累加变为取最大值；对单个失败的工具不要直接中断整轮，而是把错误信息封装成对应 `tool_call_id` 的 `ToolResponseMessage` 回传给模型，让模型决定重试还是降级回答。

### 追问 3：MCP 和传统的 OpenAPI / Function Calling 有什么本质区别？我已经有 REST 接口了为什么还要多一层 MCP？
- **答题要点**：OpenAPI 面向程序静态联调，不同大模型平台都要各自写适配器和胶水代码；MCP 是面向 Agent 运行时的**统一上下文与能力发现协议**，核心差异在于支持 `tools/list` 动态自描述、统一封装 Tools/Resources/Prompts 三类原语、支持流式进度通知与标准会话生命周期。已有 REST 接口只需通过轻量 MCP Server 网关包装一次，就能同时被内部 Agent、IDE 插件和桌面助手复用。

### 追问 4：HIL 审批挂起如果主管 24 小时没点审批，或者审批通过时订单状态已经变了，怎么处理？
- **答题要点**：两重保障。第一，给 `WAITING_APPROVAL` 状态设置 TTL（如 30 分钟），通过定时任务或延迟队列自动流转为 `EXPIRED` 并通知用户；第二，审批通过恢复执行前必须做**二次业务校验（Re-validation）**，重新查询订单当前状态与可退金额，若已发生变化则中止执行并把最新状态回传给 Agent 告知用户。

### 追问 5：ReAct Agent 在线上突然出现死循环狂烧 Token，你怎么第一时间止损并事后复盘？
- **答题要点**：事前靠 `max_steps`、单任务 Token 预算上限和 `(toolName, argsHash)` 重复调用检测三道硬熔断；事中靠网关级按租户/会话的 Token 速率限流快速止血；事后通过 Checkpoint 日志和全链路 Trace 回放每一步的 Thought 与 Observation，定位是工具报错信息不清晰导致模型误判，还是 Prompt 缺少明确的停止条件。

## 六、本讲速记卡

- **Function Calling 本质**：协议约定 + 两次 HTTP 往返；后端掌握执行权、白名单权与参数校验权。
- **写操作铁律**：`tool_call_id` + 业务唯一幂等键落库防重试重复执行；绝不信任模型传入的 `userId`。
- **架构选型**：SOP 明确用 **Workflow**（Chaining / Routing / Parallel / Evaluator-Optimizer），路径不可穷举再用 **ReAct Agent**。
- **ReAct 三护栏**：`max_steps` 熔断 + 参数哈希死循环检测 + 每步 Checkpoint 持久化。
- **MCP 核心**：Host / Client / Server 三角架构；本地用 Stdio，企业远程用 Streamable HTTP；重点治理身份透传与 Tool Poisoning。
- **HIL 审批**：异步持久化状态机 + 乐观锁防重回调 + 恢复前二次业务校验，绝不阻塞 Web 线程。
