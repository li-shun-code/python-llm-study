---
title: 第 01 讲：Java 核心与高并发（面向 AI 流式与异步编排）
order: 1
---

# 第 01 讲：Java 核心与高并发（面向 AI 流式与异步编排）

大模型应用与传统 CRUD 系统的核心差异在于 **极长的 I/O 等待（TTFT 0.5~3s、完整生成 5~60s）**、**流式长连接（SSE）**、**多路并发召回** 以及 **大文本/向量高频内存分配**。2026 年 Java AI 岗面试已不再只问 `HashMap` 源码，而是围绕 JDK 21 虚拟线程、响应式流控、并发编排与 JVM 内存排障展开深度追问。

## 1. JDK 21 虚拟线程：为何天生适配 LLM 调用

### 1.1 为什么平台线程扛不住高并发 AI 请求

传统 Tomcat 默认工作线程池（`maxThreads=200`）采用 1:1 映射 OS 线程模型，单个线程栈默认占用约 1 MB 内存，且上下文切换涉及内核态开销。面对单次耗时 10 秒的 LLM 接口，200 个平台线程的理论吞吐上限仅为 `200 / 10 = 20 QPS`，大量线程处于 `WAITING` 状态空占内存，CPU 利用率却不到 10%。

JDK 21 正式发布的虚拟线程（Virtual Threads，JEP 444）由 JVM 在用户态调度，底层复用少量平台线程作为载体线程（Carrier Thread，默认数量等于 CPU 核数）。当虚拟线程发起阻塞 I/O（如调用 OpenAI / DeepSeek HTTP 接口、查向量库）时，JVM 自动将其栈帧（Continuation）从载体线程卸载（Unmount）并挂起，载体线程立即调度其他就绪的虚拟线程；待网络响应到达后重新挂载（Mount）恢复执行。单机可轻松支撑数万并发长连接等待，而代码仍保持直观的同步阻塞风格。

```mermaid
flowchart LR
    A["客户端高并发请求 (10000 并发)"] --> B["JDK 21 虚拟线程 (按请求创建)"]
    B --> C{"发起 LLM HTTP 阻塞调用"}
    C -->|"Unmount 卸载栈帧"| D["释放载体线程 (Carrier Thread)"]
    D --> E["载体线程调度其他就绪虚拟线程"]
    C -->|"上游返回流式 Chunk"| F["Mount 重新挂载并继续推送"]
```

### 1.2 载体线程 Pinning 陷阱与 `ReentrantLock` 替换

虚拟线程并非银弹，最大的线上隐患是 **Pinning（钉住）**：当虚拟线程在 `synchronized` 代码块或 JNI 本地方法内发生阻塞 I/O 时，无法从载体线程卸载，导致宝贵的载体线程被占死，并发吞吐断崖式下跌（注：JDK 24 的 JEP 491 虽已解决 `synchronized` Pinning，但企业生产主流仍为 JDK 21 LTS，必须严防此坑）。

- **高危场景**：老旧 JDBC 驱动、自定义限流器/连接池、以及用 `synchronized` 包裹 HTTP/Redis 客户端调用的代码。
- **排查参数**：启动 JVM 时加入 `-Djdk.tracePinnedThreads=full`（或 `short`），发生 Pinning 时直接打印阻塞栈；也可通过 JFR 事件 `jdk.VirtualThreadPinned` 监控。
- **正确写法**：用 `ReentrantLock` 替代 `synchronized`，并避免给虚拟线程配置固定大小的线程池（虚拟线程廉价，应“用完即弃”，下游并发配额改用 `Semaphore` 控制）。

```java
@Service
public class LlmRateLimitedClient {
    // 用 Semaphore 控制下游 LLM 并发配额，不要用固定线程池池化虚拟线程
    private final Semaphore llmPermit = new Semaphore(50);
    private final ReentrantLock tokenCacheLock = new ReentrantLock();
    private final RestClient restClient;

    public LlmRateLimitedClient(RestClient.Builder builder) {
        this.restClient = builder.baseUrl("https://api.deepseek.com").build();
    }

    public String callWithSafeLock(String prompt) throws InterruptedException {
        llmPermit.acquire();
        try {
            // 使用 ReentrantLock 而非 synchronized，避免 JDK 21 载体线程 Pinning
            tokenCacheLock.lock();
            try {
                // 短临界区：读取或刷新鉴权元数据
            } finally {
                tokenCacheLock.unlock();
            }
            return restClient.post()
                    .uri("/v1/chat/completions")
                    .body(Map.of("model", "deepseek-chat", "messages", List.of(
                            Map.of("role", "user", "content", prompt))))
                    .retrieve()
                    .body(String.class);
        } finally {
            llmPermit.release();
        }
    }
}
```

Spring Boot 3.2+ 开启虚拟线程只需在 `application.yaml` 中配置一行，Tomcat/Jetty、`@Async` 与定时任务执行器会自动切换为虚拟线程：

```yaml
spring:
  threads:
    virtual:
      enabled: true
server:
  tomcat:
    accept-count: 1000
    max-connections: 20000
```

## 2. SSE 流式输出：WebFlux vs Spring MVC 深度对比

大模型生成采用 Token 逐字吐出，HTTP 协议层最主流的方案是 **SSE（Server-Sent Events，`text/event-stream`）**，相比 WebSocket 更轻量、天然兼容 HTTP/2 与常规网关鉴权。Java 生态有两条技术路线：

| 对比维度 | Spring WebFlux `Flux<ServerSentEvent<String>>` | Spring MVC `SseEmitter`（+ 虚拟线程） |
| :--- | :--- | :--- |
| 底层模型 | Netty Reactor 非阻塞事件循环 | Servlet 3.1 异步请求 + Tomcat 虚拟线程 |
| 背压（Backpressure） | 原生支持 Reactive Streams 需求拉取 | 无原生背压，需手动控制发送队列与缓冲 |
| 心跳保活 | `Flux.merge` 合并 `Flux.interval` 注释帧 | 独立调度线程定时发送注释事件 |
| 断连取消上游 | `doOnCancel` 自动向上游 `WebClient` 传播取消信号 | 需在 `onCompletion`/`onTimeout`/`onError` 手动中断上游流 |
| 生态改造成本 | 全链路需响应式，阻塞 JDBC 会拖垮 EventLoop | 与现有 Spring MVC/MyBatis 项目无缝集成 |

### 2.1 WebFlux 方案：心跳保活 + 断连自动取消上游

线上极常见事故：用户提问后 2 秒关闭页面，服务端未感知断连，后台依然把上游 4000 Token 的推理完整跑完，白白烧钱并占满配额。

```java
@RestController
@RequestMapping("/api/ai")
public class StreamChatController {
    private final WebClient webClient;

    public StreamChatController(WebClient.Builder builder) {
        this.webClient = builder.baseUrl("https://api.openai.com").build();
    }

    @GetMapping(value = "/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public Flux<ServerSentEvent<String>> streamChat(@RequestParam String q) {
        // 1. 构造上游 LLM 流式请求
        Flux<ServerSentEvent<String>> llmFlux = webClient.post()
                .uri("/v1/chat/completions")
                .bodyValue(Map.of("model", "gpt-4o", "stream", true,
                        "messages", List.of(Map.of("role", "user", "content", q))))
                .retrieve()
                .bodyToFlux(String.class)
                .map(chunk -> ServerSentEvent.<String>builder().event("delta").data(chunk).build())
                // 客户端断连触发 cancel，自动关闭上游 TCP 连接，停止 Token 计费
                .doOnCancel(() -> log.info("客户端已断开，上游 LLM 流已取消"))
                .timeout(Duration.ofSeconds(60))
                .onErrorResume(ex -> Flux.just(
                        ServerSentEvent.<String>builder().event("error").data("服务繁忙，请重试").build()));

        // 2. 每 15 秒发送 SSE 注释心跳，防止 Nginx/SLB 60s 空闲断连
        Flux<ServerSentEvent<String>> heartbeat = Flux.interval(Duration.ofSeconds(15))
                .map(tick -> ServerSentEvent.<String>builder().comment("ping").build());

        // llmFlux 结束时自动终止 heartbeat
        return Flux.merge(llmFlux, heartbeat.takeUntilOther(llmFlux.ignoreElements()));
    }
}
```

### 2.2 Spring MVC `SseEmitter` 方案：显式中断上游流

在存量 Spring MVC + MyBatis 项目中，结合虚拟线程使用 `SseEmitter` 是更平滑的落地方式，但必须显式处理取消回调，并在响应头中设置 `X-Accel-Buffering: no`（或 Nginx 配置 `proxy_buffering off;`），否则流式内容会被代理层缓冲成整块返回。

```java
@GetMapping(value = "/mvc/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
public SseEmitter mvcStreamChat(@RequestParam String q, HttpServletResponse response) {
    response.setHeader("X-Accel-Buffering", "no");
    SseEmitter emitter = new SseEmitter(120_000L);
    AtomicBoolean aborted = new AtomicBoolean(false);

    Disposable upstream = webClient.post()
            .uri("/v1/chat/completions")
            .bodyValue(Map.of("model", "deepseek-chat", "stream", true,
                    "messages", List.of(Map.of("role", "user", "content", q))))
            .retrieve()
            .bodyToFlux(String.class)
            .takeWhile(chunk -> !aborted.get())
            .subscribe(
                    chunk -> sendQuietly(emitter, chunk, aborted),
                    emitter::completeWithError,
                    emitter::complete
            );

    Runnable cancelUpstream = () -> {
        if (aborted.compareAndSet(false, true)) {
            upstream.dispose(); // 立刻切断上游连接，防止继续消耗 Token
        }
    };
    emitter.onCompletion(cancelUpstream);
    emitter.onTimeout(cancelUpstream);
    emitter.onError(ex -> cancelUpstream.run());
    return emitter;
}
```

## 3. `CompletableFuture` 并发编排：多路 RAG 与工具调用

在 Agent 与 RAG 架构中，单次用户请求往往需要并行触发 **向量召回 + BM25 全文检索 + 实时工具查询（如订单/天气）**，再将结果融合后送入 Rerank 与 LLM。

```mermaid
flowchart TD
    Q["用户提问 + Query 改写"] --> V["向量库召回 (专用线程池)"]
    Q --> B["ES BM25 召回 (专用线程池)"]
    Q --> T["外部 Tool 查询 (专用线程池)"]
    V -->|"超时 800ms 降级空列表"| M["CompletableFuture.allOf 汇聚"]
    B -->|"超时 800ms 降级空列表"| M
    T -->|"超时 1500ms 降级兜底文案"| M
    M --> R["RRF 融合排序 + 上下文拼接"]
    R --> L["流式调用 LLM 生成答案"]
```

### 3.1 生产级编排三大铁律

1. **严禁使用默认 `ForkJoinPool.commonPool()`**：它是全局共享的 CPU 密集型池（线程数约等于 CPU 核数 - 1），一旦被慢工具阻塞，会拖垮整个 JVM 内所有并行流与异步任务。必须按业务域进行 **线程池隔离**（或使用 JDK 21 虚拟线程执行器配合 `Semaphore` 限流）。
2. **单项独立超时降级，禁止“木桶短板”**：不要只在最外层 `allOf().get(2, SECONDS)`，否则一路超时会导致其他已成功的召回全部丢弃。应为每一路单独配置 `completeOnTimeout(defaultValue, ...)` 与 `exceptionally(...)`。
3. **透传上下文（MDC / TraceId）**：异步线程切换会丢失 `ThreadLocal` 中的 `traceId` 和租户 ID，需通过自定义装饰器（包装 `Runnable` 复制 `MDC.getCopyOfContextMap()`）或阿里 `TransmittableThreadLocal` 透传。

```java
@Service
public class HybridRagOrchestrator {
    // 包装虚拟线程执行器，自动透传 MDC traceId 与租户上下文
    private final Executor ragExecutor = command -> {
        Map<String, String> mdcContext = MDC.getCopyOfContextMap();
        Thread.startVirtualThread(() -> {
            if (mdcContext != null) {
                MDC.setContextMap(mdcContext);
            }
            try {
                command.run();
            } finally {
                MDC.clear();
            }
        });
    };

    public RagContext retrieveAll(String query) {
        CompletableFuture<List<String>> vectorFuture = CompletableFuture
                .supplyAsync(() -> searchVectorDb(query), ragExecutor)
                .completeOnTimeout(List.of(), 800, TimeUnit.MILLISECONDS)
                .exceptionally(ex -> {
                    log.warn("向量召回降级: {}", ex.getMessage());
                    return List.of();
                });

        CompletableFuture<List<String>> bm25Future = CompletableFuture
                .supplyAsync(() -> searchElasticsearch(query), ragExecutor)
                .completeOnTimeout(List.of(), 800, TimeUnit.MILLISECONDS)
                .exceptionally(ex -> List.of());

        CompletableFuture<String> toolFuture = CompletableFuture
                .supplyAsync(() -> queryRealtimeOrder(query), ragExecutor)
                .orTimeout(1500, TimeUnit.MILLISECONDS)
                .handle((res, ex) -> ex == null ? res : "实时工具暂不可用");

        CompletableFuture.allOf(vectorFuture, bm25Future, toolFuture).join();
        return new RagContext(vectorFuture.join(), bm25Future.join(), toolFuture.join());
    }
}
```

## 4. JVM 内存与 GC 排障：AI 场景的三大 OOM 杀手

相比普通业务，Java AI 服务的内存画像呈现 **大对象多、对象存活周期长（长连接持有上下文）** 的特点：

1. **长上下文字符串拼接**：128K 上下文拼接时频繁使用 `+` 或未预设容量的 `StringBuilder`，反复扩容拷贝产生大量瞬时 `byte[]`，很快晋升至老年代触发 Full GC。优化：估算容量初始化 `new StringBuilder(estimatedSize)`，大段 Prompt 采用流式序列化直接写入 HTTP 输出流。
2. **大 PDF / Word 解析爆堆**：使用 PDFBox/POI 一次性将 200 MB 扫描件全量加载进内存。优化：采用流式解析 + 临时文件缓存（`MemoryUsageSetting.setupTempFileOnly()`）按页释放，并将重解析任务隔离到独立 Worker 进程，避免影响在线推理服务。
3. **向量批处理引发 Humongous Object（巨型对象）**：在 G1 GC 中，任何超过 `RegionSize / 2` 的对象（例如单批 4096 条 1536 维 `float[]` 约占 24 MB）会被直接分配到老年代连续 Humongous Region，极易引发提前 Mixed GC 甚至 `to-space exhausted` 退化为单线程 Serial Full GC。优化：控制 Embedding 批次大小（如 32~64 条/批），合理调大 `-XX:G1HeapRegionSize=16m`。

### 4.1 线上排查标准链路

```bash
# 1. 观察 GC 频率、老年代占比(O)与 Full GC 次数/耗时(FGC/FGCT)，每 2 秒采样一次
jstat -gcutil <pid> 2000 10

# 2. 线上快速查看存活对象直方图，定位暴涨的类（如 byte[]、float[]、PDDocument）
jmap -histo:live <pid> | head -n 30

# 3. 结合 JFR 抓取 60 秒内存分配与虚拟线程 Pinning 事件（生产低开销）
jcmd <pid> JFR.start name=ai-diag duration=60s filename=/data/dumps/diag.jfr

# 4. 开启 OOM 自动转储（启动参数），离线拖入 Eclipse MAT 分析 Dominator Tree（支配树）
java -Xms8g -Xmx8g -XX:+UseZGC -XX:+ZGenerational \
     -XX:+HeapDumpOnOutOfMemoryError -XX:HeapDumpPath=/data/dumps/oom.hprof \
     -jar ai-gateway.jar
```

### 4.2 G1 vs 分代 ZGC（JDK 21）选型建议

| 维度 | G1 GC（JDK 21 默认） | 分代 ZGC（`-XX:+UseZGC -XX:+ZGenerational`） |
| :--- | :--- | :--- |
| STW 停顿时间 | 几十到数百毫秒（大堆/巨型对象易抖动） | 亚毫秒级（通常小于 1ms），几乎无感知 |
| 吞吐量与内存开销 | 吞吐较高，内存占用相对紧凑 | 吞吐略降，需要预留 15%~20% 堆空间防分配停顿 |
| AI 场景适配度 | 中小堆（4~8GB）、离线文档切块 Worker | **在线 AI 网关、SSE 流式推理服务（大堆、低延迟敏感）** |

## 5. 面试官高频连环追问（普通答法 vs 高分答法）

### 追问 1：开启 JDK 21 虚拟线程后，为什么压测 QPS 反而卡死甚至不如之前？
- **普通答法**：可能是因为虚拟线程不适合 CPU 密集型任务，或者数据库连接池不够大导致阻塞。
- **高分答法**：核心排查三点：第一，**载体线程 Pinning**，通过 `-Djdk.tracePinnedThreads=full` 检查是否在 `synchronized` 内执行了数据库/HTTP 阻塞 I/O（如旧版 MySQL 驱动或自研加锁缓存），改用 `ReentrantLock`；第二，**下游资源雪崩**，虚拟线程放开了并发入口，瞬时打爆了 HikariCP 连接池或下游 LLM RPM 限额，必须用 `Semaphore` 做背压限流；第三，**`ThreadLocal` 内存泄漏**，数万虚拟线程各自缓存大对象（如解析缓冲区），应改用轻量不可变对象或 JDK 21 预览的 `ScopedValue`。

### 追问 2：SSE 流式输出时，前端已经点击“停止生成”，后端如何保证上游 LLM 立刻停下来不继续扣费？
- **普通答法**：前端断开后后端写数据会抛出 `IOException`，捕获异常后直接 `return` 就行了。
- **高分答法**：被动等写失败往往延迟 1~2 个 Chunk 甚至卡在代理缓冲里。在 WebFlux 链路中，客户端断开 TCP 会触发 Netty 通道关闭，自动向 `Flux` 发出 `cancel` 信号并级联取消 `WebClient` 的上游连接（可在 `doOnCancel` 埋点统计中断率与已消耗 Token）；在 Spring MVC `SseEmitter` 中，则需注册 `onCompletion`/`onTimeout`/`onError` 回调显式调用上游 HTTP 客户端的 `dispose()` 或 `cancel()`，同时给网关配置 `X-Accel-Buffering: no` 禁用缓冲，并辅以“停止生成”控制接口主动 `abort` 正在进行的会话任务。

### 追问 3：多路 RAG 召回用 `CompletableFuture.allOf`，如果其中向量库慢查询耗时 5 秒，怎么避免拖慢整体首字延迟（TTFT）？
- **普通答法**：给 `allOf().get()` 加一个 1 秒的超时时间，超时就抛异常然后重试。
- **高分答法**：绝对不能在 `allOf` 外层一刀切超时，否则已完成的 BM25 和结构化检索结果会一起丢弃。正确做法是：每路子任务隔离到独立执行器，分别绑定 `completeOnTimeout(List.of(), 800, MILLISECONDS)` 和 `exceptionally` 兜底，确保 `allOf().join()` 的最坏耗时严格锁定在单路最大超时阈值内；同时对超时率做监控告警，若某路持续退化则触发 Sentinel/Resilience4j 熔断，直接跳过该路召回以保住核心 TTFT。

### 追问 4：AI 服务运行几天后频繁 Full GC，最终报 `OutOfMemoryError: Java heap space`，你如何一步步定位？
- **普通答法**：先用 `top` 看内存，再 `jmap` 导 dump 文件，看看哪个类占用最大然后调大 `-Xmx`。
- **高分答法**：盲目调大堆只会推迟崩溃。标准四步排查：一用 `jstat -gcutil` 确认是晋升过快还是老年代泄漏；二在业务低峰或通过预设的 `-XX:+HeapDumpOnOutOfMemoryError` 获取堆转储；三用 MAT 查看 **Dominator Tree（支配树）** 与 **GC Roots 引用链**——AI 服务里最常见的是 `SseEmitter` 或会话缓存未设置 TTL/最大容量导致 `ConcurrentHashMap` 无限增长，或是 PDF 解析流未关闭、大向量数组触发 G1 Humongous 分配失败；四结合业务限流（单文件大小/并发解析数）与 GC 升级（在线网关切分代 ZGC）根治。

### 追问 5：虚拟线程场景下，还需要 Spring WebFlux 吗？两者怎么选型？
- **普通答法**：有了虚拟线程就不需要 WebFlux 了，因为虚拟线程写同步代码简单，性能一样好。
- **高分答法**：不能一概而论。对于常规企业内部 AI 应用、RAG 编排、Agent 工具调用（强依赖 Spring MVC、MyBatis、传统 SDK），**Spring Boot 3 + 虚拟线程**是性价比最高的选择，代码可读性与可调试性远胜响应式；但对于 **高并发 AI 统一网关、全链路 SSE 流量转发、需要精细背压控制与流式操作符（缓冲/限速/多流合并）** 的核心基础设施，**WebFlux + Netty** 在内存占用、背压原语和零拷贝流转上依然有不可替代的优势。

## 6. 本讲速记卡

- **虚拟线程核心**：用户态调度 + I/O 自动 Unmount；JDK 21 严防 `synchronized` 导致载体线程 Pinning，改用 `ReentrantLock`；不要池化虚拟线程，用 `Semaphore` 限流。
- **SSE 流控三要素**：`X-Accel-Buffering: no` 关缓冲、定时注释帧防网关 60s 断连、客户端断连通过 `doOnCancel` / `SseEmitter` 回调立刻取消上游请求防烧 Token。
- **并发编排铁律**：隔离线程池（禁用 `commonPool`）、每路独立 `completeOnTimeout` + `exceptionally` 降级、异步执行器主动透传 MDC `traceId`。
- **JVM 调优口诀**：长文本预设 `StringBuilder` 容量、大文档流式解析并独立 Worker 隔离、向量批处理防 G1 巨型对象、在线低延迟网关优先选 JDK 21 分代 ZGC。
