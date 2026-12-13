---
title: 03 · JUC 并发编程与锁机制（高频 18 题）
order: 3
---

# 03 · JUC 并发编程与锁机制（高频 18 题）

> 并发编程是区分初级和中高级 Java 工程师的核心分水岭。面试官极爱沿着「JMM → `volatile` → `synchronized` 锁升级 → AQS → `ThreadLocal` → 线程池」一路连环深挖。本篇 18 题逐一拆透底层源码与生产排障要点。

## Q1. 进程、线程与协程（JDK 21 虚拟线程）有什么区别？
`⭐⭐ 高频`

**一句话结论**：进程是操作系统**资源分配**的最小单位；线程是 **CPU 调度**的最小单位；协程/虚拟线程是由 JVM 在**用户态调度**的轻量级执行单元，无内核态切换开销，专治高并发阻塞 I/O。

**核心原理与要点**：

| 维度 | 进程 | 平台线程（Platform Thread） | 虚拟线程（JDK 21 Virtual Thread） |
| :--- | :--- | :--- | :--- |
| 调度层级 | 操作系统内核 | 操作系统内核（1:1 映射 OS 线程） | JVM 用户态（M:N 挂载到少量载体线程） |
| 内存开销 | 独立地址空间（MB~GB 级） | 默认线程栈约 1 MB | 初始仅数百字节，按需在堆中弹性伸缩 |
| 切换成本 | 高（页表/TLB 刷新） | 中（用户态 ↔ 内核态上下文切换） | 极低（用户态栈帧挂起/恢复） |
| 适用场景 | 强隔离多服务 | CPU 密集计算、常规并发 | **海量高并发 I/O 阻塞场景（万级长连接）** |

**面试官连环追问**：
- **问：JDK 21 虚拟线程有什么线上踩坑点？**
  - **答**：最经典的是 **Pinning（载体线程钉住）**——在 JDK 21 中，若虚拟线程在 `synchronized` 代码块或 JNI 方法内发生阻塞 I/O，无法从载体线程卸载，会占死宝贵的载体线程导致吞吐暴跌（可用 `-Djdk.tracePinnedThreads=full` 排查，改用 `ReentrantLock` 规避，JDK 24 JEP 491 已彻底解决）；另外不要用固定线程池去池化虚拟线程，限流应改用 `Semaphore`。

---

## Q2. Java 线程的 6 种生命周期状态是什么？`sleep()`、`wait()`、`yield()`、`join()` 有何区别？
`⭐⭐⭐ 必考`

**一句话结论**：`Thread.State` 定义了 `NEW`、`RUNNABLE`、`BLOCKED`、`WAITING`、`TIMED_WAITING`、`TERMINATED` 6 种状态；最核心区别在于 **`sleep()` 不释放锁，`wait()` 会释放锁**。

**核心原理与要点**：
- **`BLOCKED` vs `WAITING`**：`BLOCKED` 专指等待进入 `synchronized` 监视器锁的阻塞状态；调用 `LockSupport.park()`（如 `ReentrantLock.lock()`）、`Object.wait()`、`Thread.join()` 进入的是 `WAITING` / `TIMED_WAITING`。

| 方法 | 所属类 | 是否释放锁 | 唤醒方式 |
| :--- | :--- | :--- | :--- |
| `sleep(ms)` | `Thread` 静态方法 | **不释放锁** | 超时自动醒或 `interrupt()` |
| `wait()` | `Object` 实例方法（必须在 `synchronized` 内） | **释放锁** | `notify()`/`notifyAll()` 或超时/中断 |
| `yield()` | `Thread` 静态方法 | **不释放锁** | 让出当前 CPU 时间片，仍处于 `RUNNABLE` |
| `join()` | `Thread` 实例方法（底层是 `wait()`） | 释放目标线程对象锁 | 等待目标线程执行结束 |

**面试官连环追问**：
- **问：为什么 `wait()`、`notify()` 要定义在 `Object` 类而不是 `Thread` 类中？**
  - **答**：因为 Java 的监视器锁（Monitor）是绑定在**任意对象**上的，而非线程本身。一个线程可以同时持有多个对象的锁，等待/唤醒针对的是“某个锁对象的等待队列”，因此必须由锁对象本身调用。

---

## Q3. 什么是 JMM（Java 内存模型）？三大并发特性与 Happens-Before 规则是什么？
`⭐⭐⭐ 必考`

**一句话结论**：JMM 屏蔽了不同硬件和操作系统的内存访问差异，通过**主内存 + 线程私有工作内存**的抽象规范了多线程读写共享变量的可见性与有序性，核心落脚点是 **Happens-Before（先行发生）原则**。

**核心原理与要点**：
- **三大并发特性**：
  1. **原子性**：操作不可分割（`synchronized`、`Lock`、`Atomic*`）。
  2. **可见性**：一个线程修改共享变量，其他线程立刻可见（`volatile`、`synchronized`、`final`）。
  3. **有序性**：禁止编译器与 CPU 指令重排序（`volatile`、`synchronized`）。
- **高频 Happens-Before 规则**：
  - 程序次序规则（单线程内按代码语义有序，允许无数据依赖重排）。
  - `volatile` 变量规则：对一个 `volatile` 变量的写，先行发生于后续对它的读。
  - 监视器锁规则：解锁操作先行发生于后续对同一锁的加锁。
  - 传递性：若 A 先行于 B，B 先行于 C，则 A 先行于 C。

**面试官连环追问**：
- **问：JMM 和 JVM 运行时数据区（堆、栈、方法区）是一回事吗？**
  - **答**：**不是！** JVM 内存结构是物理/逻辑上的内存区域划分（堆、栈、元空间）；JMM 是并发编程规范（抽象概念），其中“主内存”大致对应堆中的对象实例，“工作内存”大致对应 CPU 高速缓存、寄存器与虚拟机栈帧。

---

## Q4. `volatile` 的底层实现原理是什么？为什么它不能保证原子性？
`⭐⭐⭐ 必考`

**一句话结论**：`volatile` 保证**可见性**与**禁止指令重排序**（底层靠 JVM 内存屏障和 x86 `lock addl` 指令实现），但无法保证复合操作（如 `i++`）的原子性。

**核心原理与要点**：
- **可见性原理**：对 `volatile` 变量执行写操作时，CPU 会执行带 `lock` 前缀的指令——将当前 CPU 缓存行立即刷回主内存，并通过 **MESI 缓存一致性协议**使其他 CPU 核中缓存了该地址的缓存行失效，迫使其他线程重新从主内存读取最新值。
- **有序性原理（4 种内存屏障）**：
  - 写前加 `StoreStore`，写后加 `StoreLoad`（禁止写与前面写、后面读写重排）。
  - 读后加 `LoadLoad` + `LoadStore`（禁止读与后面读写重排）。
- **为什么 `volatile int i = 0; i++` 不安全**：`i++` 对应三条字节码指令（`getstatic` 读 → `iadd` 加 1 → `putstatic` 写）。线程 A 和 B 可能同时读到 `0`，各自加 1 后写回 `1`，发生更新丢失。
- **经典应用**：双重检查锁定单例模式（DCL）中，`private static volatile Singleton instance;` 防止 `new Singleton()` 的三步（分配内存 → 初始化对象 → 引用赋值）发生指令重排，避免其他线程拿到**半初始化对象**。

**面试官连环追问**：
- **问：既然 `volatile` 不保证原子性，那 `i++` 在高并发下怎么改？**
  - **答**：低中并发用 `AtomicInteger`（底层 CAS）；超高并发写热点（如监控打点计数器）用 `LongAdder`（分段累加降低 CAS 冲突）。

---

## Q5. `synchronized` 的底层实现原理是什么？
`⭐⭐⭐ 必考`

**一句话结论**：`synchronized` 依赖 JVM 字节码指令与对象头中的 **Monitor（监视器锁）** 实现——同步代码块用 `monitorenter` / `monitorexit`，同步方法靠方法表的 `ACC_SYNCHRONIZED` 标志。

**核心原理与要点**：
- **字节码层**：编译同步代码块时，会生成 1 个 `monitorenter` 和 2 个 `monitorexit`（正常退出 1 个 + 异常退出兜底 1 个，确保抛异常也能自动释放锁）。
- **Monitor（`ObjectMonitor`）核心结构**：
  - `_owner`：当前持有锁的线程指针。
  - `_recursions`：重入次数计数器（每次重入 +1，退出 -1，归 0 释放锁）。
  - `_EntryList`：竞争锁失败进入 `BLOCKED` 状态的线程队列。
  - `_WaitSet`：调用 `wait()` 主动释放锁并进入 `WAITING` 状态的线程队列。

**面试官连环追问**：
- **问：`synchronized` 修饰静态方法、实例方法和代码块，锁的对象分别是什么？**
  - **答**：实例方法锁当前对象 `this`；静态方法锁当前类的 `Class` 对象（全局类锁）；代码块锁括号内指定的对象。两者互不互斥（类锁和对象锁是两把不同的锁）。

---

## Q6. `synchronized` 锁升级全过程是怎样的？为什么 JDK 15 要废弃偏向锁？
`⭐⭐⭐ 必考`

**一句话结论**：JDK 6 引入锁升级机制以降低内核态切换开销：**无锁 → 偏向锁 → 轻量级锁（CAS 自旋）→ 重量级锁（OS 互斥量挂起）**，且升级一般不可逆。

**核心原理与要点**：
```mermaid
flowchart LR
    A["无锁 (001)"] -->|"单线程首次进入"| B["偏向锁 (101, 记录线程ID)"]
    B -->|"出现其他线程轻度竞争"| C["撤销偏向 -> 轻量级锁 (00, CAS自旋)"]
    C -->|"竞争加剧/自旋超限"| D["膨胀为重量级锁 (10, Monitor阻塞)"]
```
1. **偏向锁**：大多数锁总由同一线程反复获取。首次加锁通过 CAS 在对象头 Mark Word 写入当前线程 ID，后续重入只需比对线程 ID，几乎零开销。
2. **轻量级锁**：当有第二条线程来竞争时，撤销偏向锁并升级为轻量级锁——在线程栈帧创建 `Lock Record`，通过 CAS 将对象头 Mark Word 替换为指向 `Lock Record` 的指针；失败线程自适应自旋等待。
3. **重量级锁**：自旋超过一定次数或竞争线程增多时，膨胀为指向堆外 `ObjectMonitor` 的重量级锁，未抢到锁的线程挂起进入内核态等待。
- **其他 JVM 锁优化**：**锁消除**（逃逸分析发现局部对象如方法内 `StringBuffer` 不会被其他线程访问，直接去掉锁）、**锁粗化**（循环内反复对同一对象加解锁，合并到循环外部一次加锁）。
- **为何 JDK 15 默认禁用/废弃偏向锁（JEP 374）**：现代业务多为高并发多线程场景（且传统同步集合 `Vector`/`Hashtable` 已被淘汰），偏向锁撤销需要等待全局 Safepoint 触发 STW，维护成本远超收益。

**面试官连环追问**：
- **问：如果对一个已经处于偏向锁状态的对象调用了 `hashCode()`，会发生什么？**
  - **答**：对象的 Identity HashCode 需要存放在 Mark Word 中，而偏向锁状态下的 Mark Word 已经存了线程 ID 放不下哈希值，因此一旦调用 `System.identityHashCode()` 或默认 `Object.hashCode()`，会立即撤销偏向锁并膨胀为轻量级或重量级锁。

---

## Q7. `ReentrantLock` 与 `synchronized` 的核心区别？怎么选型？
`⭐⭐⭐ 必考`

**一句话结论**：两者都是**可重入独占锁**。`synchronized` 是 JVM 原生关键字、自动释放不易出错；`ReentrantLock` 是 JDK 层面基于 AQS 实现的 API 锁，支持**公平锁、可中断、超时获取、多条件队列（`Condition`）**。

**核心原理与要点**：

| 对比维度 | `synchronized` | `ReentrantLock` |
| :--- | :--- | :--- |
| 实现层面 | JVM 关键字（C++ Monitor） | JDK API（Java AQS） |
| 释放锁方式 | 自动释放（异常也释放） | 必须在 `finally` 中手动 `unlock()` |
| 公平性 | 仅支持非公平锁 | 默认非公平，构造传 `true` 支持**公平锁** |
| 响应中断 / 超时 | 不支持 | `lockInterruptibly()` / `tryLock(timeout)` |
| 条件等待队列 | 仅 1 个 `_WaitSet`（`notifyAll` 唤醒全部） | 可创建多个 `Condition`，实现精准分组唤醒 |

**面试官连环追问**：
- **问：为什么 `ReentrantLock` 默认使用非公平锁？**
  - **答**：非公平锁允许刚到达的线程直接 CAS 插队抢锁，避免了“唤醒队头阻塞线程 → 内核上下文切换”的巨大延迟，**吞吐量远高于公平锁**；只有在严格防线程饥饿的场景才开启公平锁。

---

## Q8. AQS（`AbstractQueuedSynchronizer`）的底层核心原理是什么？
`⭐⭐⭐ 必考`

**一句话结论**：AQS 是 JUC 同步器的公共骨架（`ReentrantLock`、`Semaphore`、`CountDownLatch` 均基于它），核心由 **`volatile int state` 同步状态 + CLH 变体双向同步队列 + CAS 原子操作 + `LockSupport.park/unpark`** 构成。

**核心原理与要点**：
- **核心设计（模板方法模式）**：AQS 封装了排队、阻塞、唤醒等通用逻辑，子类只需重写 `tryAcquire`/`tryRelease`（独占模式）或 `tryAcquireShared`/`tryReleaseShared`（共享模式）。
- **加锁与排队流程**：
  1. 线程尝试通过 CAS 修改 `state`（如从 `0` 改为 `1`），成功则记录 `exclusiveOwnerThread` 直接返回。
  2. 失败则将当前线程封装为 `Node`，通过 CAS 尾插进入 CLH 双向链表。
  3. 节点在队列中自旋检查前驱是否为头节点（若是则再试一次抢锁），否则调用 `LockSupport.park()` 挂起等待。
  4. 持有锁的线程释放锁把 `state` 归 `0` 后，调用 `LockSupport.unpark()` 唤醒后继有效节点。

**面试官连环追问**：
- **问：CLH 队列为什么采用双向链表，且唤醒时从尾向头遍历找有效节点？**
  - **答**：双向链表方便判断前驱节点状态（如跳过已取消的 `CANCELLED` 节点）；入队时是先 CAS 设置 `tail` 再建立 `prev.next = node`，瞬间可能存在 `next == null` 但 `prev` 已连好的中间态，因此从 `tail` 往 `head` 顺着 `prev` 找绝对不会漏掉刚入队的节点。

---

## Q9. CAS 的底层原理是什么？有什么缺陷？如何解决 ABA 问题？
`⭐⭐⭐ 必考`

**一句话结论**：CAS（Compare-And-Swap）是一种**乐观无锁并发原语**，底层依赖 CPU 单条原子指令（x86 为 `lock cmpxchg`），存在 **ABA 问题、高竞争自旋耗 CPU、只能保单变量原子性**三大缺陷。

**核心原理与要点**：
- **核心三要素**：内存偏移地址 `V`、预期旧值 `A`、目标新值 `B`；仅当 `V == A` 时才将 `V` 更新为 `B`，整个比较并交换由硬件保证原子性。
- **三大缺陷与解法**：
  1. **ABA 问题**：值从 `A -> B -> A`，CAS 误以为没变过。**解法**：引入版本号或时间戳，使用 `AtomicStampedReference`（带整数版本号）或 `AtomicMarkableReference`（带布尔标记）。
  2. **自旋开销大**：高并发热点下反复 CAS 失败空转 CPU。**解法**：改用 `LongAdder` 分段分散热点，或退回悲观锁。
  3. **单变量限制**：无法同时原子更新两个变量。**解法**：把多个变量封装成不可变对象，用 `AtomicReference` 整体 CAS 替换。

**面试官连环追问**：
- **问：如果只是普通计数器加减，ABA 问题有影响吗？什么业务场景下 ABA 才会出大事故？**
  - **答**：纯数值计数通常无影响；但在**无锁栈/链表节点复用、库存/账户状态流转**等场景会出严重 Bug（例如链表头节点 A 被弹出后又重新压回，期间后面的节点早已变了，CAS 误判头节点未变导致链表断裂）。

---

## Q10. `AtomicLong` 和 `LongAdder` 的区别是什么？为什么 `LongAdder` 更快？
`⭐⭐ 高频`

**一句话结论**：`AtomicLong` 所有线程竞争同一个 `volatile long value` 做 CAS，高并发下自旋冲突严重；`LongAdder` 采用**空间换时间 + 分段累加**（`base + Cell[]`），把写热点分散到多个槽位，性能可提升数倍。

**核心原理与要点**：
- **核心机制**：低并发时直接 CAS 更新 `base`；一旦出现竞争，按线程哈希把增量路由到 `Cell[]` 数组的不同槽位独立 CAS 累加；最终 `sum()` 遍历求和 `base + sum(Cell[])`。
- **防伪共享（False Sharing）**：`Cell` 类上标注了 `@jdk.internal.vm.annotation.Contended`，JVM 会自动在其前后填充空白字节（Padding），确保每个 `Cell` 独占一个 64 字节 CPU 缓存行，彻底消除多核缓存行反复失效的性能抖动。
- **权衡**：`LongAdder.sum()` 不是强一致快照（适合 QPS 统计、监控计数）；需要全局唯一递增序列号时仍用 `AtomicLong`。

**面试官连环追问**：
- **问：什么是 CPU 伪共享（False Sharing）？还有哪些框架用到了缓存行填充？**
  - **答**：两个不相关的变量恰好落在同一个 64 字节 CPU Cache Line 中，线程 A 修改变量 X 会导致线程 B 所在核心的整个缓存行失效（即便 B 只读变量 Y），造成缓存乒乓抖动。除了 `LongAdder`、`ConcurrentHashMap.CounterCell`，高性能无锁队列 **Disruptor** 的 `Sequence` 也大量使用缓存行填充。

---

## Q11. `ThreadLocal` 的底层原理是什么？为什么会发生内存泄漏？
`⭐⭐⭐ 必考`

**一句话结论**：每个 `Thread` 内部持有一个 `ThreadLocalMap`，以 **`ThreadLocal` 实例的弱引用为 Key、业务对象为 Value** 实现线程隔离；内存泄漏源于 **Key 被 GC 回收变为 `null` 后，强引用的 Value 仍被活着的线程持有**。

**核心原理与要点**：
```mermaid
flowchart LR
    T["Thread (线程池复用，长期存活)"] -->|"强引用"| M["ThreadLocalMap"]
    M -->|"强引用"| E["Entry"]
    E -->|"弱引用 (GC后变null)"| K["ThreadLocal 实例"]
    E -->|"强引用 (无法回收!)"| V["Value 业务对象"]
```
- **为什么 Key 设计成弱引用**：如果 Key 是强引用，即便业务代码把 `ThreadLocal` 局部引用置空，只要线程不销毁，`ThreadLocal` 和 `Value` 都永远无法回收；改成弱引用后，至少 `ThreadLocal` 本身能被回收，且 `ThreadLocalMap` 在后续 `get()`/`set()`/`remove()` 时会顺手清理 `key == null` 的脏 Entry。
- **线程池场景两大风险**：
  1. **内存泄漏**：核心线程长期不销毁，若不主动清理，脏 Entry 里的 Value 一直占内存直到 OOM。
  2. **脏数据串号**：线程复用后，下一次请求可能读到上一次请求残留的用户上下文（如租户 ID / 登录态）！
- **铁律**：在 `try-finally` 中**强制调用 `threadLocal.remove()`**。跨线程透传上下文用阿里开源的 `TransmittableThreadLocal`（TTL），因为 JDK 自带的 `InheritableThreadLocal` 仅在 `new Thread()` 时拷贝一次，对复用线程的线程池无效。

**面试官连环追问**：
- **问：`ThreadLocalMap` 发生哈希冲突时怎么解决？和 `HashMap` 一样用链表吗？**
  - **答**：不一样！`ThreadLocalMap` 采用**开放地址法（线性探测法）**，冲突时直接往数组下一个空槽放，因为通常单线程绑定的 `ThreadLocal` 数量很少，线性探测省去了链表节点内存开销；同时它用黄金分割数 `0x61c88647` 作为哈希增量让分布极其均匀。

---

## Q12. `ThreadPoolExecutor` 的 7 大核心参数与任务执行完整流程是什么？
`⭐⭐⭐ 必考`

**一句话结论**：核心参数为 `corePoolSize`、`maximumPoolSize`、`keepAliveTime`、`unit`、`workQueue`、`threadFactory`、`handler`；执行顺序铁律是 **核心线程 → 阻塞队列 → 非核心线程 → 拒绝策略**。

**核心原理与要点**：
```mermaid
flowchart TD
    S["submit / execute 提交任务"] --> C1{"运行线程数 < corePoolSize?"}
    C1 -->|"是"| A1["创建核心线程立即执行"]
    C1 -->|"否"| C2{"workQueue 队列未满?"}
    C2 -->|"是"| A2["任务入队等待"]
    C2 -->|"否"| C3{"运行线程数 < maximumPoolSize?"}
    C3 -->|"是"| A3["创建非核心线程执行"]
    C3 -->|"否"| A4["触发 RejectedExecutionHandler 拒绝策略"]
```
- **注意极易答错的点**：
  1. 当队列满且达到 `corePoolSize` 时，新提交的任务会直接交给新建的非核心线程执行（而不是先拿队头任务）。
  2. 空闲线程回收不区分“谁是核心线程、谁是非核心线程”，只要总线程数超过 `corePoolSize`，任何空闲超过 `keepAliveTime` 的线程都会被回收（除非开启 `allowCoreThreadTimeOut(true)`）。

**面试官连环追问**：
- **问：线程池里一个工作线程执行任务时抛出了未捕获异常，这个线程会怎么样？`execute()` 和 `submit()` 处理异常有何区别？**
  - **答**：`execute()` 抛未捕获异常会直接打印堆栈并销毁该工作线程，随后线程池会补充一个新线程维持容量；`submit()` 会把异常吞进返回的 `Future` 对象中，**只有调用 `future.get()` 时才会重新抛出 `ExecutionException`**，否则异常无声消失！

---

## Q13. 线程池有哪 4 种拒绝策略？为什么阿里规范禁止用 `Executors` 创建线程池？
`⭐⭐⭐ 必考`

**一句话结论**：4 种内置策略为 `AbortPolicy`（默认抛异常）、`CallerRunsPolicy`（调用者线程执行）、`DiscardPolicy`（静默丢弃）、`DiscardOldestPolicy`（丢弃队头最老任务）；`Executors` 隐藏了无界队列或无界线程数，极易引发线上 OOM。

**核心原理与要点**：
- **`Executors` 的 OOM 隐患**：
  - `FixedThreadPool` / `SingleThreadExecutor`：使用无界 `LinkedBlockingQueue`（容量 `Integer.MAX_VALUE`），任务堆积撑爆堆内存 OOM。
  - `CachedThreadPool` / `ScheduledThreadPool`：允许创建 `Integer.MAX_VALUE` 个线程，高并发下瞬间打爆栈内存或操作系统最大线程数（`unable to create new native thread`）。
- **生产选型**：必须手动 `new ThreadPoolExecutor(...)` 指定有界队列、带业务前缀的 `ThreadFactory`（方便 `jstack` 排障），并根据业务容忍度选拒绝策略（如非核心异步日志用 `DiscardPolicy`，关键任务用 `CallerRunsPolicy` 反压或自定义策略落盘/入 MQ 补偿）。

**面试官连环追问**：
- **问：`CallerRunsPolicy` 在高并发 Web 接口中直接用有什么隐患？**
  - **答**：如果把耗时很长的异步任务交给 Tomcat 主请求线程去同步执行，可能会反过来把整个 Web 容器的请求线程池全部拖死！关键业务更稳妥的做法是自定义拒绝策略：打告警日志 + 持久化到 DB/MQ 后续异步重试。

---

## Q14. 生产环境线程池参数如何合理估算？如何实现运行时动态调参？
`⭐⭐⭐ 必考`

**一句话结论**：理论公式只能作为初始基准（CPU 密集约 $N+1$，I/O 密集约 $2N$ 或 $N \times (1 + W/C)$），生产必须结合**压测验证 + 监控指标 + 动态调参**闭环治理。

**核心原理与要点**：
- **参数基准**：
  - **CPU 密集型**（加密、压缩、复杂计算）：`core = CPU 核数 + 1`（减少无效上下文切换）。
  - **I/O 密集型**（RPC、DB、HTTP 调用）：`core = CPU 核数 × 2`，或按利特尔法则 `N × (1 + 等待时间 / 计算时间)`，并结合下游连接池/限流配额设上限。
- **动态调参原理**：`ThreadPoolExecutor` 原生暴露了 `setCorePoolSize()`、`setMaximumPoolSize()`、`setKeepAliveTime()`（注意队列容量 `ArrayBlockingQueue` 默认 `final`，动态调整队列容量需自定义 `ResizableCapacityLinkedBlockingQueue`，这也是美团动态线程池 / Hippo4j / DynamicTp 的核心做法），接入 Nacos/Apollo 配置中心监听变更即可秒级生效。

**面试官连环追问**：
- **问：线上线程池监控最核心要盯哪几个指标？**
  - **答**：活跃线程数占比（`activeCount / maximumPoolSize`）、队列堆积率（`queueSize / queueCapacity`）、任务平均排队耗时（比执行耗时更能提前预警拥堵）、以及拒绝次数（>0 立即告警）。

---

## Q15. `CompletableFuture` 高频用法与线上避坑有哪些？
`⭐⭐ 高频`

**一句话结论**：`CompletableFuture` 提供了强大的非阻塞异步编排能力（串行 `thenApply`/`thenCompose`、并行汇聚 `allOf`/`anyOf`、兜底 `exceptionally`/`handle`），线上铁律是**必须传自定义隔离线程池**。

**核心原理与要点**：
- **四大生产铁律**：
  1. **严禁省略 `Executor` 参数**：默认使用全局共享的 `ForkJoinPool.commonPool()`（默认线程数 = CPU 核数 - 1），一旦放进慢 I/O 任务，会把整个 JVM 内所有异步任务和 `parallelStream()` 全部卡死。
  2. **警惕父子任务共用同一线程池导致死锁**：父任务占满所有核心线程并阻塞等待子任务，子任务排在队列里永远拿不到线程执行 → 父子嵌套必须拆分不同线程池。
  3. **显式配置超时与兜底**：JDK 9+ 使用 `orTimeout()` / `completeOnTimeout(defaultVal, ...)` 防止单路慢调用拖垮整体 `allOf`。
  4. **异步透传 MDC `traceId`**：包装自定义 `Executor` 复制主线程日志上下文。

**面试官连环追问**：
- **问：`thenApply` 和 `thenApplyAsync`、`thenCompose` 有什么区别？**
  - **答**：`thenApply` 可能直接在当前调用线程或完成上一阶段的线程里同步执行，而 `thenApplyAsync` 强制提交到指定线程池异步执行；`thenCompose` 类似 `flatMap`，用于串联两个返回 `CompletableFuture` 的依赖异步调用，避免出现 `CompletableFuture<CompletableFuture<T>>` 嵌套。

---

## Q16. `CountDownLatch`、`CyclicBarrier`、`Semaphore` 有什么区别？
`⭐⭐ 高频`

**一句话结论**：三者均是 JUC 并发协作工具——`CountDownLatch` 是一次性“主等从”倒计时门闩；`CyclicBarrier` 是可循环“彼此互等”栅栏；`Semaphore` 是控制并发访问许可数的信号量。

**核心原理与要点**：

| 工具 | 底层实现 | 能否复用 | 典型业务场景 |
| :--- | :--- | :--- | :--- |
| **`CountDownLatch`** | AQS 共享模式（`state` 减至 0） | **一次性**，不可重置 | 首页多路数据并行加载，主线程 `await()` 汇总 |
| **`CyclicBarrier`** | `ReentrantLock` + `Condition` | **可循环复用**（`reset()`） | 多线程分片计算，全部到达屏障后触发回调汇总再进下一轮 |
| **`Semaphore`** | AQS 共享模式（获取/归还许可） | 动态获取/释放 | 接口/连接池并发限流（如限制最多 20 并发调用外部慢接口） |

**面试官连环追问**：
- **问：`CountDownLatch` 如果某个工作线程抛异常没执行 `countDown()` 会怎样？**
  - **答**：主线程会永久死等！所以必须把 `countDown()` 放在 `finally` 中，且主线程强烈建议使用带超时的 `await(timeout, unit)`。

---

## Q17. `ReentrantReadWriteLock` 和 `StampedLock` 有什么区别？
`⭐⭐ 高频`

**一句话结论**：`ReentrantReadWriteLock` 实现**读读共享、读写互斥、写写互斥**（AQS 将 32 位 `state` 高 16 位作读锁、低 16 位作写锁）；`StampedLock` 在此基础上引入**无锁乐观读（`tryOptimisticRead`）**，彻底消除读多写少场景下的写线程饥饿。

**核心原理与要点**：
- **读写锁降级**：`ReentrantReadWriteLock` 支持**锁降级**（持有写锁 → 获取读锁 → 释放写锁），保证数据修改后当前线程能安全读取最新值而不被其他写线程插队；**不支持锁升级**（持有读锁直接拿写锁会导致死锁）。
- **`StampedLock` 乐观读**：读之前拿一个版本戳 `stamp`，不加锁直接读完数据，再调用 `validate(stamp)` 检查期间有无写操作；若有冲突再退化为悲观读锁。**注意：`StampedLock` 不可重入，且不支持 `Condition`**。

**面试官连环追问**：
- **问：`StampedLock` 在什么情况下可能引发 CPU 100%？**
  - **答**：如果在线程阻塞在 `readLock()`/`writeLock()` 期间被调用了 `Thread.interrupt()`，JDK 8 中 `StampedLock` 内部 `Unsafe.park()` 被中断后会不断自旋导致 CPU 飙升 100%；需要响应中断时必须使用 `readLockInterruptibly()` / `writeLockInterruptibly()`。

---

## Q18. 死锁产生的 4 个必要条件是什么？线上出现死锁如何排查与预防？
`⭐⭐⭐ 必考`

**一句话结论**：互斥、占有且等待、不可剥夺、循环等待四条件同时成立必然死锁；线上用 `jstack <pid>` 或 Arthas `thread -b` 可 10 秒定位，工程上最有效的预防是**按固定全局顺序加锁**或使用 `tryLock(timeout)`。

**核心原理与要点**：
- **4 个必要条件**：
  1. 互斥条件（资源独占）。
  2. 请求与保持（拿了锁 A 不放，还去申请锁 B）。
  3. 不剥夺条件（锁只能由持有者主动释放）。
  4. 循环等待（线程 1 等线程 2，线程 2 等线程 1）。
- **线上排查命令**：
  ```bash
  jstack <pid> | grep -A 30 "Found one Java-level deadlock"
  # 或使用 Arthas 一键查看阻塞源头线程
  thread -b
  ```
- **预防破局**：
  1. **破坏循环等待（最常用）**：如转账场景锁两个账户，统一按 `accountId` 从小到大排序后再依次加锁。
  2. **破坏请求与保持 / 不剥夺**：使用 `ReentrantLock.tryLock(timeout)`，超时拿不到锁则主动释放已持有的锁并退避重试。

**面试官连环追问**：
- **问：数据库死锁和 Java 线程死锁排查方式有什么不同？**
  - **答**：Java 线程死锁靠 `jstack` 看线程堆栈；MySQL InnoDB 死锁会由数据库引擎自动检测并回滚代价较小的事务，排查需执行 `SHOW ENGINE INNODB STATUS\G` 查看 `LATEST DETECTED DEADLOCK` 日志，定位两笔事务各自持有的锁与 SQL 加锁顺序。
