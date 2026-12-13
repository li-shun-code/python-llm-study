---
title: 01 · Java 核心基础（高频 18 题）
order: 1
---

# 01 · Java 核心基础（高频 18 题）

> 本篇聚焦一面必问的 Java SE 核心基础：类型系统、字符串与不可变性、面向对象、异常、反射与动态代理、泛型擦除、SPI、I/O 模型与 Java 8/17/21 演进。每题按「**一句话结论 → 核心原理 → 面试官连环追问**」组织，方便直接背诵与深挖。

## Q1. JDK、JRE、JVM 三者是什么关系？Java 如何实现“一次编写，到处运行”？
`⭐⭐ 高频`

**一句话结论**：`JDK ⊃ JRE ⊃ JVM`。Java 源码经 `javac` 编译为平台无关的 `.class` 字节码，由不同操作系统上对应的 JVM 解释或即时编译（JIT）为本地机器码执行，从而实现跨平台。

**核心原理与要点**：
- **JVM（Java Virtual Machine）**：执行字节码的虚拟机，负责类加载、内存管理、垃圾回收与 JIT 编译。注意：**Java 跨平台，但 JVM 本身不跨平台**（Windows/Linux/macOS 各有专属实现）。
- **JRE（Java Runtime Environment）**：运行期环境 = JVM + 核心类库（如 `java.lang`、`java.util`）。
- **JDK（Java Development Kit）**：开发工具包 = JRE + 开发/诊断工具（`javac`、`javadoc`、`jps`、`jstat`、`jmap`、`jstack`、`jfr` 等）。JDK 11 起官方不再单独分发 JRE，可通过 `jlink` 按需裁剪运行时镜像。

**面试官连环追问**：
- **问：Java 是解释型语言还是编译型语言？**
  - **答**：两者兼具。前端编译（`javac`）将 `.java` 编译为 `.class` 字节码；运行时 HotSpot 采用**解释器 + JIT（C1/C2）混合模式**——冷代码直接解释执行启动快，热点代码由 JIT 编译为本地机器码缓存执行，兼顾启动速度与峰值吞吐。

---

## Q2. 基本数据类型与包装类的区别？`Integer` 缓存池有什么坑？
`⭐⭐⭐ 必考`

**一句话结论**：基本类型直接存值（局部变量在栈帧、成员变量随对象在堆），无 `null` 且无对象头开销；包装类是引用类型，支持泛型与 `null`，并在自动装箱时复用常用值缓存池。

**核心原理与要点**：

| 基本类型 | 字节数 | 包装类 | 缓存池范围（默认） |
| :--- | :--- | :--- | :--- |
| `byte` | 1 | `Byte` | `-128 ~ 127`（全范围） |
| `short` | 2 | `Short` | `-128 ~ 127` |
| `int` | 4 | `Integer` | `-128 ~ 127`（可通过 `-XX:AutoBoxCacheMax` 调大上限） |
| `long` | 8 | `Long` | `-128 ~ 127` |
| `char` | 2 | `Character` | `0 ~ 127` |
| `boolean` | 1（数组中 1B） | `Boolean` | `TRUE`、`FALSE` |
| `float` / `double` | 4 / 8 | `Float` / `Double` | **无缓存池** |

```java
Integer a = 127, b = 127;
System.out.println(a == b);      // true（命中 IntegerCache）
Integer c = 128, d = 128;
System.out.println(c == d);      // false（超出缓存，new 新对象）
System.out.println(c.equals(d)); // true（包装类判等必须用 equals）
```

**面试官连环追问**：
- **问：自动拆箱在什么场景容易触发 `NullPointerException`？**
  - **答**：典型如三元运算符 `flag ? integerVal : 0`——当右侧为基本类型 `int` 时，编译器会对左侧 `Integer` 强制调用 `intValue()` 自动拆箱，若 `integerVal` 为 `null` 直接抛 NPE；同理 POJO 实体类字段应统一用包装类（避免默认值 `0` 掩盖未赋值），RPC 返回值拆箱前须判空。

---

## Q3. `==`、`equals()` 与 `hashCode()` 有什么关系？为什么重写 `equals()` 必须重写 `hashCode()`？
`⭐⭐⭐ 必考`

**一句话结论**：`==` 对基本类型比值、对引用类型比内存地址；`equals()` 默认等价于 `==`，重写后用于比较逻辑内容；`hashCode()` 用于哈希集合快速定位桶位，**相等的对象必须拥有相同的哈希码**。

**核心原理与要点**：
- **`equals()` 与 `hashCode()` 契约**：
  1. `a.equals(b) == true` → **必须** `a.hashCode() == b.hashCode()`。
  2. `a.hashCode() == b.hashCode()` → `a.equals(b)` **不一定**为 `true`（哈希冲突）。
  3. `a.hashCode() != b.hashCode()` → `a.equals(b)` **一定**为 `false`。
- **只重写 `equals()` 不重写 `hashCode()` 的后果**：放入 `HashMap` / `HashSet` 时，两个逻辑相等的对象因继承 `Object.hashCode()` 算出不同哈希值，被分到不同桶位，导致 `map.get(new Key(...))` 查不到或 `HashSet` 存入重复元素。

**面试官连环追问**：
- **问：把一个可变对象作为 `HashMap` 的 Key 后，修改了参与 `hashCode()` 计算的字段会发生什么？**
  - **答**：修改字段后对象新的 `hashCode()` 改变，再次 `get()` / `remove()` 时会定位到新桶位找不到原 Entry，原对象永久滞留在旧桶中既查不到也删不掉，造成**逻辑内存泄漏**。因此 `HashMap` 的 Key 强烈推荐使用不可变对象（如 `String`、`Integer`）。

---

## Q4. `String`、`StringBuilder`、`StringBuffer` 区别？`new String("abc")` 创建了几个对象？
`⭐⭐⭐ 必考`

**一句话结论**：`String` 不可变；`StringBuilder` 可变且非线程安全（性能最高）；`StringBuffer` 可变且方法加 `synchronized` 线程安全。`new String("abc")` 创建 **1 个或 2 个**对象（取决于常量池是否已存在 `"abc"`）。

**核心原理与要点**：

| 维度 | `String` | `StringBuilder` | `StringBuffer` |
| :--- | :--- | :--- | :--- |
| 可变性 | 不可变 | 可变（继承 `AbstractStringBuilder`） | 可变 |
| 线程安全 | 天然线程安全 | 非线程安全 | 线程安全（方法级 `synchronized`） |
| 适用场景 | 少量拼接、常量、Map Key | 单线程高频拼接（首选） | 多线程共享拼接 |

- **`new String("abc")` 拆解**：
  1. 若字符串常量池中尚无 `"abc"`：先在常量池创建 `"abc"`（1 个），再在堆中 `new String` 对象（第 2 个）→ **共 2 个**。
  2. 若常量池已有 `"abc"`：只在堆中创建 `new String` 对象 → **共 1 个**。
- **`intern()` 机制（JDK 7+）**：字符串常量池已移至**堆**中。调用 `s.intern()` 时，若常量池无该字面量，直接把堆中已有对象引用登记进常量池并返回（不再拷贝一份对象）。

**面试官连环追问**：
- **问：循环体里用 `+` 拼接字符串为什么会被代码审查打回？**
  - **答**：`String s = a + b` 在字节码层（JDK 8）会被编译成 `new StringBuilder().append(a).append(b).toString()`，放在 `for` 循环中意味着每次迭代都新建一个 `StringBuilder` 和结果 `String` 对象，产生大量短命垃圾；应在循环外显式创建一个 `StringBuilder`（最好预估初始容量避免多次 `Arrays.copyOf` 扩容）。

---

## Q5. 为什么 `String` 要设计成不可变类？JDK 9 做了什么底层优化？
`⭐⭐⭐ 必考`

**一句话结论**：不可变性保证了**字符串常量池复用、哈希值缓存、`HashMap` Key 安全、天然线程安全以及类加载/网络路径等系统级安全**；JDK 9 将底层 `char[]` 改为 `byte[]` + `coder` 标识，大幅节省 Latin-1 字符内存。

**核心原理与要点**：
- **不可变的实现条件**：类用 `final` 修饰（禁止继承覆写）、底层数组 `private final` 且不对外暴露引用、所有修改操作（`substring`/`replace`）均返回新对象。
- **五大收益**：
  1. **常量池共享**：多个引用安全指向同一字面量，极大节省堆内存。
  2. **缓存 `hashCode`**：`String` 内部有 `private int hash` 字段，首次计算后缓存，用作 `HashMap` Key 极快。
  3. **线程安全**：无需同步即可在多线程间自由共享。
  4. **安全性**：文件路径、DB 连接串、反射类名等参数不可被调用方中途篡改。
- **JDK 9 Compact Strings 优化**：绝大多数业务字符串仅含 ASCII/Latin-1 字符，用 `char[]`（2 字节/字符）浪费一半空间；改为 `byte[]` + `byte coder`（`LATIN1=0` 占 1 字节，`UTF16=1` 占 2 字节），堆内存占用与 GC 压力显著下降。

**面试官连环追问**：
- **问：`String` 真的绝对不可变吗？反射能改吗？**
  - **答**：在 JDK 8 中通过反射获取 `value` 字段 `setAccessible(true)` 可以修改数组内容（会导致常量池中所有指向该字面量的引用同时被污染，极危险）；JDK 9+ 模块化强封装（`--illegal-access=deny`）默认已禁止跨模块反射访问 `java.base` 内部私有字段。

---

## Q6. 面向对象三大特性是什么？重载（Overload）与重写（Override）的区别？
`⭐⭐ 高频`

**一句话结论**：封装隐藏实现细节、继承复用并扩展行为、多态实现接口与实现解耦；**重载是编译期静态分派（同类同名不同参），重写是运行期动态分派（子类覆盖父类同签名方法）**。

**核心原理与要点**：

| 对比维度 | 重载（Overload） | 重写（Override） |
| :--- | :--- | :--- |
| 发生位置 | 同一个类（或父子类间） | 继承/实现关系的父子类之间 |
| 参数列表 | **必须不同**（个数/类型/顺序） | **必须完全相同** |
| 返回值类型 | 可不同（仅返回值不同不构成重载） | 相同或为其子类型（协变返回） |
| 访问修饰符 | 无限制 | 子类不能比父类更严格（如 `protected` → `public`） |
| 抛出异常 | 无限制 | 子类不能抛出比父类更宽泛的 Checked 异常 |
| 绑定时机 | 编译期静态绑定 | 运行期动态绑定（`invokevirtual` 查虚方法表 vtable） |

**面试官连环追问**：
- **问：`static`、`private`、`final` 修饰的方法能被重写吗？**
  - **答**：都不能。`private` 对子类不可见；`final` 显式禁止重写；`static` 属于类而非实例，子类定义同名静态方法只是**隐藏（Hide）**而非多态重写，调用哪个取决于编译期引用类型。

---

## Q7. 接口（Interface）与抽象类（Abstract Class）的区别与演进？
`⭐⭐ 高频`

**一句话结论**：抽象类表达 **is-a（模板与状态复用）**，单继承、可有构造器和实例字段；接口表达 **can-do（能力契约）**，多实现、无实例状态，JDK 8/9 后新增 `default`/`static`/`private` 方法。

**核心原理与要点**：

| 维度 | 抽象类（`abstract class`） | 接口（`interface`） |
| :--- | :--- | :--- |
| 继承/实现 | 单继承 | 多实现，且接口间可多继承 |
| 成员变量 | 任意访问权限的实例/静态变量 | 默认 `public static final` 常量 |
| 构造器 | 有（供子类初始化父类状态） | 无 |
| 方法演进 | 普通方法 + 抽象方法 | JDK 8 新增 `default`、`static` 方法；JDK 9 新增 `private` 辅助方法 |
| 典型设计模式 | 模板方法模式（如 AQS、`HttpServlet`） | 策略模式、SPI 契约（如 `Comparable`、`List`） |

**面试官连环追问**：
- **问：JDK 8 为什么要在接口中引入 `default` 方法？如果实现的两个接口有同名 `default` 方法怎么冲突解决？**
  - **答**：为了在不破坏海量已有实现类的前提下给老接口平滑扩展新能力（如给 `Collection` 增加 `stream()`、`forEach()`）。若两接口存在同名 `default` 方法，编译会报冲突，实现类必须显式重写该方法，并通过 `InterfaceA.super.method()` 指定调用哪一方。

---

## Q8. Java 为什么只有“值传递”没有“引用传递”？
`⭐⭐ 高频`

**一句话结论**：Java 调用方法时，对基本类型传递的是**数值副本**，对对象传递的是**对象引用地址的副本**；方法内可以修改该地址指向对象的内部状态，但无法改变调用方原引用变量的指向。

**核心原理与要点**：
```java
void swap(StringBuilder a, StringBuilder b) {
    a.append("!");       // 修改堆中同一对象的内部状态 -> 调用方可见
    StringBuilder t = a;
    a = b; b = t;        // 仅交换形参局部变量的副本指向 -> 调用方原引用不变
}
```
- **区分关键**：真正的“引用传递”（如 C++ `int& x`）允许被调函数直接把调用方变量 `x` 重新绑定到另一个对象上；Java 永远做不到让被调方法改变调用方局部变量的指向。

**面试官连环追问**：
- **问：如果传入一个 `String` 参数，在方法里 `s = "new"` 会影响外部吗？**
  - **答**：不会。一方面是值传递（改的是形参副本），另一方面 `String` 不可变，连修改内部状态也不可能。

---

## Q9. 深拷贝、浅拷贝与引用拷贝的区别？工程上怎么实现深拷贝？
`⭐⭐ 高频`

**一句话结论**：引用拷贝只复制地址（同一对象）；浅拷贝新建外层对象但内部引用字段仍共享原对象；深拷贝递归复制所有层级引用对象，新旧对象完全隔离。

**核心原理与要点**：
- **浅拷贝**：实现 `Cloneable` 并重写 `Object.clone()`，基本类型和不可变对象独立，但内部的 `List`/自定义对象仍指向同一块堆内存。
- **深拷贝 4 种工程方案**：
  1. **拷贝构造器 / 静态工厂**（最推荐）：显式可控、性能最好、无反射开销。
  2. **MapStruct**（推荐用于 DTO/BO 转换）：编译期生成字节码，性能接近手写 `getter/setter`。
  3. **JSON 序列化反序列化**（Jackson / Fastjson2）：简单通用，但性能较低且需注意泛型擦除与循环引用。
  4. **Java 原生序列化**（`ObjectOutputStream` / Commons `SerializationUtils.clone`）：要求所有层级实现 `Serializable`，性能最差，生产少用。

**面试官连环追问**：
- **问：Spring 的 `BeanUtils.copyProperties()` 是深拷贝还是浅拷贝？**
  - **答**：**浅拷贝**。它通过反射按同名属性复制引用，若源对象包含嵌套对象或集合，目标对象修改嵌套内容会直接污染源对象。

---

## Q10. Java 异常体系结构是怎样的？`try-catch-finally` 有哪些经典坑？
`⭐⭐⭐ 必考`

**一句话结论**：顶层是 `Throwable`，下分 `Error`（JVM 级不可恢复错误）与 `Exception`（受检异常 Checked 与非受检异常 `RuntimeException`）；`finally` 总会执行，**严禁在 `finally` 中写 `return`**。

**核心原理与要点**：
```mermaid
flowchart TD
    T["Throwable"] --> E["Error (OOM / StackOverflowError)"]
    T --> EX["Exception"]
    EX --> CE["Checked Exception (IOException / SQLException)"]
    EX --> RE["RuntimeException (NPE / IAE / ClassCast)"]
```
- **`finally` 经典坑**：
  1. 若 `try` 和 `finally` 都有 `return`，`finally` 的 `return` 会**直接覆盖** `try` 的返回值，甚至**吞掉 `try`/`catch` 中抛出的异常**！
  2. 若 `try` 返回基本类型局部变量，在 `finally` 中修改该变量但不 `return`，返回值仍是修改前压栈保存的副本。
  3. 仅在 `System.exit(0)`、守护线程被终止、JVM 崩溃或断电时 `finally` 才不执行。
- **`try-with-resources`（JDK 7+）**：实现 `AutoCloseable` 的资源自动关闭，若 `try` 块和 `close()` 同时抛异常，主异常会被保留，关闭异常通过 `addSuppressed()` 挂载为抑制异常，不会丢主异常。

**面试官连环追问**：
- **问：为什么频繁抛出异常会影响系统性能？**
  - **答**：`new Exception()` 默认调用 `fillInStackTrace()` 抓取整个线程调用栈快照，开销极大。因此禁止用异常控制正常业务流程；高并发内部流转若需无栈异常，可重写 `fillInStackTrace()` 直接 `return this`。

---

## Q11. Java 反射的原理是什么？为什么慢？有哪些应用场景？
`⭐⭐ 高频`

**一句话结论**：反射是在运行期通过 `Class` 元数据动态获取类结构、构造对象与调用方法的能力；它是 Spring IoC、MyBatis、Jackson、RPC 框架的基石，但会带来动态解析与 JIT 内联受阻开销。

**核心原理与要点**：
- **核心入口**：获取 `Class` 对象的 4 种方式：`类名.class`（不触发初始化）、`对象.getClass()`、`Class.forName("全类名")`（默认触发初始化）、`ClassLoader.loadClass()`（不触发初始化）。
- **为什么反射比直接调用慢**：
  1. 需要做访问权限校验（`setAccessible(true)` 可跳过校验提速）。
  2. 参数需自动装箱并封装成 `Object[]` 数组。
  3. JIT 难以做方法内联与逃逸分析优化（不过 HotSpot 的 Inflation 机制在调用超过 15 次后会动态生成字节码 `GeneratedMethodAccessor` 加速，JDK 18+ 改用 `MethodHandle` 实现）。

**面试官连环追问**：
- **问：反射会破坏单例模式吗？怎么防？**
  - **答**：会，反射可强行调用私有构造器。防线：普通单例在构造器中判断实例非空则抛异常；**最彻底方案是用 `enum` 枚举实现单例**，JVM 在 `Constructor.newInstance()` 源码级直接禁止反射创建枚举实例。

---

## Q12. JDK 动态代理与 CGLIB 动态代理的底层原理和区别？
`⭐⭐⭐ 必考`

**一句话结论**：JDK 动态代理基于**接口 + 反射**（生成实现目标接口的 `$Proxy` 类）；CGLIB 基于 **ASM 字节码框架生成目标类的子类**，无需接口，通过 `FastClass` 索引机制避免反射调用。

**核心原理与要点**：

| 对比维度 | JDK 动态代理 | CGLIB 动态代理 |
| :--- | :--- | :--- |
| 实现条件 | 目标类**必须实现接口** | 无需接口，直接代理普通类 |
| 核心 API | `Proxy.newProxyInstance` + `InvocationHandler` | `Enhancer` + `MethodInterceptor` |
| 底层机制 | 生成实现接口的代理类，调用走反射 | ASM 生成目标子类，结合 `FastClass` 索引直接调用 |
| 限制 | 只能代理接口声明的方法 | 无法代理 `final` 类和 `final`/`private`/`static` 方法 |
| 创建与执行性能 | 创建快；JDK 8+ 执行性能已大幅追平 | 生成字节码慢；传统高并发调用略快 |

**面试官连环追问**：
- **问：Spring Boot 2.x 以后 AOP 默认用 JDK 还是 CGLIB？为什么？**
  - **答**：Spring Boot 2.x 起默认将 `spring.aop.proxy-target-class` 设为 `true`，**默认优先使用 CGLIB**。原因是业务代码里经常直接按具体实现类注入（`@Autowired UserServiceImpl`），若用 JDK 代理返回的是 `$Proxy` 接口类型而非实现类子类，启动注入时会报 `BeanNotOfRequiredTypeException`。

---

## Q13. 什么是泛型与类型擦除？`? extends T` 和 `? super T` 怎么用？
`⭐⭐⭐ 必考`

**一句话结论**：Java 泛型是**伪泛型（编译期语法糖）**，编译为字节码后类型参数会被擦除为 `Object` 或其上界，并在读取处自动插入强转指令；通配符遵循 **PECS 原则（Producer Extends, Consumer Super）**。

**核心原理与要点**：
- **类型擦除的表现与限制**：
  - `List<String>` 与 `List<Integer>` 运行期 `getClass()` 均为 `ArrayList.class`。
  - 不能 `new T()`、不能 `new T[]`、不能 `instanceof List<String>`、不能仅靠泛型参数不同构成重载。
  - **例外**：类/字段/方法签名上的泛型元数据会保留在字节码的 `Signature` 属性中，所以 Jackson `TypeReference` 和 Spring 能通过 `getGenericSuperclass()` 在运行期拿到泛型实参。
- **PECS 原则**：
  - `List<? extends Number>`（上界通配符）：**只读不写**（除 `null`），因为编译器不知道具体是 `Integer` 还是 `Double`，只知道读出来一定是 `Number`（Producer）。
  - `List<? super Integer>`（下界通配符）：**适合写入** `Integer` 及其子类，读取出来只能当 `Object`（Consumer）。

**面试官连环追问**：
- **问：Java 为什么不直接做 C# 那种真泛型（运行期保留类型）？**
  - **答**：为了**二进制向后兼容**。JDK 5 引入泛型时，必须保证旧版未泛型化的 `.class` 字节码和老代码能无缝调用新版泛型集合库，类型擦除保证了新旧字节码完全兼容。

---

## Q14. 注解（Annotation）的本质是什么？Spring 是如何解析注解的？
`⭐⭐ 高频`

**一句话结论**：注解本质上是**继承了 `java.lang.annotation.Annotation` 的特殊接口**；运行期注解（`@Retention(RetentionPolicy.RUNTIME)`）在获取时由 JVM 通过动态代理生成实现类，承载元数据供框架解析。

**核心原理与要点**：
- **四大元注解**：`@Target`（作用位置）、`@Retention`（生命周期：`SOURCE` 编译丢弃如 `@Override`、`CLASS` 进字节码但运行不保留、`RUNTIME` 运行期反射可见）、`@Documented`、`@Inherited`（仅类继承有效，接口无效）。
- **Spring 解析机制**：
  - 编译期/打包期：`AnnotationProcessor`（如 Lombok、MapStruct）在编译期直接改 AST 生成代码。
  - 运行期：Spring 启动时通过 ASM 读取 `.class` 字节码元数据（无需先加载类到 JVM，节省内存）扫描 `@Component`/`@Service`，并在 `BeanPostProcessor` 阶段反射解析 `@Autowired`、`@Value`、`@Transactional`。

**面试官连环追问**：
- **问：自定义一个接口防重提交或操作日志注解，怎么落地？**
  - **答**：定义 `@Retention(RUNTIME)` + `@Target(METHOD)` 注解，配合 Spring AOP `@Around("@annotation(xxx)")` 拦截方法，在切面里拿 `MethodSignature` 解析注解参数、SpEL 表达式与请求上下文，执行前置校验或后置异步落库。

---

## Q15. 什么是 Java SPI 机制？它有什么缺陷？Dubbo SPI 做了哪些增强？
`⭐⭐ 高频`

**一句话结论**：SPI（Service Provider Interface）是面向接口的**服务发现与解耦机制**——调用方定标准接口，第三方在 `META-INF/services/接口全限定名` 文件中声明实现类，`ServiceLoader` 运行期自动加载。

**核心原理与要点**：
- **经典案例**：JDBC `DriverManager`（JDK 制定 `java.sql.Driver` 接口，MySQL/PG 厂商各自提供实现，无需 `Class.forName` 即可自动注册驱动）、SLF4J 日志门面、Spring Boot 的 `AutoConfiguration.imports`（思想同源）。
- **JDK SPI 的 3 大缺陷**：
  1. 无法按需加载，一次性把配置文件里所有实现类全实例化，浪费资源。
  2. 不支持按名称（Key）精准获取某一个实现。
  3. 不支持 IoC 依赖注入与 AOP 自动包装。
- **Dubbo SPI 增强**：配置文件改为 `key=实现类` 格式，支持按需加载、`@Adaptive` 自适应扩展、自动注入（IoC）与 Wrapper 包装类（AOP）。

**面试官连环追问**：
- **问：JDBC 的 `DriverManager` 为什么被称为打破了双亲委派？**
  - **答**：`DriverManager` 位于 `rt.jar` 由启动类加载器加载，但具体的 `com.mysql.cj.jdbc.Driver` 在应用 ClassPath 下，启动类加载器找不到它，因此内部使用**线程上下文类加载器（TCCL，默认 `AppClassLoader`）**逆向委派加载驱动类。

---

## Q16. 序列化中 `serialVersionUID` 有什么作用？`transient` 修饰的字段能被序列化吗？
`⭐⭐ 高频`

**一句话结论**：`serialVersionUID` 是反序列化时的**版本校验指纹**，不显式声明时增删字段会导致反序列化直接抛 `InvalidClassException`；`transient` 修饰的字段默认不参与序列化，反序列化后恢复为类型默认值。

**核心原理与要点**：
- **不参与序列化的字段**：`static` 字段（属于类而非对象状态）和 `transient` 字段。
- **常见大坑**：`ArrayList` 的底层 `transient Object[] elementData` 加了 `transient` 却依然能序列化！原因是它自定义了 `private void writeObject()` / `readObject()`，只序列化实际 `size` 个有效元素而非整个扩容数组，既省空间又提速。
- **生产避坑**：**严禁在网络传输或缓存中使用 Java 原生序列化**（体积大、性能差、跨语言不兼容，且存在著名的反序列化远程代码执行漏洞）；生产统一用 **Protobuf / Kryo / Hessian2 / JSON**。

**面试官连环追问**：
- **问：如果类里显式指定了 `serialVersionUID = 1L`，后来新增了一个字段，反序列化旧数据会报错吗？**
  - **答**：不会报错，新字段会被赋予对应类型的默认值（如 `null` 或 `0`）；若删除了旧字段，旧数据里多余的字段会被直接忽略。

---

## Q17. BIO、NIO、AIO 与 Linux I/O 多路复用有什么区别？
`⭐⭐⭐ 必考`

**一句话结论**：BIO 是同步阻塞（一连接一线程）；NIO 是同步非阻塞（基于 `Channel`、`Buffer`、`Selector` 单线程轮询万级连接）；AIO 是异步非阻塞（操作系统完成 I/O 后回调通知）。

**核心原理与要点**：

| 模型 | 阻塞与同步性 | 线程模型 | 适用场景 |
| :--- | :--- | :--- | :--- |
| **BIO** | 同步阻塞 | 1 连接 : 1 线程 | 连接数少且固定的简单架构 |
| **NIO** | 同步非阻塞（I/O 多路复用） | 少量线程管理海量连接 | **高并发长连接网关、IM、RPC（Netty 核心）** |
| **AIO** | 异步非阻塞（Proactor） | OS 完成后回调 | 连接数多且连接时长较长（Linux 下内核支持不如 epoll 成熟，Netty 已废弃 AIO） |

- **Linux 多路复用演进**：
  - `select`：fd 数量默认限制 1024，每次全量拷贝 fd 集合并 $O(n)$ 轮询。
  - `poll`：改用链表突破 1024 限制，但仍需全量拷贝与 $O(n)$ 遍历。
  - `epoll`：内核维护红黑树存注册 fd + 就绪链表存活跃事件，`epoll_wait` 直接返回就绪列表，时间复杂度 $O(1)$，支撑 C10K/C100K。

**面试官连环追问**：
- **问：Netty 为什么这么快？**
  - **答**：主从 Reactor 多线程模型 + `epoll` 多路复用 + **零拷贝**（`DirectByteBuffer` 堆外直接内存、`CompositeByteBuffer` 逻辑组合、`FileRegion` 底层 `transferTo`）+ 内存池化（`PooledByteBufAllocator`）+ 无锁串行化设计（同一 Channel 固定绑定单个 EventLoop 线程）。

---

## Q18. Java 8、17、21 最常考的新特性有哪些？
`⭐⭐ 高频`

**一句话结论**：Java 8 奠定了函数式编程基石（Lambda/Stream/Optional/新日期 API）；Java 17 LTS 强化了语言表达力与 GC（Record/Sealed/文本块/ZGC）；Java 21 LTS 带来革命性的**虚拟线程**与**分代 ZGC**。

**核心原理与要点**：
- **Java 8（必考）**：
  - Lambda 表达式与函数式接口（`Function`/`Predicate`/`Consumer`/`Supplier`）。
  - `Stream` 流（中间操作惰性求值、终端操作触发执行；注意 `parallelStream()` 共享 `ForkJoinPool.commonPool()`，I/O 场景慎用）。
  - `Optional` 优雅判空（区分 `orElse()` 无论是否为空都会执行入参构造，vs `orElseGet()` 惰性执行）。
  - `java.time`（`LocalDateTime`/`Instant`/`DateTimeFormatter`，彻底替代线程不安全的 `SimpleDateFormat`）。
- **Java 17 LTS**：`Record` 不可变数据载体（极适合 DTO）、`Sealed Classes` 密封类限制继承、`Switch` 模式匹配与表达式、文本块 `"""..."""`、生产级 ZGC。
- **Java 21 LTS**：**虚拟线程（Virtual Threads，JEP 444）**以同步写法实现高并发 I/O、**分代 ZGC**（亚毫秒停顿且吞吐更高）、`SequencedCollection` 有序集合统一接口。

**面试官连环追问**：
- **问：`Optional.ofNullable(x).orElse(createDefault())` 和 `orElseGet(() -> createDefault())` 有什么区别？**
  - **答**：即使 `x` 不为 `null`，`orElse()` 也会**立刻执行** `createDefault()`（如果里面查库或发 RPC 会造成严重性能浪费或副作用）；而 `orElseGet()` 接收 `Supplier`，只有在 `x == null` 时才惰性调用。
