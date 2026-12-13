---
title: 10 · 考前速刷：Java 后端 100 题核心得分点清单
order: 10
---

# 10 · 考前速刷：Java 后端 100 题核心得分点清单

> 面试前 30 分钟快速过一遍这 **100 道最高频 Java 后端面试题**。每道题只看标题，先在脑中复述 2~3 个加粗关键词，卡壳的题立刻点回前面对应章节精读补漏。

## 模块一：Java 核心基础（1 ~ 12）
1. **JDK / JRE / JVM 关系？** → `JDK ⊃ JRE ⊃ JVM`；跨平台靠 `.class` 字节码 + 平台专属 JVM（解释器 + JIT 混合执行）。
2. **`Integer` 缓存池范围？** → 默认 `-128 ~ 127`，超范围 `==` 为 `false`，包装类判等必用 `equals()`，防三元运算符自动拆箱 NPE。
3. **重写 `equals()` 为何必重写 `hashCode()`？** → 相等对象必须同哈希码，否则 `HashMap`/`HashSet` 桶定位错乱导致查不到或重复存入。
4. **`new String("abc")` 创建几个对象？** → 常量池无则 **2 个**（常量池 + 堆），已有则 **1 个**（堆）；JDK 7+ 常量池在堆中。
5. **`String` 为何不可变？JDK 9 优化了什么？** → 常量池共享、缓存 `hashCode`、线程安全、系统参数安全；JDK 9 `char[]` 改 `byte[]` + `coder` 省内存。
6. **重载 vs 重写？** → 重载是编译期静态分派（同类同名不同参）；重写是运行期动态分派（子类同签名，修饰符更宽、异常更窄）。
7. **Java 是值传递还是引用传递？** → **只有值传递**；对象传的是引用地址的副本，能改堆内状态但改不了调用方原引用指向。
8. **深拷贝 vs 浅拷贝？** → 浅拷贝共享嵌套引用（`BeanUtils.copyProperties` 是浅拷贝）；深拷贝推荐拷贝构造器或 **MapStruct**。
9. **`try-catch-finally` 返回值坑？** → `finally` 绝对不要写 `return`，否则会覆盖 `try` 返回值甚至吞掉异常；资源关闭用 `try-with-resources`。
10. **JDK 动态代理 vs CGLIB？** → JDK 基于接口 + 反射；CGLIB 基于 ASM 生成子类（不能代理 `final`）；Spring Boot 2+ 默认优先 CGLIB。
11. **泛型类型擦除与 PECS？** → 编译期擦除为 `Object`/上界（运行期 `Signature` 保留类签名）；`? extends T` 只读、`? super T` 适合写。
12. **BIO / NIO / AIO 区别？** → BIO 同步阻塞；NIO 同步非阻塞（`epoll` 多路复用，Netty 核心）；AIO 异步回调（Linux 支持度不如 epoll）。

## 模块二：集合框架（13 ~ 24）
13. **`ArrayList` vs `LinkedList`？** → 动态数组（随机访问 $O(1)$、1.5 倍扩容）vs 双向链表（访问 $O(n)$、Cache Miss 高），99% 首选 `ArrayList`。
14. **Fail-Fast vs Fail-Safe？** → `modCount != expectedModCount` 抛 `ConcurrentModificationException` vs 并发集合弱一致/副本遍历。
15. **`HashMap` 1.7 vs 1.8 区别？** → 1.7 数组+链表（头插扩容易死循环）；1.8 数组+链表（尾插）+红黑树 + 高低位拆分扩容。
16. **`HashMap` 容量为何必须是 2 的幂次？** → 用 `(n - 1) & hash` 替代 `%` 取模，且扩容只需看 `e.hash & oldCap` 一位即可高低位拆分。
17. **`HashMap` 树化阈值 8、退化 6、最小数组 64？** → 泊松分布防正常碰撞误树化；6~8 留缓冲防抖动；`< 64` 优先扩容打散而非建树。
18. **`HashMap` 默认负载因子为何 0.75？** → 空间利用率与哈希冲突率的经典折中。
19. **`ConcurrentHashMap` 1.7 vs 1.8？** → 1.7 `Segment` 分段锁（默认 16）；1.8 弃分段锁，改 **CAS + 桶头 `synchronized` + `ForwardingNode` 多线程协助扩容**。
20. **`ConcurrentHashMap` 为何禁止 `null` 键值？** → 消除并发下 `get()` 返回 `null` 无法区分“键不存在”还是“值为 null”的二义性。
21. **`LinkedHashMap` 如何实现 LRU？** → 构造传 `accessOrder = true`（访问即移至队尾）+ 重写 `removeEldestEntry()` 淘汰队头。
22. **`TreeMap` 与 `TreeSet` 去重依据？** → 底层红黑树，严格依据 `compareTo()`/`compare()` 返回 `0` 判重，不看 `hashCode()`。
23. **`CopyOnWriteArrayList` 原理与缺陷？** → 写时加锁拷贝新数组再切 `volatile` 引用，读完全无锁；缺点是内存翻倍与弱一致，只适合读多写极少小集合。
24. **阻塞队列家族对比？** → `ArrayBlockingQueue`（有界单锁）、`LinkedBlockingQueue`（读写双锁，默认无界易 OOM）、`SynchronousQueue`（0 容量直传）、`DelayQueue`（延迟堆）。

## 模块三：JUC 并发编程与锁（25 ~ 38）
25. **`sleep()` 与 `wait()` 核心区别？** → `sleep()` 属 `Thread` **不释放锁**；`wait()` 属 `Object` 必须在 `synchronized` 内且**释放锁**。
26. **JMM 三大特性与 Happens-Before？** → 原子性、可见性、有序性；`volatile` 写先行于读、解锁先行于加锁。
27. **`volatile` 底层原理与局限？** → 内存屏障 + x86 `lock` 指令刷缓存并触发 MESI 失效；保证可见性与有序性，**不保证复合操作（如 `i++`）原子性**。
28. **`synchronized` 底层实现？** → 代码块靠 `monitorenter`/`monitorexit`，底层关联 `ObjectMonitor`（`_owner`、`_EntryList`、`_WaitSet`）。
29. **`synchronized` 锁升级路径？** → 无锁 → 偏向锁（JDK 15+ 默认废弃）→ 轻量级锁（CAS 自旋）→ 重量级锁（OS 互斥量阻塞），一般不可逆。
30. **`ReentrantLock` vs `synchronized`？** → 均是可重入独占锁；`ReentrantLock` 基于 AQS，支持**公平锁、可中断、超时 `tryLock`、多 `Condition` 队列**。
31. **AQS 核心原理？** → `volatile int state` + CLH 双向队列 + CAS + `LockSupport.park/unpark`，模板方法分独占与共享模式。
32. **CAS 缺陷与 ABA 解法？** → ABA 问题（用 `AtomicStampedReference` 加版本号）、自旋耗 CPU、单变量限制。
33. **`LongAdder` 为何比 `AtomicLong` 快？** → `base + Cell[]` 分段累加分散热点 + `@Contended` 填充防 CPU 缓存行伪共享。
34. **`ThreadLocal` 内存泄漏根因？** → `ThreadLocalMap` 的 Entry 是**弱引用 Key + 强引用 Value**，线程池复用线程长期存活，必须在 `finally` 调用 `remove()`。
35. **`ThreadPoolExecutor` 7 大参数与执行流程？** → 核心线程 → 阻塞队列 → 非核心线程 → 拒绝策略；严禁使用 `Executors` 防无界队列/无界线程 OOM。
36. **线程池参数估算与动态调参？** → CPU 密集 $N+1$、I/O 密集约 $2N$，以压测为准；通过 `setCorePoolSize`/`setMaximumPoolSize` + 配置中心动态调整。
37. **`CompletableFuture` 最大避坑点？** → 严禁省略线程池参数（默认用全局 `ForkJoinPool.commonPool()`），父子嵌套禁用同一线程池防死锁。
38. **JDK 21 虚拟线程核心与 Pinning 坑？** → 用户态 M:N 调度自动 Unmount 适配高并发 I/O；JDK 21 在 `synchronized` 内阻塞会钉住载体线程，改用 `ReentrantLock`。

## 模块四：JVM 与调优（39 ~ 50）
39. **运行时数据区与元空间？** → 私有（PC/虚拟机栈/本地方法栈）+ 共享（堆/元空间）；元空间用本地内存替代永久代防固定上限 OOM。
40. **对象内存布局与指针压缩？** → 对象头（Mark Word 8B + Klass 4B）+ 实例数据 + 8 字节对齐填充；堆超过 **32GB** 指针压缩失效。
41. **逃逸分析与 TLAB？** → 未逃逸对象可栈上标量替换（零 GC）；TLAB 在 Eden 给每线程划私有缓冲实现无锁快速分配。
42. **GC Roots 有哪些？** → 栈帧局部变量、JNI 引用、类静态属性、常量引用、同步锁持有对象。
43. **Java 四种引用？** → 强（不回收）、软（OOM 前回收，做缓存）、弱（下次 GC 必收，如 `ThreadLocal` Key）、虚（仅回收通知，清理堆外内存）。
44. **三色标记漏标如何解决？** → CMS 用**增量更新**（记黑→白新增引用）；G1 用 **SATB 原始快照**（记灰→白删除引用）。
45. **CMS vs G1 vs 分代 ZGC？** → CMS 有碎片已移除；G1 分 Region 无碎片停顿可控（JDK 11/17 默认）；JDK 21 分代 ZGC 亚毫秒 `<1ms` 停顿。
46. **G1 调优避坑？** → 勿手动 `-Xmn` 写死新生代；警惕超 `Region/2` 的 Humongous 巨型对象触发提前 Mixed GC / Full GC。
47. **类加载过程与双亲委派？** → 加载→验证→准备（赋零值）→解析→初始化；双亲委派防核心类篡改，**JDBC SPI / Tomcat / OSGi** 打破了它。
48. **常见 5 种 OOM？** → `Heap space`、`Metaspace`、`GC overhead limit exceeded`、`Direct buffer memory`、`unable to create new native thread`。
49. **容器里 Exit Code 137 是什么？** → Linux OOM Killer 杀进程，因堆外内存 + `-Xmx` 超过容器限额，`-Xmx` 应设为容器内存的 **65%~75%**。
50. **线上 CPU 100% / Full GC 排查？** → `top -Hp` + `jstack` / Arthas `thread -n 3` 定位 CPU；`jstat -gcutil` + 摘流 `jmap -dump` + MAT 支配树查泄漏。

## 模块五：Spring / Spring Boot / MyBatis（51 ~ 64）
51. **`BeanFactory` vs `FactoryBean`？** → 前者是 IoC 容器顶层接口；后者是生产复杂对象的特殊 Bean（加 `&` 前缀取本身）。
52. **Spring Bean 生命周期核心链路？** → 实例化 → 属性填充 → Aware → `BeanPostProcessor` 前置 → 初始化 → 后置（AOP 代理）→ 使用 → 销毁。
53. **单例 Bean 线程安全吗？** → 无状态安全，有可变成员变量不安全；改局部变量、`ThreadLocal` 或 `prototype`。
54. **三级缓存解循环依赖？为何不能二级？** → 一级成品、二级半成品、三级 `ObjectFactory`；三级缓存是为了兼容 AOP 延迟代理，构造器注入无法解决（用 `@Lazy` 或重构）。
55. **多 AOP 切面顺序？** → `@Order` 数字越小优先级越高，洋葱模型外包内（分布式锁切面优先级必须高于 `@Transactional`）。
56. **事务传播 `REQUIRED` / `REQUIRES_NEW` / `NESTED`？** → 同事务共回滚 / 挂起外部新建独立事务（防连接池死锁）/ 外部事务内 Savepoint 子事务。
57. **`@Transactional` 失效 8 大坑？** → 同类 `this` 自调用、非 `public` 方法、吞异常、抛出 Checked 异常未配 `rollbackFor`、跨线程、`final`、未托管、MyISAM。
58. **Spring MVC 核心流程？** → `DispatcherServlet` → `HandlerMapping` → `HandlerAdapter`（拦截器+参数解析）→ Controller → `HttpMessageConverter` 写 JSON。
59. **`Filter` vs `Interceptor` vs AOP？** → 执行顺序 `Filter`（Servlet URL 层）→ `Interceptor`（MVC 路由层）→ `AOP`（Bean 方法层）。
60. **Spring Boot 自动装配原理？** → `@EnableAutoConfiguration` 加载 `AutoConfiguration.imports` 清单 + `@Conditional` 系列条件注解按需装配。
61. **Spring 事务发事件坑？** → 用 `@TransactionalEventListener(AFTER_COMMIT)` 确保 DB 提交后再触发下游，防下游查不到刚插入的数据。
62. **MyBatis `#{}` vs `${}`？** → `#{}` 预编译防 SQL 注入；`${}` 字符串拼接有注入风险（仅用于表名/排序列且必须严格白名单校验）。
63. **MyBatis 一二级缓存？** → 一级 `SqlSession` 级（Spring 非事务下每次新建不生效）；二级 Namespace 级多表 JOIN 极易脏读，生产禁用改用 Redis。
64. **PageHelper 分页插件原理与坑？** → 拦截 `Executor.query()` 读 `ThreadLocal` 改写 SQL；`startPage()` 后若未执行 SQL 会污染同线程下一次查询。

## 模块六：MySQL 数据库与索引（65 ~ 76）
65. **一条更新 SQL 执行流程？** → 连接器→分析器→优化器→执行器→InnoDB（写 Undo Log → 改 Buffer Pool → Redo `prepare` → 写 Binlog → Redo `commit`）。
66. **为何用 B+Tree 而非 Hash / B-Tree？** → 矮胖 3 层支撑约 2000 万行（最多 3 次磁盘 I/O），非叶子不存数据扇出大，叶子双向链表极利范围查。
67. **聚簇索引、回表、覆盖索引、ICP？** → 主键叶子存整行；二级叶子存主键需回表；所需列全在二级索引即覆盖索引（`Using index`）；ICP 在引擎层提前过滤减回表。
68. **为何推荐自增主键不用随机 UUID？** → 顺序尾插防 B+Tree 频繁页分裂，且体积小不膨胀所有二级索引。
69. **联合索引最左前缀与设计原则？** → 从最左列连续匹配，范围查询右侧列不走定位；高频等值与高区分度列放最左。
70. **索引失效高频坑？** → 索引列函数/计算、隐式类型转换（字符串传数字）、左模糊 `%abc`、违背最左前缀、`OR` 含无索引列、扫描占比过高。
71. **`EXPLAIN` 关键字段？** → `type`（`const > eq_ref > ref > range > index > ALL`）与 `Extra`（`Using index` 优，`Using filesort`/`Using temporary` 危）。
72. **ACID 分别靠什么实现？** → A 靠 Undo Log，D 靠 Redo Log，I 靠锁 + MVCC，C 是最终目标。
73. **MVCC 原理与 RC/RR 区别？** → 隐藏列 + Undo 版本链 + ReadView；**RC 每次 SELECT 生成新 ReadView，RR 仅首次生成并复用**。
74. **InnoDB 如何防幻读？** → 快照读靠 MVCC，当前读在 RR 下靠**临键锁（Next-Key Lock = 记录锁 + 间隙锁）**封锁插入间隙；无索引会退化锁全表。
75. **三大日志与两阶段提交（2PC）？** → Redo 保崩溃恢复、Undo 保回滚/MVCC、Binlog 保主从与归档；2PC 保证 Redo 与 Binlog 一致防主从分裂。
76. **深度分页与主从延迟解法？** → 深度分页用**游标法（`id > last_id`）**或**延迟关联覆盖索引**；主从延迟开并行复制 + 强一致读强制走主库。

## 模块七：Redis 缓存实战（77 ~ 86）
77. **Redis 为何这么快？** → 纯内存 + 单线程无锁无切换 + `epoll` I/O 多路复用 + 紧凑数据结构（SDS / `listpack` / SkipList / 渐进式 Rehash）。
78. **RDB vs AOF vs 混合持久化？** → RDB 快照恢复快但易丢数据（`fork` COW）；AOF 最多丢 1 秒但体积大；生产必开 **4.0+ 混合持久化**。
79. **过期删除与内存淘汰策略？** → 惰性删除 + 定期抽样；8 种淘汰策略生产缓存首选 **`allkeys-lru`** 或 **`allkeys-lfu`**。
80. **Redis 6.0 多线程为什么依然安全？** → 仅网络读写/解析多线程，**命令执行仍严格单线程**。
81. **缓存穿透、击穿、雪崩解法？** → 穿透（布隆过滤器 + 空值短 TTL）；击穿（互斥锁 / 逻辑过期异步刷新）；雪崩（随机 TTL + 集群高可用 + 本地缓存限流）。
82. **DB 与缓存双写一致性？** → Cache Aside（**先更 DB，再删缓存**）+ **Canal 监听 Binlog 异步删缓存**兜底失败。
83. **Redisson 分布式锁原理？** → `Hash` 可重入 + Lua 原子加解锁 + 看门狗每 10s 自动续期（**注意：显式传 `leaseTime` 不会启动看门狗**）。
84. **Redlock 争议与强一致替代？** → 受 JVM Full GC 停顿与时钟跳跃影响，Redisson 已废弃；普通业务用单主从 + DB 幂等，强一致锁选 **etcd / ZooKeeper**。
85. **哨兵脑裂与 Cluster 16384 槽？** → 脑裂配 `min-replicas-to-write 1` + `max-lag`；16384 槽让 Gossip 心跳位图仅占 2KB。
86. **大 Key / 热 Key 治理与变慢排查？** → 大 Key 拆分并用 `UNLINK` 异步删；热 Key 上 Caffeine 本地缓存或拆后缀副本；变慢查 `SLOWLOG`/大 Key/THP 透明大页/Swap。

## 模块八：消息队列 MQ（87 ~ 93）
87. **Kafka / RocketMQ / RabbitMQ 选型？** → 日志大数据超高吞吐选 Kafka；核心交易/事务/延迟首选 RocketMQ；低延迟灵活路由选 RabbitMQ。
88. **MQ 如何保证全链路不丢失？** → 生产同步确认（`acks=all`）+ Broker 同步刷盘多副本 + 消费关闭自动提交业务完再手动 ACK。
89. **消费端幂等 4 板斧？** → DB 唯一索引（最稳）、同事务防重表、状态机乐观锁条件更新、Redis `SETNX`。
90. **局部顺序消费怎么实现？** → 生产按 `order_id` 哈希进同一分区/队列 + 消费端单线程（或内部哈希内存队列）串行消费 + 毒丸转死信防阻塞。
91. **百万级消息积压且消费者数已等于分区数怎么办？** → 停慢消费修 Bug → 建 10 倍分区临时 Topic → 轻量转发程序搬运 → 扩 10 倍消费者极速消化。
92. **RocketMQ 事务消息原理？** → Half 半消息 → 执行本地 DB 事务 → Commit/Rollback + 超时 Broker 定时状态回查。
93. **Kafka 百万高吞吐 5 大原因？** → 磁盘顺序写 + OS Page Cache + 零拷贝 `sendfile` + 批量压缩 + Partition 并行。

## 模块九：微服务与分布式架构（94 ~ 100）
94. **CAP 与 BASE 理论？** → 分布式必选 P，网络分区时在 C（ZK/etcd）与 A（Eureka/Nacos AP）间二选一；BASE 追求最终一致。
95. **分布式事务 4 方案对比？** → 2PC 强一致但阻塞性能差；Seata AT 无侵入；TCC 高性能但侵入重（防空回滚/幂等/悬挂）；**本地消息表/MQ 事务消息最主流**。
96. **Nacos vs Eureka vs ZooKeeper？** → Nacos 支持 AP/CP 切换 + 配置中心 + 2.x gRPC 长连接推送，是当前绝对主流。
97. **4 种限流算法与熔断三态？** → 固定窗口（临界突刺）、滑动窗口（Sentinel）、漏桶（匀速）、令牌桶（允许突发）；熔断器关闭→打开→半开探测。
98. **一致性 Hash 为何加虚拟节点？** → 解决物理节点少时哈希环分布不均导致的数据倾斜与宕机雪崩。
99. **雪花算法时钟回拨解法？** → 小幅回拨 `sleep` 等待；大幅回拨切备用 WorkerId 或改用启动自增秒数 / 美团 Leaf 号段。
100. **全链路灰度发布如何落地？** → 网关按规则染色打标（`env=gray`）→ RPC/HTTP/MQ 全链路透传 → 负载均衡优先匹配灰度节点，无灰度则兜底回基线。

---

## 附：项目难点 STAR 包装公式 & 高情商反问话术

### 1. 项目难点 STAR 包装公式（30 秒抓人眼球）
- **S（痛点场景）**：明确业务量级与痛点（如“日均 50 万单、大促峰值 5000 QPS，原接口 RT 飙到 2s 且偶发超卖”）。
- **T（个人职责）**：明确你主导了什么模块（避开“我们团队一起做了”）。
- **A（核心动作）**：只讲 2~3 个最硬核的工程改造（如“Redis+Lua 预扣 + MQ 削峰 + 索引覆盖改造 + Canal 异步删缓存”）。
- **R（量化结果）**：给出前后可对比的硬指标（如“P99 从 1.8s 降至 65ms，峰值稳定承载 8000 QPS，零超卖零资损”）。

### 2. 高情商反问面试官清单
- **一面（技术同事）**：“团队目前核心业务系统的 QPS 量级和主要技术栈演进方向是什么？平时线上遇到最多的是哪类性能或稳定性挑战？”
- **二面（架构师 / TL）**：“如果我有幸加入，前 3 个月团队最希望我优先承接并解决哪一块核心痛点？”
- **三面（研发总监 / HRBP）**：“这个业务线未来 1~2 年的核心发力点在哪里？团队对高阶后端工程师的成长与晋升评价标准最看重哪些维度？”
