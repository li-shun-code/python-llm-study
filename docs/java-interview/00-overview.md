---
title: 导读：Java 后端高频面试全景图与刷题路线
order: 0
---

# Java 后端高频面试题库（全 12 篇 · 160+ 核心题 + 100 题速刷）

> 本题库结合 **2026 年国内大厂/中厂真实后端面经趋势**编排：**地基没换，但考核方式升级为“连环追问三层 + 线上排障 + 业务手撕代码”，并新盖了一层“AI 时代工程化与代码排雷”**。每题严格按「**一句话核心结论 → 底层原理与源码要点 → 面试官连环追问**」组织，拒绝纯背诵式八股。

## 1. 2026 面试轮次与真实权重分布

| 面试层级 | 权重参考 | 核心考察模块 | 高频深挖重点 | 对应章节 |
| :--- | :--- | :--- | :--- | :--- |
| **P0 · 地基（筛人生死线）** | ~40% | Java 基础、集合、JUC、JVM、Spring、MySQL、Redis、MQ | `HashMap`/`CHM`、`synchronized` 锁升级、AQS、线程池、GC 与排障、三级缓存与事务失效、索引与 MVCC、缓存一致性与分布式锁 | 第 01 ~ 08 篇 |
| **P1 · 主力（决定评级/定薪）** | ~40% | 高并发系统设计、线上排障、业务手撕代码、云原生与安全 | 秒杀防超卖、订单超时取消、分库分表、CPU/OOM 排障、手写 LRU/限流器/阻塞队列、JWT/防重放、K8s 容器 OOM 与优雅停机 | 第 09、12 篇 |
| **P2 · 2026 新增（AI 时代防失分）** | ~20% | AI 辅助代码排雷、大模型工程化兜底、考前冲刺 | AI 生成代码并发/事务/缓存排雷、输出可靠性三层防线、Agent 四层兜底、SSE 断连止损、100 题速刷复盘 | 第 10 ~ 11 篇 |

## 2. Java 后端知识体系全景图

```mermaid
flowchart LR
    B1["01 Java 基础\n类型/代理/泛型/NIO"]
    B2["02 集合框架\nHashMap/CHM/队列"]
    B3["03 JUC 并发\nJMM/锁/AQS/线程池"]
    B4["04 JVM 调优\n内存/GC/类加载/排障"]
    B5["05 Spring 生态\nIoC/AOP/事务/MyBatis"]
    B6["06 MySQL 调优\n索引/MVCC/锁/日志"]
    B7["07 Redis 实战\n结构/持久化/一致/锁"]
    B8["08 MQ 与分布式\nKafka/RocketMQ/微服务"]
    B9["09 系统设计\n10 大高并发场景题"]
    B10["10 考前速刷\n100 题得分点清单"]
    B11["11 AI 时代新题\n代码排雷/大模型兜底"]
    B12["12 手撕与云原生\n业务手撕/安全/K8s"]

    B1 --> B2 --> B3 --> B4
    B4 --> B5 --> B6 --> B7
    B7 --> B8 --> B9 --> B10
    B10 --> B11 --> B12
```

## 3. 全 12 篇完整目录索引

### 一 · Java 语言核心与虚拟机（01 ~ 04）
- **[01 · Java 核心基础（高频 18 题）](/java-interview/01-java-basics.md)**：包装类缓存、`equals`/`hashCode`、`String` 不可变与常量池、反射与动态代理、泛型擦除、SPI、BIO/NIO/AIO、Java 8/17/21 新特性。
- **[02 · Java 集合框架（高频 15 题）](/java-interview/02-collections.md)**：`ArrayList`/`LinkedList`、Fail-Fast、`HashMap` 1.7/1.8 源码与扩容、`ConcurrentHashMap` 并发机制、`LinkedHashMap` LRU、`CopyOnWriteArrayList`、阻塞队列家族。
- **[03 · JUC 并发编程与锁机制（高频 18 题）](/java-interview/03-concurrency-juc.md)**：JMM 与 `volatile`、`synchronized` 锁升级、AQS 源码、CAS 与 `LongAdder`、`ThreadLocal` 内存泄漏、`ThreadPoolExecutor` 7 大参数与动态调参、`CompletableFuture`、死锁排查。
- **[04 · JVM 虚拟机与性能调优（高频 16 题）](/java-interview/04-jvm.md)**：运行时数据区、对象布局与逃逸分析、GC Roots 与三色标记、CMS/G1/ZGC 对比、双亲委派与打破案例、常见 OOM 与 `jstat`/`jmap`/`jstack`/Arthas 线上排障。

### 二 · 主流框架与数据存储（05 ~ 07）
- **[05 · Spring / Spring Boot / MyBatis（高频 16 题）](/java-interview/05-spring-springboot.md)**：Bean 生命周期、三级缓存解循环依赖、AOP 动态代理、事务传播与 `@Transactional` 8 大失效坑、Spring MVC 流程、Spring Boot 自动装配、MyBatis 缓存与插件原理。
- **[06 · MySQL 数据库与索引调优（高频 16 题）](/java-interview/06-mysql.md)**：SQL 执行流程、B+Tree 聚簇/覆盖索引/ICP、索引失效 10 大坑、`EXPLAIN` 解读、MVCC 与 ReadView、行锁/间隙锁/临键锁、Redo/Undo/Binlog 与 2PC、主从延迟与深分页优化。
- **[07 · Redis 缓存与高并发实战（高频 15 题）](/java-interview/07-redis.md)**：底层数据结构（SDS/`listpack`/SkipList）、RDB/AOF/混合持久化、淘汰策略、穿透/击穿/雪崩、缓存与 DB 双写一致性、Redisson 分布式锁与 Redlock、哨兵/Cluster、大 Key 热 Key 治理。

### 三 · 分布式、系统设计与 2026 新考法（08 ~ 12）
- **[08 · 消息队列与微服务分布式（高频 16 题）](/java-interview/08-mq-microservices.md)**：Kafka/RocketMQ/RabbitMQ 选型、消息不丢失/幂等/顺序/积压、事务消息与零拷贝、CAP/BASE、分布式事务 4 方案、注册中心、限流熔断与分布式 ID。
- **[09 · 大厂高频系统设计与线上场景题（精选 10 题）](/java-interview/09-system-design-scenarios.md)**：秒杀防超卖、订单超时取消、亿级分库分表、短链系统、接口幂等、分布式限流、线上 RT 飙升/CPU 100% 排障、Feed 流/排行榜、对账系统、多级缓存一致性。
- **[10 · 考前速刷：Java 后端 100 题核心得分点清单](/java-interview/10-rapid-review-100.md)**：9 大模块 100 道最高频考题一句话速记 + STAR 项目难点包装 + 高情商反问话术。
- **[11 · 2026 AI 时代 Java 后端新考题（高频 12 题）](/java-interview/11-ai-era-new-questions.md)**：AI 协作工程规范、4 道 AI 生成代码 Code Review 排雷实战、大模型输出可靠性三层防线、大厂真题 Agent 四层兜底、SSE 断连止损与 RAG/MCP 后端基线。
- **[12 · 2026 业务手撕代码题 + 云原生与安全必考（高频 12 题）](/java-interview/12-hand-coding-and-cloud-native.md)**：手写 LRU / 令牌桶限流器 / 阻塞队列 / 交替打印 / DCL 单例 / 滑动窗口，外加 JWT 无感续期、越权与防重放、K8s 容器 OOM（Exit 137）与优雅停机。

## 4. 高效刷题与答题心法

- **7 天极速冲刺**：先用 **第 10 篇（100 题速刷清单）** 自测摸底，标出答不上来的盲区 → 重点精刷 **第 02、03、05、06、07 篇**（集合、并发、Spring、MySQL、Redis 占一面/二面 70% 分值）→ 面试前晚演练 **第 09 篇** 中与简历最贴近的 3 道系统设计题。
- **答题三段式（稳拿高分）**：
  1. **先给结论（10 秒）**：直接抛出核心定义或结论，避免绕弯子。
  2. **再讲原理（60 秒）**：分 2~3 点讲清底层数据结构、源码机制或流程。
  3. **结合实战（20 秒）**：主动带出线上踩坑、调优参数或与自身项目的结合点，把面试官引导到你的主场。
