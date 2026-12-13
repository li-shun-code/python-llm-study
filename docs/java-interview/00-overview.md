---
title: 导读：Java 后端高频面试全景图与刷题路线
order: 0
---

# Java 后端高频面试题库（全 10 篇 · 140+ 核心题 + 100 题速刷）

> 本题库面向 **Java 后端开发（校招进阶 / 社招 1~8 年 / 中大厂对标）**，彻底摒弃冗长的教科书式铺垫，严格按照真实面试的「**一句话核心结论 → 底层原理与源码要点 → 面试官连环追问**」结构编排，覆盖 Java 后端八股文与高并发系统设计的全部核心考点。

## 1. 面试轮次与高频考点分布

| 面试轮次 | 核心考察模块 | 高频深挖重点 | 对应章节 |
| :--- | :--- | :--- | :--- |
| **一面 · 语言底座与框架** | Java 基础、集合、JUC、JVM、Spring | `HashMap`/`ConcurrentHashMap` 源码、`synchronized` 锁升级、AQS、线程池、GC 与排障、Spring 三级缓存与事务失效 | 第 01 ~ 05 篇 |
| **二面 · 存储中间件与分布式** | MySQL、Redis、MQ、微服务与分布式 | B+Tree 与索引失效、MVCC 与锁机制、三大日志 2PC、Redis 持久化/缓存一致性/分布式锁、MQ 顺序幂等积压、分布式事务 | 第 06 ~ 08 篇 |
| **三面 · 系统设计与实战复盘** | 高并发场景设计、线上故障排障、考前冲刺 | 秒杀防超卖、订单超时取消、分库分表、接口幂等、线上 CPU/OOM 排查、100 题速刷复盘 | 第 09 ~ 10 篇 |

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

    B1 --> B2 --> B3 --> B4
    B4 --> B5 --> B6 --> B7
    B7 --> B8 --> B9 --> B10
```

## 3. 全 10 篇完整目录索引

### 一 · Java 语言核心与虚拟机（01 ~ 04）
- **[01 · Java 核心基础（高频 18 题）](/java-interview/01-java-basics.md)**：包装类缓存、`equals`/`hashCode`、`String` 不可变与常量池、反射与动态代理、泛型擦除、SPI、BIO/NIO/AIO、Java 8/17/21 新特性。
- **[02 · Java 集合框架（高频 15 题）](/java-interview/02-collections.md)**：`ArrayList`/`LinkedList`、Fail-Fast、`HashMap` 1.7/1.8 源码与扩容、`ConcurrentHashMap` 并发机制、`LinkedHashMap` LRU、`CopyOnWriteArrayList`、阻塞队列家族。
- **[03 · JUC 并发编程与锁机制（高频 18 题）](/java-interview/03-concurrency-juc.md)**：JMM 与 `volatile`、`synchronized` 锁升级、AQS 源码、CAS 与 `LongAdder`、`ThreadLocal` 内存泄漏、`ThreadPoolExecutor` 7 大参数与动态调参、`CompletableFuture`、死锁排查。
- **[04 · JVM 虚拟机与性能调优（高频 16 题）](/java-interview/04-jvm.md)**：运行时数据区、对象布局与逃逸分析、GC Roots 与三色标记、CMS/G1/ZGC 对比、双亲委派与打破案例、常见 OOM 与 `jstat`/`jmap`/`jstack`/Arthas 线上排障。

### 二 · 主流框架与数据存储（05 ~ 07）
- **[05 · Spring / Spring Boot / MyBatis（高频 16 题）](/java-interview/05-spring-springboot.md)**：Bean 生命周期、三级缓存解循环依赖、AOP 动态代理、事务传播与 `@Transactional` 8 大失效坑、Spring MVC 流程、Spring Boot 自动装配、MyBatis 缓存与插件原理。
- **[06 · MySQL 数据库与索引调优（高频 16 题）](/java-interview/06-mysql.md)**：SQL 执行流程、B+Tree 聚簇/覆盖索引/ICP、索引失效 10 大坑、`EXPLAIN` 解读、MVCC 与 ReadView、行锁/间隙锁/临键锁、Redo/Undo/Binlog 与 2PC、主从延迟与深分页优化。
- **[07 · Redis 缓存与高并发实战（高频 15 题）](/java-interview/07-redis.md)**：底层数据结构（SDS/listpack/SkipList）、RDB/AOF/混合持久化、淘汰策略、穿透/击穿/雪崩、缓存与 DB 双写一致性、Redisson 分布式锁与 Redlock、哨兵/Cluster、大 Key 热 Key 治理。

### 三 · 分布式架构、系统设计与冲刺（08 ~ 10）
- **[08 · 消息队列与微服务分布式（高频 16 题）](/java-interview/08-mq-microservices.md)**：Kafka/RocketMQ/RabbitMQ 选型、消息不丢失/幂等/顺序/积压、事务消息与零拷贝、CAP/BASE、分布式事务 4 方案、注册中心、限流熔断与分布式 ID。
- **[09 · 大厂高频系统设计与线上场景题（精选 10 题）](/java-interview/09-system-design-scenarios.md)**：秒杀防超卖、订单超时取消、亿级分库分表、短链系统、接口幂等、分布式限流、线上 RT 飙升/CPU 100% 排障、Feed 流/排行榜、对账系统、多级缓存一致性。
- **[10 · 考前速刷：Java 后端 100 题核心得分点清单](/java-interview/10-rapid-review-100.md)**：9 大模块 100 道最高频考题一句话速记 + STAR 项目难点包装 + 高情商反问话术。

## 4. 高效刷题与答题心法

- **7 天极速冲刺**：先用 **第 10 篇（100 题速刷清单）** 自测摸底，标出答不上来的盲区 → 重点精刷 **第 02、03、05、06、07 篇**（集合、并发、Spring、MySQL、Redis 占一面/二面 70% 分值）→ 面试前晚演练 **第 09 篇** 中与简历最贴近的 3 道系统设计题。
- **答题三段式（稳拿高分）**：
  1. **先给结论（10 秒）**：直接抛出核心定义或结论，避免绕弯子。
  2. **再讲原理（60 秒）**：分 2~3 点讲清底层数据结构、源码机制或流程。
  3. **结合实战（20 秒）**：主动带出线上踩坑、调优参数或与自身项目的结合点，把面试官引导到你的主场。
