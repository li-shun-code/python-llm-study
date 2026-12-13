---
title: 05 · Spring / Spring Boot / MyBatis（高频 16 题）
order: 5
---

# 05 · Spring / Spring Boot / MyBatis（高频 16 题）

> Spring 生态与 MyBatis 是 Java 后端日常开发的绝对主战场，一面/二面几乎必问「Bean 生命周期、三级缓存解循环依赖、AOP 动态代理、`@Transactional` 失效、Spring Boot 自动装配、MyBatis 缓存与插件」。本篇 16 题一网打尽。

## Q1. 谈谈你对 Spring IoC 和 DI 的理解？`BeanFactory` 和 `FactoryBean` 有什么区别？
`⭐⭐⭐ 必考`

**一句话结论**：IoC（控制反转）是把对象的创建与生命周期托管给 Spring 容器；DI（依赖注入）是 IoC 的具体实现方式。`BeanFactory` 是 **IoC 容器顶层接口**，而 `FactoryBean` 是一个**专门用于生产复杂对象的特殊 Bean**。

**核心原理与要点**：
- **`BeanFactory` vs `ApplicationContext`**：`BeanFactory` 是最基础容器（默认懒加载，首次 `getBean()` 才实例化）；`ApplicationContext` 继承 `BeanFactory`，启动时默认预初始化所有单例 Bean，并扩展了国际化、事件发布、资源加载、AOP 集成等企业级能力。
- **`BeanFactory` vs `FactoryBean`**：
  - `BeanFactory`：管理所有 Bean 的“大工厂”。
  - `FactoryBean`：本身是一个受容器管理的 Bean，实现 `getObject()` 封装复杂对象的创建逻辑（如 MyBatis 的 `SqlSessionFactoryBean`、`MapperFactoryBean`）。通过 `getBean("myBean")` 拿到的是 `getObject()` 返回的目标对象；加 `&` 前缀 `getBean("&myBean")` 才拿到 `FactoryBean` 本身。

**面试官连环追问**：
- **问：为什么 Spring 官方强烈推荐使用构造器注入，而不是字段 `@Autowired` 注入？**
  - **答**：① 支持 `final` 不可变字段；② 强制暴露必需依赖，避免调用方 `new` 对象时漏传引发 NPE（极利于纯单元测试）；③ 构造器参数过多会立刻暴露“类职责过重”的设计坏味道；④ 提前在启动阶段暴露循环依赖。

---

## Q2. Spring Bean 的完整生命周期是怎样的？核心扩展点有哪些？
`⭐⭐⭐ 必考`

**一句话结论**：核心主线是「**实例化 → 属性填充 → Aware 回调 → `BeanPostProcessor` 前置 → 初始化（`@PostConstruct`/`InitializingBean`/`init-method`）→ `BeanPostProcessor` 后置（AOP 代理在此生成）→ 使用 → 销毁**」。

**核心原理与要点**：
```mermaid
flowchart TD
    A["1. 扫描解析 BeanDefinition"] --> B["2. 实例化 (反射调用构造器)"]
    B --> C["3. 属性填充 (@Autowired / @Value)"]
    C --> D["4. Aware 接口回调 (BeanName / ApplicationContext)"]
    D --> E["5. BeanPostProcessor.postProcessBeforeInitialization"]
    E --> F["6. 初始化 (@PostConstruct -> afterPropertiesSet -> initMethod)"]
    F --> G["7. BeanPostProcessor.postProcessAfterInitialization (AOP 动态代理)"]
    G --> H["8. 存入一级缓存 singletonObjects 供业务使用"]
    H --> I["9. 容器关闭销毁 (@PreDestroy -> DisposableBean.destroy)"]
```
- **高频扩展点**：
  - `BeanFactoryPostProcessor`：在 Bean 实例化**之前**修改 `BeanDefinition`（如占位符 `${}` 解析）。
  - `BeanPostProcessor`：拦截每个 Bean 初始化前后，是 `@Autowired`（`AutowiredAnnotationBeanPostProcessor`）与 AOP（`AnnotationAwareAspectJAutoProxyCreator`）的底层核心。

**面试官连环追问**：
- **问：AOP 代理对象正常是在哪一步创建的？什么情况下会提前创建？**
  - **答**：正常是在第 7 步 `BeanPostProcessor.postProcessAfterInitialization` 中创建；但如果发生了**循环依赖**，Spring 会通过三级缓存 `ObjectFactory` 在第 3 步属性填充阶段提前触发 `getEarlyBeanReference()` 生成早期代理对象。

---

## Q3. Spring Bean 有哪些作用域？单例 Bean 存在线程安全问题吗？
`⭐⭐ 高频`

**一句话结论**：常见 5 种作用域（`singleton` 默认、`prototype`、`request`、`session`、`application`）；**无状态单例 Bean 天然线程安全，有可变成员变量的单例 Bean 存在线程安全问题**。

**核心原理与要点**：
- 常规 Controller / Service / DAO 绝大多数是**无状态**的（只持有其他单例依赖，不存请求级可变字段），因此多线程并发调用完全安全。
- **有状态单例 Bean 的 3 种解法**：
  1. **首选**：将可变状态改为方法内的**局部变量**（线程栈私有）。
  2. 需要跨方法透传当前请求状态（如登录用户、数据库连接）：使用 **`ThreadLocal`**（务必在拦截器 `afterCompletion` 中 `remove()`）。
  3. 确实需要多实例隔离：改为 `@Scope("prototype")` 或使用并发安全类（`Atomic*`/`ConcurrentHashMap`）。

**面试官连环追问**：
- **问：在一个单例 Bean 里直接 `@Autowired` 注入一个 `prototype` 原型 Bean，每次调用拿到的是新对象吗？**
  - **答**：**不是！** 依赖注入只在单例 Bean 创建时执行一次，后续每次调用拿到的都是同一个原型实例。若要每次拿新实例，需使用 `ObjectProvider<T>`、`ApplicationContext.getBean()` 或 `@Lookup` 方法注入。

---

## Q4. Spring 是如何通过“三级缓存”解决循环依赖的？为什么不能只用二级缓存？
`⭐⭐⭐ 必考`

**一句话结论**：Spring 利用三级缓存把“**实例化**”和“**属性填充**”解耦，提前暴露半成品对象引用来打破 Setter/字段注入的循环依赖；**引入第三级缓存 `singletonFactories` 的根本原因是为了兼容 AOP 动态代理**，避免所有 Bean 一实例化就无条件提前创建代理。

**核心原理与要点**：
- **三级缓存定义（`DefaultSingletonBeanRegistry`）**：
  1. 一级缓存 `singletonObjects`：存放**完全初始化好**的成品单例 Bean。
  2. 二级缓存 `earlySingletonObjects`：存放**提前暴露的半成品** Bean（已实例化或已提前代理，未完成属性填充）。
  3. 三级缓存 `singletonFactories`：存放 `ObjectFactory<?>` 函数式工厂（`() -> getEarlyBeanReference(...)`）。
- **A 依赖 B、B 依赖 A 的破环流程**：
  1. A 实例化完成 → 把 A 的 `ObjectFactory` 放入**三级缓存** → 开始填充属性 B。
  2. 触发创建 B → B 实例化 → B 放入三级缓存 → 填充属性 A。
  3. B 查一级、二级缓存均无 A，查到**三级缓存** → 调用 A 的 `ObjectFactory.getObject()`（若 A 需要 AOP 则提前生成代理对象，否则返回原对象），**把结果升级放入二级缓存并删掉三级缓存** → B 拿到 A 的早期引用完成初始化，存入一级缓存。
  4. 回到 A，A 顺利拿到成品 B 完成初始化 → 检查自身是否提前代理过 → 最终存入一级缓存并清理二级缓存。
- **为什么不能只用二级缓存**：如果只用二级缓存，要么不提前做 AOP（那 B 注入的就是原生 A 而非代理 A，导致 AOP 失效甚至报错）；要么所有 Bean 刚 `new` 出来就立刻全部做 AOP 代理，彻底违背了 Spring 在初始化后置阶段再生成代理的设计原则。
- **无法解决的场景**：**构造器注入循环依赖**（实例化都没完成，根本没机会放进三级缓存）与 **`prototype` 作用域循环依赖**。解法：重构拆出第三服务、或给其中一方加 **`@Lazy`** 延迟注入代理。

**面试官连环追问**：
- **问：Spring Boot 2.6+ 为什么默认禁止循环依赖了？**
  - **答**：循环依赖本质上是代码分层与架构设计的坏味道，容易引发难以排查的初始化顺序 Bug。Spring Boot 2.6 起默认 `spring.main.allow-circular-references=false`，启动直接报错倒逼开发者重构解耦。

---

## Q5. Spring AOP 底层原理是什么？多切面执行顺序如何控制？
`⭐⭐⭐ 必考`

**一句话结论**：Spring AOP 基于**动态代理（JDK Proxy / CGLIB）+ 责任链拦截器（`ReflectiveMethodInvocation`）**在运行期织入横切逻辑（日志、事务、鉴权、限流），属于方法级动态织入。

**核心原理与要点**：
- **动态代理选择**：
  - 原生 Spring：目标类实现接口用 JDK 动态代理，否则用 CGLIB。
  - **Spring Boot 2.x / 3.x 默认**：`spring.aop.proxy-target-class=true`，**默认全部使用 CGLIB**（除非显式改 `false`）。
- **多切面执行顺序**：通过 `@Order(数字)` 控制，**数字越小优先级越高**，呈现**同心圆洋葱模型**——优先级高的切面前置通知先执行、后置通知后执行（例如自定义分布式锁切面的 `@Order(1)` 必须高于 `@Transactional` 默认的 `Ordered.LOWEST_PRECEDENCE`，确保**锁包事务**，避免事务未提交锁就先释放导致脏读！）。

**面试官连环追问**：
- **问：同一个类里 `methodA()` 调用 `this.methodB()`，为什么 `methodB()` 上的 `@Async` / `@Cacheable` / 自定义 AOP 注解不生效？**
  - **答**：因为 `this` 指向的是**原始目标对象**而非 Spring 生成的代理对象，绕过了代理拦截器链！解决：拆分到独立 Service（最推荐）、或注入自身代理 / 使用 `AopContext.currentProxy()`。

---

## Q6. Spring 事务的 7 种传播行为是什么？`REQUIRED`、`REQUIRES_NEW`、`NESTED` 有何区别？
`⭐⭐⭐ 必考`

**一句话结论**：事务传播行为定义了**多个事务方法相互调用时事务如何传递与边界隔离**；面试最高频必背 `REQUIRED`、`REQUIRES_NEW`、`NESTED` 三者的回滚影响范围差异。

**核心原理与要点**：

| 传播行为 | 核心语义 | 回滚隔离特点（A 调 B） |
| :--- | :--- | :--- |
| **`REQUIRED`（默认）** | 有事务就加入，没有就新建 | A、B 同属一个物理事务：**B 抛异常即使被 A `try-catch`，事务已被标为 `rollback-only`，A 提交仍会抛 `UnexpectedRollbackException` 全回滚** |
| **`REQUIRES_NEW`** | 无论外部有无，**挂起外部事务并新建独立物理事务** | B 独立提交/回滚；B 成功提交后 A 回滚不影响 B；B 异常被 A `try-catch` 后 A 可正常提交（适合操作审计日志） |
| **`NESTED`** | 在外部事务内通过数据库 **Savepoint（保存点）** 创建嵌套子事务 | B 回滚仅退回到 Savepoint，A `try-catch` 后可继续提交；但 **A 回滚会连带回滚 B** |
| `SUPPORTS` / `NOT_SUPPORTED` / `MANDATORY` / `NEVER` | 支持/非事务挂起/强制必须有/禁止有事务 | 查只读方法常用 `SUPPORTS` |

**面试官连环追问**：
- **问：`REQUIRES_NEW` 在高并发下使用有什么数据库连接池隐患？**
  - **答**：外层事务挂起时**依然占着一条数据库连接不释放**，内层 `REQUIRES_NEW` 需要再申请第二条连接！如果高并发请求同时把 HikariCP 连接池全占满做外层事务，所有线程都在等第二条连接，就会引发**连接池死锁**！

---

## Q7. `@Transactional` 事务失效的 8 大经典场景有哪些？
`⭐⭐⭐ 必考`

**一句话结论**：事务失效本质上只有两大根因——**没走 Spring AOP 代理**，或者 **Spring 事务管理器未捕获到触发回滚的异常/引擎不支持**。

**核心原理与要点**：
1. **同类内部自调用（`this.methodB()`）**：绕过代理对象（最高频坑）。
2. **方法非 `public`**：Spring 事务切面 `AbstractFallbackTransactionAttributeSource` 明确忽略 `private`/`protected`/包级方法（直接返回 `null`）。
3. **异常被 `try-catch` 吞掉未重新抛出**：事务拦截器感知不到异常，正常提交。
4. **抛出了 Checked 受检异常（如 `IOException`）**：默认只回滚 `RuntimeException` 和 `Error`；必须显式声明 `@Transactional(rollbackFor = Exception.class)`。
5. **跨线程异步调用**：Spring 事务连接绑定在当前线程的 `ThreadLocal`（`TransactionSynchronizationManager`）中，子线程拿不到父线程事务。
6. **方法或类被 `final` / `static` 修饰**：CGLIB 无法继承重写生成代理。
7. **类未被 Spring 容器管理**：漏加 `@Service`/`@Component`，或自己 `new` 出来的对象。
8. **数据库存储引擎不支持事务**：如 MySQL 表建成了 `MyISAM` 而非 `InnoDB`。

**面试官连环追问**：
- **问：除了注解失效，事务里还有什么致命的性能坑？**
  - **答**：**大事务 / 长事务**！严禁在 `@Transactional` 方法内做 RPC 远程调用、发 HTTP、发邮件或耗时文件处理——这会长时间占用数据库连接不释放并持有行锁，瞬间拖垮整个服务。应拆出非 DB 操作，或改用 **`TransactionTemplate` 编程式事务**精准缩小事务边界。

---

## Q8. Spring MVC 处理一次 HTTP 请求的完整流程是什么？
`⭐⭐⭐ 必考`

**一句话结论**：所有请求统一由前端控制器 **`DispatcherServlet`** 调度，串联 `HandlerMapping`（找路由）→ `HandlerAdapter`（执行拦截器与参数绑定/Controller）→ `HttpMessageConverter`（REST 返回 JSON）或 `ViewResolver`（视图渲染）。

**核心原理与要点**：
```mermaid
flowchart LR
    C["客户端 HTTP 请求"] --> DS["DispatcherServlet"]
    DS -->|"1. 查找处理器链"| HM["HandlerMapping"]
    DS -->|"2. 委托适配执行"| HA["HandlerAdapter (参数解析 + 拦截器)"]
    HA --> CT["Controller 业务逻辑"]
    CT -->|"3. @ResponseBody"| MC["HttpMessageConverter (Jackson 写 JSON)"]
    CT -->|"3. 传统视图"| VR["ViewResolver 视图渲染"]
    MC --> R["返回 HTTP 响应"]
```
- **现代 RESTful 项目核心链路**：几乎不再走 `ViewResolver`，而是由 `RequestMappingHandlerAdapter` 调用 `HandlerMethodArgumentResolver` 解析 `@RequestBody`/`@RequestParam`，再由 `HttpMessageConverter`（默认 Jackson）将返回值直接序列化写入响应流。

**面试官连环追问**：
- **问：`@RestControllerAdvice` + `@ExceptionHandler` 全局异常处理器是在流程哪一步生效的？**
  - **答**：Controller 或参数校验抛异常后，由 `DispatcherServlet` 捕获并委托给 `HandlerExceptionResolver` 链中的 `ExceptionHandlerExceptionResolver` 匹配对应的 `@ExceptionHandler` 方法，统一封装成标准 JSON 错误码返回。

---

## Q9. `Filter`（过滤器）、`Interceptor`（拦截器）和 AOP 切面的区别与执行顺序？
`⭐⭐ 高频`

**一句话结论**：三者粒度由粗到细，执行顺序为 **`Filter`（Servlet 容器层）→ `Interceptor`（Spring MVC 路由层）→ `AOP`（Spring Bean 方法层）**。

**核心原理与要点**：

| 维度 | `Filter`（过滤器） | `HandlerInterceptor`（拦截器） | Spring AOP 切面 |
| :--- | :--- | :--- | :--- |
| 归属层 | Servlet 规范（Tomcat） | Spring MVC 框架 | Spring IoC 容器 |
| 拦截粒度 | URL 路径（原始 `Request`/`Response`） | Controller 映射方法（可拿 `HandlerMethod`） | 任意 Spring Bean 方法（可拿业务入参和返回值） |
| 能否注入 Bean | 需注册为 Spring Bean | 原生支持注入 Spring Bean | 原生支持 |
| 典型场景 | 编码设置、CORS 跨域、XSS 过滤、TraceId 写入 | 登录态鉴权、权限拦截、接口耗时统计 | 事务、操作日志、分布式锁、接口防重 |

**面试官连环追问**：
- **问：如果我要在全链路日志里注入 `traceId`，应该放在 `Filter` 还是 `Interceptor`？**
  - **答**：放在 **`Filter`（最高优先级）**！因为 `Filter` 处于最外层，连 404 请求、静态资源或未进入 Controller 就被拦截的鉴权失败请求都能完整打上 `traceId`，并在 `finally` 中 `MDC.clear()` 防线程复用污染。

---

## Q10. Spring 框架中应用了哪些经典设计模式？
`⭐⭐ 高频`

**一句话结论**：Spring 是设计模式的集大成者，面试至少能脱口而出 **6 种并精准对应到源码类名**。

**核心原理与要点**：
1. **工厂模式**：`BeanFactory`、`ApplicationContext`、`FactoryBean`。
2. **单例模式**：默认 Singleton Bean 注册表（`DefaultSingletonBeanRegistry` 的 `ConcurrentHashMap` 一级缓存）。
3. **代理模式**：Spring AOP（`JdkDynamicAopProxy`、`CglibAopProxy`）。
4. **模板方法模式**：`JdbcTemplate`、`RestTemplate`、`TransactionTemplate`、`AbstractApplicationContext.refresh()`。
5. **观察者模式**：事件驱动模型（`ApplicationEvent` + `ApplicationListener` / `@EventListener` + `ApplicationEventMulticaster`）。
6. **适配器模式**：Spring MVC 的 `HandlerAdapter`（统一适配多种类型处理器）、AOP 的 `AdvisorAdapter`。
7. **责任链模式**：`HandlerExecutionChain`（拦截器链）、AOP 的 `MethodInterceptor` 链。

**面试官连环追问**：
- **问：Spring 的 `@EventListener` 事件机制默认是同步还是异步的？在事务里发事件有什么坑？**
  - **答**：默认是**同步执行**的（和发布者在同一线程，监听器抛异常会导致发布者回滚）。需要异步要加 `@Async`；更重要的是，如果在 `@Transactional` 里发事件通知下游，**必须用 `@TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)`**，确保数据库事务真正提交后再触发消费，否则下游查库会查不到刚插的数据！

---

## Q11. Spring Boot 自动装配的核心原理是什么？
`⭐⭐⭐ 必考`

**一句话结论**：核心是 `@SpringBootApplication` 组合的 **`@EnableAutoConfiguration`**——它通过 `AutoConfigurationImportSelector` 扫描所有 Jar 包下的自动配置清单文件，再按 **`@Conditional` 条件注解**按需过滤装配 Bean。

**核心原理与要点**：
- **核心三步曲**：
  1. `@SpringBootApplication` = `@SpringBootConfiguration` + `@ComponentScan` + `@EnableAutoConfiguration`。
  2. `@EnableAutoConfiguration` 通过 `@Import(AutoConfigurationImportSelector.class)` 加载配置类清单：
     - **Spring Boot 2.7 之前**：读取 `META-INF/spring.factories`。
     - **Spring Boot 2.7 ~ 3.x**：改为读取 **`META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports`**（更简洁、支持原生镜像 AOT）。
  3. **按需装配（条件过滤）**：清单里的配置类并不会全部生效，而是通过 `@ConditionalOnClass`（类路径存在某类）、`@ConditionalOnMissingBean`（用户未自定义该 Bean 时兜底）、`@ConditionalOnProperty`（配置文件开关开启）精准筛选。

**面试官连环追问**：
- **问：如何排除某个不想要的自动配置类（比如不需要数据源自动装配）？**
  - **答**：两种方式：① 注解排除 `@SpringBootApplication(exclude = DataSourceAutoConfiguration.class)`；② 配置文件排除 `spring.autoconfigure.exclude=...`。

---

## Q12. Spring Boot 的启动流程是怎样的？如何自定义一个企业级 Starter？
`⭐⭐ 高频`

**一句话结论**：`SpringApplication.run()` 分为「**构造 `SpringApplication`（推断应用类型、加载初始化器与监听器）**」和「**执行 `run()`（准备环境、创建容器、执行核心 `refresh()` 完成 Bean 加载与内嵌 Tomcat 启动、触发 Runner 回调）**」两大阶段。

**核心原理与要点**：
- **手写自定义 Starter 标准 4 步**：
  1. 命名规范：第三方遵循 `xxx-spring-boot-starter`（官方才叫 `spring-boot-starter-xxx`）。
  2. 定义配置属性类 `@ConfigurationProperties(prefix = "my.client")`。
  3. 编写自动配置类 `@AutoConfiguration` + `@EnableConfigurationProperties` + `@ConditionalOnProperty` + `@ConditionalOnMissingBean` 注册核心 Bean。
  4. 在 `resources/META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports` 中写入自动配置类全限定名。

**面试官连环追问**：
- **问：项目启动完成后想自动执行一段预热缓存逻辑，有哪些方式？**
  - **答**：推荐实现 `ApplicationRunner` 或 `CommandLineRunner`（在容器 `refresh()` 完成后执行，可拿全部完整 Bean），或者监听 `ApplicationReadyEvent` 事件。

---

## Q13. MyBatis 中 `#{}` 和 `${}` 的本质区别是什么？
`⭐⭐⭐ 必考`

**一句话结论**：`#{}` 是**预编译占位符**（替换为 `?` 走 `PreparedStatement` 安全设参，彻底防 SQL 注入）；`${}` 是**纯字符串直接拼接**，存在严重 SQL 注入风险。

**核心原理与要点**：
- **绝大多数场景必须用 `#{}`**：自动按类型加单引号转义，且同结构 SQL 可复用数据库预编译执行计划缓存。
- **什么时候不得不使用 `${}`**：SQL 语法结构中**无法用 `?` 占位的位置**，如动态表名（分表 `order_${year}`）、动态列名、`ORDER BY ${sortField}`。
- **使用 `${}` 的安全底线**：**绝对不能直接接收前端原始字符串**，必须在 Java 代码层做**严格白名单枚举校验**！

**面试官连环追问**：
- **问：模糊查询 `LIKE` 用 `#{}` 怎么安全写法？**
  - **答**：使用 `LIKE CONCAT('%', #{keyword}, '%')`（或业务层提前拼接好 `%` 后直接 `LIKE #{keyword}`），千万不要写成 `LIKE '%${keyword}%'`。

---

## Q14. MyBatis 一级缓存和二级缓存的区别？为什么生产环境普遍禁用二级缓存？
`⭐⭐ 高频`

**一句话结论**：一级缓存是 **`SqlSession` 级别**（默认开启，底层 `HashMap`）；二级缓存是 **`Mapper Namespace` 级别**（跨 `SqlSession` 共享，默认关闭）；生产环境普遍禁用二级缓存是因为**多表关联查询极易导致脏数据**。

**核心原理与要点**：
- **一级缓存失效场景**：不同 `SqlSession`（注意：Spring 整合 MyBatis 时，**未开启 `@Transactional` 事务的每次查询都会创建新 `SqlSession`，一级缓存实际上不生效**；只有在同一事务内才共享 `SqlSession`）、中间执行了任何增删改操作（`insert`/`update`/`delete`）或手动 `clearCache()`。
- **为什么慎用二级缓存**：二级缓存按单个 `Mapper` 命名空间隔离。如果 `OrderMapper` 做了多表 `JOIN` 查了 `user` 表并缓存结果，此时 `UserMapper` 更新了用户名，它只会清空 `UserMapper` 的缓存，不会清空 `OrderMapper` 的缓存，直接产生**难以察觉的脏读**！企业级缓存统一由 **Redis** 在 Service 层精细控制。

**面试官连环追问**：
- **问：如果微服务多实例部署，一级缓存会导致脏读吗？**
  - **答**：在长事务内是有可能的！如果实例 A 开启事务查了一次数据（进一级缓存），期间实例 B 修改了该数据并提交，实例 A 在同一事务内再查一次会直接命中本地一级缓存读到旧值（即使数据库隔离级别设成 RC）。

---

## Q15. MyBatis 插件（Interceptor）的底层原理是什么？PageHelper 是怎么实现分页的？
`⭐⭐ 高频`

**一句话结论**：MyBatis 插件基于 **JDK 动态代理 + 责任链模式**，允许拦截四大核心对象（`Executor`、`StatementHandler`、`ParameterHandler`、`ResultSetHandler`）的方法调用；PageHelper 正是拦截 `Executor.query()` 改写 SQL 实现物理分页。

**核心原理与要点**：
- **PageHelper 执行机制**：
  1. 业务调用 `PageHelper.startPage(1, 10)` 将分页参数存入 **`ThreadLocal`**。
  2. 紧随其后的第一条 MyBatis 查询被 `PageInterceptor` 拦截。
  3. 拦截器读取 `ThreadLocal` 参数，自动先执行一条 `SELECT COUNT(0) ...` 统计总数，再把原 SQL 改写成 `... LIMIT 0, 10` 执行物理分页，并在 `finally` 中清理 `ThreadLocal`。
- **PageHelper 经典线上坑**：调用 `PageHelper.startPage()` 后，如果中间因为 `if` 条件分支或抛异常导致**没有执行 SQL**，残留的 `ThreadLocal` 分页参数会被同一线程的**下一次无关查询**误消费，引发诡异的“分页串号” Bug！务必把 `startPage()` 紧贴查询语句前一行（或用 `startPage().doSelectPage(...)` Lambda 写法）。

**面试官连环追问**：
- **问：如果配置了多个 MyBatis 插件，它们的执行顺序是怎样的？**
  - **答**：采用多层动态代理嵌套（洋葱模型），**后配置的插件先包装在外层，因此先执行前置拦截**。

---

## Q16. MyBatis 执行一条 SQL 的完整流程是什么？`Mapper` 接口没有实现类为何能直接调用？
`⭐⭐ 高频`

**一句话结论**：`Mapper` 接口在启动时被 Spring/MyBatis 通过 `MapperFactoryBean` + **`MapperProxy`（JDK 动态代理）**生成了代理对象；调用接口方法时，代理根据 `全类名 + 方法名` 定位到 XML 中的 `MappedStatement`，交给 `SqlSession` → `Executor` → `StatementHandler` 执行并映射结果。

**核心原理与要点**：
1. 读取配置与 XML，解析为全局唯一的 `Configuration`（每条 SQL 封装为一个 `MappedStatement`）。
2. 调用 `mapper.selectById(1)` → 进入 `MapperProxy.invoke()`。
3. 委托 `SqlSession` → `Executor`（查缓存）→ `StatementHandler`（预编译 SQL）→ `ParameterHandler`（设置参数）→ JDBC 执行 → `ResultSetHandler`（反射映射为 Java POJO）。

**面试官连环追问**：
- **问：MyBatis 的 `Mapper` 接口里的方法支持重载吗？**
  - **答**：**不支持！** 因为 MyBatis 内部维护了一个 `Map<String, MappedStatement>`，Key 就是 **`namespace + "." + 方法名`**（不包含参数类型），方法重载会导致 Key 冲突直接启动报错。
