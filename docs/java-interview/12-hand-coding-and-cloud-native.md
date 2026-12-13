---
title: 12 · 2026 业务手撕代码题 + 云原生与安全必考（高频 12 题）
order: 12
---

# 12 · 2026 业务手撕代码题 + 云原生与安全必考（高频 12 题）

> 2026 年面试手撕代码出现明显转向：因为面试官知道大家平时都用 AI 写代码，**从纯 LeetCode 刷题向“贴业务的实现题（手写 LRU / 限流器 / 阻塞队列）”迁移**，更看重边界确认、并发安全、复杂度与可读性；同时 **认证安全（JWT/越权/防重放）** 与 **云原生容器化 Java 调优（K8s OOM / 优雅停机）** 已从加分项变成基础标配。

## 一、2026 手撕代码工程化 6 步高分套路

不要拿到题就闷头敲代码！按下面顺序表现，即使中间卡壳也能拿到高工程评价：
1. **复述确认边界**：确认数据规模、并发要求（是否需线程安全）、空值/溢出处理。
2. **先讲思路与复杂度**：用 30 秒对齐数据结构选型与时间/空间复杂度。
3. **列 3 个核心测试用例**：正常用例 + 空/单元素边界 + 极值/并发边界。
4. **模块化编码**：变量命名规范、抽出私有辅助方法，边写边讲关键不变量。
5. **手动走查边界用例**：写完先别急着说“好了”，自己口头 Dry-Run 一遍边界。
6. **主动聊生产优化**：如“当前用 `synchronized`，高并发下可改分片锁或无锁结构”。

---

## Q1. 【手撕必考 1】不用 `LinkedHashMap`，手写 $O(1)$ 的 LRU 缓存
`⭐⭐⭐ 必考`

**一句话结论**：**`HashMap<Integer, Node>` 保证 $O(1)$ 查找 + 自定义带哨兵头尾节点的双向链表保证 $O(1)$ 移动与淘汰**。

```java
import java.util.HashMap;
import java.util.Map;

public class LruCache {
    private static class Node {
        int key, val;
        Node prev, next;
        Node(int k, int v) { this.key = k; this.val = v; }
    }

    private final int capacity;
    private final Map<Integer, Node> map = new HashMap<>();
    private final Node head = new Node(0, 0); // 哨兵头（最新访问）
    private final Node tail = new Node(0, 0); // 哨兵尾（最久未用）

    public LruCache(int capacity) {
        if (capacity <= 0) throw new IllegalArgumentException("capacity must > 0");
        this.capacity = capacity;
        head.next = tail;
        tail.prev = head;
    }

    public int get(int key) {
        Node node = map.get(key);
        if (node == null) return -1;
        moveToHead(node);
        return node.val;
    }

    public void put(int key, int value) {
        Node node = map.get(key);
        if (node != null) {
            node.val = value;
            moveToHead(node);
            return;
        }
        Node fresh = new Node(key, value);
        map.put(key, fresh);
        addToHead(fresh);
        if (map.size() > capacity) {
            Node evicted = tail.prev;
            removeNode(evicted);
            map.remove(evicted.key);
        }
    }

    private void moveToHead(Node node) { removeNode(node); addToHead(node); }
    private void addToHead(Node node) {
        node.next = head.next;
        node.prev = head;
        head.next.prev = node;
        head.next = node;
    }
    private void removeNode(Node node) {
        node.prev.next = node.next;
        node.next.prev = node.prev;
    }
}
```

**追问**：为什么 `Node` 节点里除了 `val` 还要存 `key`？→ 淘汰 `tail.prev` 时，需要通过 `evicted.key` 同步从 `HashMap` 中删除对应条目。

---

## Q2. 【手撕必考 2】手写一个线程安全的单机令牌桶限流器（Token Bucket）
`⭐⭐⭐ 必考`

**一句话结论**：采用**惰性补充令牌**思路（无需后台定时线程）——每次请求到达时，按距上次刷新的时间差计算新增令牌数（不超过桶容量），足够则扣 1 放行。

```java
public class TokenBucketLimiter {
    private final double capacity;      // 桶最大容量（允许的最大突发）
    private final double refillPerNano; // 每纳秒补充速率
    private double availableTokens;
    private long lastRefillNanos;

    public TokenBucketLimiter(double capacity, double permitsPerSecond) {
        this.capacity = capacity;
        this.refillPerNano = permitsPerSecond / 1_000_000_000.0;
        this.availableTokens = capacity;
        this.lastRefillNanos = System.nanoTime(); // 用单调时钟，防系统时间回拨！
    }

    public synchronized boolean tryAcquire() {
        long now = System.nanoTime();
        double added = (now - lastRefillNanos) * refillPerNano;
        if (added > 0) {
            availableTokens = Math.min(capacity, availableTokens + added);
            lastRefillNanos = now;
        }
        if (availableTokens >= 1.0) {
            availableTokens -= 1.0;
            return true;
        }
        return false;
    }
}
```

**亮眼加分点**：显式使用 **`System.nanoTime()`（单调递增时钟）** 而不是 `System.currentTimeMillis()`，彻底免疫 NTP 时钟回拨导致限流器失效的线上 Bug！

---

## Q3. 【手撕必考 3】不用现成 `BlockingQueue`，手写一个有界阻塞队列（生产者-消费者）
`⭐⭐⭐ 必考`

**一句话结论**：`ReentrantLock` + **`notFull` / `notEmpty` 两个独立 `Condition` 队列**（精准唤醒，比 `synchronized` 的 `notifyAll` 少很多无效唤醒），且循环判断条件必须用 **`while` 而不是 `if`**（防虚假唤醒）。

```java
import java.util.concurrent.locks.Condition;
import java.util.concurrent.locks.ReentrantLock;

public class BoundedBlockingQueue<T> {
    private final Object[] items;
    private int head = 0, tail = 0, count = 0;
    private final ReentrantLock lock = new ReentrantLock();
    private final Condition notFull = lock.newCondition();
    private final Condition notEmpty = lock.newCondition();

    public BoundedBlockingQueue(int capacity) {
        if (capacity <= 0) throw new IllegalArgumentException();
        this.items = new Object[capacity];
    }

    public void put(T item) throws InterruptedException {
        lock.lock();
        try {
            while (count == items.length) { // 必须用 while 防止虚假唤醒
                notFull.await();
            }
            items[tail] = item;
            tail = (tail + 1) % items.length;
            count++;
            notEmpty.signal();
        } finally {
            lock.unlock();
        }
    }

    @SuppressWarnings("unchecked")
    public T take() throws InterruptedException {
        lock.lock();
        try {
            while (count == 0) {
                notEmpty.await();
            }
            T val = (T) items[head];
            items[head] = null; // 主动置空 help GC，防止内存泄漏！
            head = (head + 1) % items.length;
            count--;
            notFull.signal();
            return val;
        } finally {
            lock.unlock();
        }
    }
}
```

---

## Q4. 【手撕必考 4】手写 3 个线程严格交替打印 `A -> B -> C`（各 10 次）
`⭐⭐ 高频`

**一句话结论**：用共享 `state` 取模判定轮次 + `ReentrantLock` 配合 3 个 `Condition` 精准唤醒下一个线程。

```java
import java.util.concurrent.locks.Condition;
import java.util.concurrent.locks.ReentrantLock;

public class AlternatePrintABC {
    private int state = 0;
    private final ReentrantLock lock = new ReentrantLock();
    private final Condition cA = lock.newCondition();
    private final Condition cB = lock.newCondition();
    private final Condition cC = lock.newCondition();

    public void print(String letter, int targetMod, Condition cur, Condition next) {
        for (int i = 0; i < 10; i++) {
            lock.lock();
            try {
                while (state % 3 != targetMod) {
                    cur.await();
                }
                System.out.print(letter);
                state++;
                next.signal();
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                return;
            } finally {
                lock.unlock();
            }
        }
    }
}
```

---

## Q5. 【手撕必考 5】手写线程安全的双重检查锁定单例（DCL）与防反射破坏方案
`⭐⭐ 高频`

**一句话结论**：DCL 必须加 **`volatile` 禁止指令重排**（防拿到半初始化对象）；最简洁防反射/反序列化破坏的终极写法是 **枚举单例**。

```java
public class SafeSingleton {
    // volatile 不可或缺：防止 new SafeSingleton() 的“分配内存->初始化->赋值引用”重排序
    private static volatile SafeSingleton instance;

    private SafeSingleton() {
        if (instance != null) {
            throw new IllegalStateException("禁止反射破坏单例");
        }
    }

    public static SafeSingleton getInstance() {
        if (instance == null) {
            synchronized (SafeSingleton.class) {
                if (instance == null) {
                    instance = new SafeSingleton();
                }
            }
        }
        return instance;
    }
}
```

---

## Q6. 【手撕必考 6】手写滑动窗口日志限流器（或海量数据 TopK 最小堆思路）
`⭐⭐ 高频`

**一句话结论**：滑动窗口用双端队列 `ArrayDeque<Long>` 记录窗口内请求时间戳，每次淘汰过期头部；海量数据 TopK（如 10 亿个数找最大 100 个）维护一个容量为 $K$ 的**最小堆（`PriorityQueue`）**，时间复杂度 $O(N \log K)$、内存仅 $O(K)$。

```java
import java.util.ArrayDeque;
import java.util.Deque;

public class SlidingWindowLimiter {
    private final int maxRequests;
    private final long windowNanos;
    private final Deque<Long> timestamps = new ArrayDeque<>();

    public SlidingWindowLimiter(int maxRequests, long windowMillis) {
        this.maxRequests = maxRequests;
        this.windowNanos = windowMillis * 1_000_000L;
    }

    public synchronized boolean tryAcquire() {
        long now = System.nanoTime();
        long boundary = now - windowNanos;
        while (!timestamps.isEmpty() && timestamps.peekFirst() <= boundary) {
            timestamps.pollFirst();
        }
        if (timestamps.size() < maxRequests) {
            timestamps.addLast(now);
            return true;
        }
        return false;
    }
}
```

---

## Q7. 【安全高频】Session vs JWT 的区别？JWT 如何解决“无法主动注销”和“无感续期”？
`⭐⭐⭐ 必考`

**一句话结论**：Session 服务端有状态（易即时踢人但需共享存储）；JWT 服务端无状态（天生适合分布式网关），生产采用 **短效 AccessToken（15~30min）+ 长效 RefreshToken（7 天存 Redis）+ 黑名单/版本号机制** 兼顾性能与安全可控。

**核心原理与要点**：
- **JWT 如何主动注销（踢人下线 / 修改密码失效）**：
  1. **黑名单法**：注销时把该 JWT 的 `jti`（唯一 ID）写入 Redis，TTL 设为该 Token 剩余有效期；网关验签后查黑名单。
  2. **用户版本号法（极推荐）**：JWT Payload 携带 `tokenVersion`，Redis 存该用户当前生效版本号；修改密码或强制踢人时 `INCR` 版本号，旧 Token 瞬间全部失效。
- **双 Token 无感续期**：`AccessToken` 过期返回 401 → 前端拦截器静默携带 `RefreshToken` 调刷新接口换取新双 Token 并重放原请求（注意做 **RefreshToken 轮换 + 一次性防重用**，防被窃取无限续签）。

---

## Q8. 【安全高频】如何彻底防范“越权访问（IDOR）”和“接口重放攻击”？
`⭐⭐⭐ 必考`

**一句话结论**：防越权铁律是 **永远不要相信前端传来的 `userId`/角色，必须从服务端登录态取身份并校验数据归属**；防重放攻击采用 **Timestamp（时间戳窗口）+ Nonce（唯一随机数 Redis 防重）+ Sign（HMAC 签名）** 三元组。

**核心原理与要点**：
- **水平越权（如改 URL `/order/1002` 偷看别人订单）**：所有查询/修改 SQL 必须强制拼接 `AND user_id = #{currentUserId}`（来自 JWT/Session，而非请求入参）。
- **垂直越权（普通用户调管理员接口）**：后端网关/接口层严格做 RBAC 权限注解校验（`@PreAuthorize`），绝不能只靠前端隐藏按钮。
- **防重放攻击（如拦截支付请求反复重发）**：
  1. 请求携带 `timestamp`（校验与服务端时间差不超过 ±60 秒，拒绝过期包）。
  2. 携带全局唯一 `nonce`（服务端 `Redis SET nonce 1 NX EX 120`，若已存在直接判定为重放攻击拦截）。
  3. 对 `业务参数 + timestamp + nonce + secretKey` 做 HMAC-SHA256 签名防篡改。

---

## Q9. 【云原生必考】K8s 环境下 Java 容器频繁 `OOMKilled`（Exit Code 137），但堆监控才用了一半，怎么回事？
`⭐⭐⭐ 必考`

**一句话结论**：容器内存限额管的是 **整个 JVM 进程的总 RSS（堆 + 元空间 + 线程栈 + 堆外 DirectMemory + CodeCache + GC 数据结构）**，而不是 `-Xmx` 一项；生产在 K8s 中必须按百分比配堆并预留 25%~30% 堆外空间。

**核心原理与要点**：
- **推荐容器化 JVM 参数（JDK 11/17/21）**：
  ```bash
  java -XX:+UseContainerSupport \
       -XX:InitialRAMPercentage=70.0 \
       -XX:MaxRAMPercentage=70.0 \
       -XX:MaxMetaspaceSize=256m \
       -XX:MaxDirectMemorySize=256m \
       -XX:+HeapDumpOnOutOfMemoryError \
       -XX:HeapDumpPath=/data/dumps/oom.hprof \
       -jar app.jar
  ```
- **排查堆外内存泄漏**：开启 `-XX:NativeMemoryTracking=summary`，用 `jcmd <pid> VM.native_memory summary` 精准查看是 `Thread`（线程过多）、`Internal/Other`（Netty `DirectByteBuffer` 泄漏）还是 `Metaspace` 吃光了容器内存。

---

## Q10. 【云原生必考】K8s 滚动发版时如何保证 Java 微服务“零报错优雅停机（Graceful Shutdown）”？
`⭐⭐⭐ 必考`

**一句话结论**：核心解决 **“K8s 摘除 Pod 流量（异步）”与“JVM 收到 `SIGTERM` 立刻停服”之间的时间差**，必须三端协同：`preStop` 延迟摘流 → Spring Boot 开启优雅停机 → 业务线程池/MQ 消费者有序收尾。

**标准 4 步落地清单**：
1. **K8s `preStop` 钩子**：配置 `preStop: sleep 10`（或先调 Nacos/Eureka 主动下线接口再 `sleep 10`），等 kube-proxy / Ingress / 上游微服务注册中心缓存全部刷新摘除该节点流量后，再发 `SIGTERM`。
2. **Spring Boot 开启优雅停机**：
   ```yaml
   server:
     shutdown: graceful
   spring:
     lifecycle:
       timeout-per-shutdown-phase: 30s
   ```
   收到 `SIGTERM` 后拒绝新请求，但等待正在处理中的 HTTP 请求全部返回后再关闭容器。
3. **自定义线程池与 MQ 消费者优雅关闭**：Spring `ThreadPoolTaskExecutor` 配置 `setWaitForTasksToCompleteOnShutdown(true)` + `setAwaitTerminationSeconds(30)`；MQ 消费者先停止拉取新消息，等当前批次消费并 ACK 完成再退出。
4. **K8s 调大宽限期**：`terminationGracePeriodSeconds: 60`（必须大于 `preStop + Spring shutdown timeout`，否则会被提前 `SIGKILL` 强杀）。

---

## Q11. 【Spring Boot 3 实战排查】引入了一个自定义 Starter，但自动配置没有生效，你的 5 步排查路径是什么？
`⭐⭐ 高频`

**一句话结论**：别靠猜！启动加 `--debug` 参数或访问 Actuator **`/actuator/conditions`** 端点，10 秒即可看到 Spring Boot 打印的精确 `Negative matches`（未命中条件）报告。

**标准 5 个检查点**：
1. **查配置文件路径（Spring Boot 3 最高频坑）**：Spring Boot 3 已彻底移除 `META-INF/spring.factories` 自动装配支持，必须放在 `META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports` 且每行一个全限定类名。
2. **查 `--debug` / `/actuator/conditions` 报告**：看 `Positive matches` 还是 `Negative matches`，精准定位是哪个 `@ConditionalOnClass`、`@ConditionalOnProperty` 或 `@ConditionalOnMissingBean` 没满足。
3. **查依赖类是否在 ClassPath**：`@ConditionalOnClass` 指定的依赖是否被 Maven `<optional>true</optional>` 或 `<exclusion>` 排除掉了。
4. **查是否被显式排除**：检查主类 `@SpringBootApplication(exclude = ...)` 或 `spring.autoconfigure.exclude` 配置。
5. **查 Bean 覆盖顺序**：是否有业务侧提前声明了同类型 Bean 导致 `@ConditionalOnMissingBean` 自动退让。

---

## Q12. 【可观测性标配】线上微服务可观测性“三支柱（Metrics / Logging / Tracing）”分别解决什么问题？
`⭐⭐ 高频`

**一句话结论**：**Metrics（指标）负责 1 分钟内发现异常告警，Tracing（链路）负责定位慢在哪个服务/SQL，Logging（日志）负责还原具体报错现场与入参**，三者靠 `traceId` 打通闭环。

**核心原理与要点**：
- **Metrics（Micrometer + Prometheus + Grafana）**：低成本聚合监控 QPS、P95/P99 延迟、错误率、JVM GC、线程池队列堆积、DB 连接池使用率（配合 Golden Signals 黄金指标配告警）。
- **Tracing（OpenTelemetry / SkyWalking）**：跨 HTTP/RPC/MQ 透传 `traceId`/`spanId`，火焰图级拆解单次慢请求的耗时占比。
- **Logging（ELK / Loki + SLF4J MDC）**：结构化 JSON 日志必带 `traceId`、`userId`、`costMs`，且严禁打印密码/手机号明文；高并发下配置 Logback `AsyncAppender` 防磁盘 I/O 阻塞业务线程（注意队列满时的丢弃阈值策略）。
