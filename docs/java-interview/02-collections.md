---
title: 02 · Java 集合框架（高频 15 题）
order: 2
---

# 02 · Java 集合框架（高频 15 题）

> 集合框架是一面源码深挖的重灾区，尤其是 `ArrayList`、`HashMap`（1.7 vs 1.8）、`ConcurrentHashMap`（1.7 vs 1.8）、`LinkedHashMap` 与 `BlockingQueue`。吃透本篇 15 题，基本可以通关 95% 的集合面试问法。

## Q1. Java 集合框架的整体继承体系是怎样的？
`⭐⭐ 高频`

**一句话结论**：Java 集合分为 **`Collection`（单列元素）** 和 **`Map`（双列键值对）** 两大顶层接口，均不支持直接存基本数据类型（需装箱）。

**核心原理与要点**：
```mermaid
flowchart TD
    C["Collection (单列)"] --> L["List (有序可重复)"]
    C --> S["Set (无序不可重复)"]
    C --> Q["Queue / Deque (队列)"]
    L --> AL["ArrayList / LinkedList / CopyOnWriteArrayList"]
    S --> HS["HashSet / LinkedHashSet / TreeSet"]
    Q --> PQ["PriorityQueue / ArrayDeque / BlockingQueue"]

    M["Map (双列 KV)"] --> HM["HashMap / LinkedHashMap"]
    M --> TM["TreeMap (红黑树有序)"]
    M --> CHM["ConcurrentHashMap (并发安全)"]
```

**面试官连环追问**：
- **问：为什么 `Map` 不继承 `Collection` 接口？**
  - **答**：`Collection` 抽象的是单个元素的集合（`add(E)`、`iterator()`），而 `Map` 维护的是 `Key -> Value` 映射关系，操作语义完全不同；但 `Map` 提供了 `keySet()`、`values()`、`entrySet()` 三种视图将其桥接到 `Collection` 体系。

---

## Q2. `ArrayList` 与 `LinkedList` 的底层结构、复杂度与扩容机制？
`⭐⭐⭐ 必考`

**一句话结论**：`ArrayList` 底层是动态 `Object[]` 数组（随机访问 $O(1)$、尾部插入均摊 $O(1)$、中间增删 $O(n)$）；`LinkedList` 底层是双向链表（头尾增删 $O(1)$、随机查找 $O(n)$），**工程上 99% 场景首选 `ArrayList`**。

**核心原理与要点**：

| 对比维度 | `ArrayList` | `LinkedList` |
| :--- | :--- | :--- |
| 底层结构 | 动态数组 `Object[] elementData` | 双向链表（`Node` 含 `prev`/`item`/`next`） |
| 随机访问 `get(i)` | **$O(1)$** | $O(n)$（虽做了前后半段折半遍历，仍慢） |
| 头部/中间增删 | $O(n)$（需 `System.arraycopy` 搬移） | 定位 $O(n)$ + 改指针 $O(1)$ |
| 空间占用 | 连续内存，尾部可能有预留空槽 | 每节点额外多占 2 个引用指针 + 对象头，**CPU 缓存局部性差** |

- **`ArrayList` 扩容机制（JDK 8+）**：
  1. 无参构造 `new ArrayList()` 初始为空数组 `{}`（懒加载），**首次 `add()` 时才分配默认容量 10**。
  2. 触发扩容时：`int newCapacity = oldCapacity + (oldCapacity >> 1)`，即 **1.5 倍扩容**，通过 `Arrays.copyOf()` 底层调用 native `System.arraycopy()` 拷贝数据。
  3. 已知大概元素个数时务必用 `new ArrayList<>(expectedSize)`，避免多次扩容拷贝。

**面试官连环追问**：
- **问：为什么大家都说实际开发很少用 `LinkedList`，甚至中间插入也未必比 `ArrayList` 快？**
  - **答**：因为 `LinkedList` 插入前必须 $O(n)$ 遍历找节点，且节点分散在堆内存各处导致 **CPU Cache Miss 极高**；而 `ArrayList` 内存连续，`System.arraycopy` 是底层 C++ 内存块拷贝（`memmove`），中小规模数据下往往更快。真需要队列/双端队列时应优先用 `ArrayDeque`。

---

## Q3. `ArrayList` 实现 `RandomAccess` 接口有什么用？集合遍历怎么选？
`⭐⭐ 高频`

**一句话结论**：`RandomAccess` 是一个**空标记接口**，用于标识集合支持 $O(1)$ 快速随机访问，工具类（如 `Collections.binarySearch`）会据此动态切换下标遍历或迭代器遍历。

**核心原理与要点**：
- **`ArrayList`**：`for (int i = 0; i < size; i++)` 性能最优（无迭代器对象开销）。
- **`LinkedList`**：**严禁用普通 `for` + `get(i)` 遍历**（每次 `get(i)` 都要重头/尾遍历，整体退化为 $O(n^2)$），必须用 `Iterator` 或增强 `for` 循环（底层即 `Iterator`）。

**面试官连环追问**：
- **问：如何在遍历集合时安全地删除元素？**
  - **答**：使用 `Iterator.remove()` 或 JDK 8 的 `list.removeIf(predicate)`；绝对不要在增强 `for` 循环里直接调用 `list.remove()`，否则会触发 `ConcurrentModificationException`。

---

## Q4. 什么是 Fail-Fast（快速失败）与 Fail-Safe（安全失败）机制？
`⭐⭐⭐ 必考`

**一句话结论**：Fail-Fast 在遍历时一旦检测到集合结构被并发或非法修改（`modCount != expectedModCount`），立刻抛出 `ConcurrentModificationException`；Fail-Safe 基于底层副本遍历，不抛异常但只保证最终一致性。

**核心原理与要点**：
- **Fail-Fast（`java.util` 普通集合如 `ArrayList`/`HashMap`）**：
  - 每次 `add`/`remove`/`clear` 都会递增 `modCount`；创建迭代器时记录 `expectedModCount = modCount`；每次 `next()` 校验两者是否相等。
  - 注意：`Iterator.remove()` 在删除后会同步更新 `expectedModCount = modCount`，因此单线程下不会触发异常。
- **Fail-Safe（`java.util.concurrent` 并发集合）**：
  - 如 `CopyOnWriteArrayList` 遍历的是创建迭代器时的旧数组快照；`ConcurrentHashMap` 使用弱一致性迭代器，能容忍并发修改。

**面试官连环追问**：
- **问：单线程下也会触发 Fail-Fast 吗？**
  - **答**：会！Fail-Fast 并非只发生在多线程场景。单线程中用增强 `for` 循环遍历 `ArrayList` 时直接调用 `list.remove(obj)` 就会修改 `modCount` 而不更新迭代器内的 `expectedModCount`，立即抛 `ConcurrentModificationException`（但删除倒数第二个元素时因 `cursor == size` 刚好退出循环，是个隐蔽坑）。

---

## Q5. `HashMap` 底层数据结构在 JDK 1.7 和 JDK 1.8 有什么区别？
`⭐⭐⭐ 必考`

**一句话结论**：JDK 1.7 是 **数组 + 链表（头插法）**；JDK 1.8 升级为 **数组 + 链表（尾插法）+ 红黑树**，彻底解决了 1.7 并发扩容成环死循环，并把极端哈希冲突的查询复杂度从 $O(n)$ 优化到 $O(\log n)$。

**核心原理与要点**：

| 对比维度 | JDK 1.7 | JDK 1.8 |
| :--- | :--- | :--- |
| 数据结构 | 数组 + 单向链表（`Entry`） | 数组 + 单向链表（`Node`）+ 红黑树（`TreeNode`） |
| 链表插入方式 | **头插法**（多线程扩容易形成环形链表死循环） | **尾插法**（保持原顺序，避免成环） |
| 哈希扰动 | 4 次位运算 + 5 次异或（较复杂） | 1 次右移 16 位 + 1 次异或（简洁高效） |
| 扩容重算索引 | 重新计算每个元素哈希并取模 | 高低位拆分（`e.hash & oldCap == 0` 留原位，否则原位 + `oldCap`） |
| 扩容时机 | 先判断是否需要扩容再插入 | 先插入，再判断 `++size > threshold` 扩容 |

**面试官连环追问**：
- **问：JDK 1.8 的 `HashMap` 在多线程下就安全了吗？**
  - **答**：**仍然线程不安全！** 虽然尾插法解决了死循环，但并发 `put()` 仍会发生**数据覆盖丢失**（两个线程同时判空写入同一桶位）、`++size` 计数不准以及并发扩容导致节点丢失。多线程必须用 `ConcurrentHashMap`。

---

## Q6. `HashMap` 的 `put()` 完整流程是什么？为什么容量必须是 2 的幂次？
`⭐⭐⭐ 必考`

**一句话结论**：`put()` 依次执行「算扰动哈希 → 懒初始化数组 → 定位桶位 → 判空直插或链表/红黑树更新 → 判断树化与扩容」；容量取 2 的幂次是为了用**位运算 `(n - 1) & hash` 替代昂贵的取模 `%`**，同时让扩容时高低位拆分只需判断 1 个比特位。

**核心原理与要点**：
```mermaid
flowchart TD
    A["put(key, value)"] --> B["计算 hash: (h = key.hashCode()) ^ (h >>> 16)"]
    B --> C{"table 为空?"}
    C -->|"是"| D["resize() 初始化默认容量 16"]
    C -->|"否"| E["定位桶 i = (n - 1) & hash"]
    D --> E
    E --> F{"table[i] 为空?"}
    F -->|"是"| G["直接新建 Node 放入"]
    F -->|"否"| H{"首节点 key 相同?"}
    H -->|"是"| I["覆盖 value"]
    H -->|"否"| J{"是否为 TreeNode?"}
    J -->|"是"| K["红黑树插入/更新"]
    J -->|"否"| L["尾插遍历链表，长度 >= 8 尝试 treeifyBin"]
    G --> M{"++size > threshold?"}
    K --> M
    L --> M
    M -->|"是"| N["resize() 2 倍扩容"]
    M -->|"否"| O["结束返回"]
```
- **扰动函数 `(h = key.hashCode()) ^ (h >>> 16)`**：将高 16 位异或混入低 16 位，让小数组长度下高位特征也能参与桶位寻址，大幅降低哈希碰撞。
- **为什么默认负载因子是 `0.75`**：时间与空间的经典折中——过小（如 0.5）空间浪费大、扩容频繁；过大（如 1.0）哈希冲突剧增、链表变长。在 `0.75` 下，泊松分布显示同一桶内链表长度达到 8 的概率不到千万分之一。

**面试官连环追问**：
- **问：如果 `new HashMap<>(10)`，实际数组容量是多少？如果我计划存 100 条数据，初始容量传多少最合适？**
  - **答**：`tableSizeFor(10)` 会向上取最近的 2 的幂次，即 **16**。计划存 100 条数据时，为了避免触发 0.75 负载因子扩容，应传 `100 / 0.75 + 1 = 134`（实际分配 `256`），Guava 的 `Maps.newHashMapWithExpectedSize(100)` 正是按此公式计算。

---

## Q7. `HashMap` 扩容机制详解？为什么 JDK 1.7 会死循环？
`⭐⭐⭐ 必考`

**一句话结论**：每次扩容容量翻倍（`oldCap << 1`）；JDK 1.8 利用 `e.hash & oldCap` 判断新增高位是 `0` 还是 `1`，将原链表拆成「原位置」和「原位置 + `oldCap`」两条链，无需重算哈希；JDK 1.7 因**头插法逆序链表**在多线程并发扩容时易造成指针成环。

**核心原理与要点**：
- **JDK 1.8 高低位拆分**：假设 `oldCap = 16`（二进制 `10000`），扩容到 `32`（掩码 `11111`）：
  - 若 `e.hash & 16 == 0`：新下标 = 原下标 `j`（放入 `loHead/loTail` 链）。
  - 若 `e.hash & 16 != 0`：新下标 = `j + 16`（放入 `hiHead/hiTail` 链）。
  - 既省去了重新算 `hash % newCap`，又让冲突节点均匀打散到两个桶中。
- **JDK 1.7 死循环根因**：线程 A 刚读完 `e` 和 `next` 就挂起，线程 B 完成扩容并因头插法把 `A -> B` 反转成 `B -> A`；线程 A 恢复后继续执行头插，把 `B.next` 指回 `A` 形成环形链表，后续 `get()` 命中该桶直接无限死循环把 CPU 打到 100%。

**面试官连环追问**：
- **问：红黑树在扩容拆分后，元素变少了会自动退化回链表吗？**
  - **答**：会！扩容拆分红黑树时（`TreeNode.split`），如果拆分后的低位或高位子树节点数 `<= 6`（`UNTREEIFY_THRESHOLD`），就会自动调用 `untreeify()` 退化回普通链表。

---

## Q8. `HashMap` 为什么树化阈值是 8、退化阈值是 6、且要求数组长度 `>= 64`？
`⭐⭐⭐ 必考`

**一句话结论**：选 8 是基于泊松分布（正常哈希下冲突到 8 的概率仅 $0.00000006$）平衡链表与红黑树空间开销；退化设 6 留出缓冲区间防频繁震荡；数组长度 `< 64` 时优先扩容而非树化。

**核心原理与要点**：
1. **为什么是 8**：`TreeNode` 占用内存约为普通 `Node` 的 2 倍（多出父/左/右/红黑标志字段），短链表遍历极快没必要树化；只有当哈希函数极差或遭遇 HashDoS 攻击导致链表长度达到 8 时，才转为红黑树兜底 $O(\log n)$。
2. **为什么退化是 6 而不是 7**：如果在 8 处频繁插入/删除，阈值紧挨着会导致链表与红黑树反复转换（抖动），留出 `6 ~ 8` 的滞回区间可避免性能抖动。
3. **为什么要求 `table.length >= 64`（`MIN_TREEIFY_CAPACITY`）**：数组太小时冲突大概率是因为桶太少，直接扩容翻倍把元素打散比建红黑树更划算。

**面试官连环追问**：
- **问：为什么选择红黑树而不是 AVL 树？**
  - **答**：AVL 树追求绝对平衡（左右子树高度差不超过 1），每次插入/删除可能触发多次旋转；红黑树是弱平衡二叉搜索树（最长路径不超过最短路径 2 倍），**查询略逊于 AVL，但插入/删除最多旋转 2~3 次，读写综合性能在 `HashMap` 场景更优**。

---

## Q9. `ConcurrentHashMap` 在 JDK 1.7 和 JDK 1.8 的底层实现有什么区别？
`⭐⭐⭐ 必考`

**一句话结论**：JDK 1.7 采用 **`Segment` 分段锁**（继承 `ReentrantLock`，默认 16 段，锁粒度粗且并发度固定）；JDK 1.8 彻底废弃分段锁，改为 **数组 + 链表 + 红黑树 + `CAS` + 桶首节点 `synchronized` + 多线程协助扩容**，锁粒度细化到单个桶。

**核心原理与要点**：

| 对比维度 | JDK 1.7 | JDK 1.8 |
| :--- | :--- | :--- |
| 数据结构 | `Segment[]` + `HashEntry[]` + 链表 | `Node[]` + 链表 + 红黑树 |
| 锁机制 | `Segment` 分段锁（`ReentrantLock`） | 空桶 **CAS** 写入 + 冲突桶 **`synchronized` 锁头节点** |
| 并发度 | 固定等于 `Segment` 数量（默认 16） | 随数组长度动态增长（理论等于桶数量） |
| 读操作 `get()` | 无锁（`volatile` 修饰 `value` 与 `next`） | 无锁（`volatile` 修饰 `val` 与 `next`） |
| 扩容机制 | 各 `Segment` 独立扩容 | **多线程协助扩容（`ForwardingNode` 标记迁移中桶位）** |

**面试官连环追问**：
- **问：JDK 1.8 为什么放弃 `ReentrantLock` 改用 `synchronized` 锁头节点？**
  - **答**：第一，JDK 6 以后 `synchronized` 引入偏向/轻量/自旋锁优化，低竞争下性能已不输 `ReentrantLock`；第二，`synchronized` 是 JVM 原生关键字，直接锁桶头 `Node` 无需额外继承 `AQS` 或创建锁对象，**极大节省海量桶场景下的内存开销**。

---

## Q10. `ConcurrentHashMap` 的 `size()` 如何高效统计？为什么不允许 `null` 键值？
`⭐⭐ 高频`

**一句话结论**：`size()` 借鉴 `LongAdder` 分段思想，通过 `baseCount + CounterCell[]` 汇总实现高并发无锁统计（返回弱一致近似值）；禁止 `null` 键值是为了**消除多线程下的二义性**。

**核心原理与要点**：
- **`size()` 计数机制**：低并发时直接 CAS 更新 `baseCount`；CAS 竞争失败则将增量分散到 `CounterCell[]` 数组中（用 `@Contended` 防伪共享），`size()` 返回 `baseCount + sum(CounterCell)`。元素超过 `Integer.MAX_VALUE` 时应使用 `mappingCount()`。
- **为什么不允许 `key == null` 或 `value == null`**：
  - 单线程 `HashMap` 中，`get(k) == null` 可以通过 `containsKey(k)` 区分“Key 不存在”还是“Value 本身是 null”。
  - 多线程 `ConcurrentHashMap` 中，`get(k)` 和 `containsKey(k)` 之间可能被其他线程并发修改，无法判断真实状态，因此 Doug Lea 在设计层面直接禁止 `null` 键值。

**面试官连环追问**：
- **问：`ConcurrentHashMap` 组合操作 `if (!map.containsKey(k)) map.put(k, v)` 线程安全吗？**
  - **答**：**不安全！** 虽然单次 `containsKey` 和 `put` 各自原子，但组合起来存在竞态条件；必须改用原子复合方法 `putIfAbsent(k, v)` 或 `computeIfAbsent(k, k -> createVal())`（注意：JDK 8 中 `computeIfAbsent` 在同一桶递归调用会导致死锁，JDK 9+ 已修复）。

---

## Q11. `LinkedHashMap` 底层原理是什么？如何用它手写一个 LRU 缓存？
`⭐⭐⭐ 必考`

**一句话结论**：`LinkedHashMap` 继承自 `HashMap`，在每个节点上额外维护一条**双向链表**以记录插入顺序或访问顺序（`accessOrder = true`），重写 `removeEldestEntry()` 即可 10 行实现标准 LRU 缓存。

**核心原理与要点**：
- `accessOrder = false`（默认）：按插入顺序遍历。
- `accessOrder = true`：每次 `get()` 或 `put()` 更新已有节点时，自动将该节点移动到双向链表尾部，链表头部即为**最近最少使用（LRU）**的元素。

```java
public class LruCache<K, V> extends LinkedHashMap<K, V> {
    private final int capacity;

    public LruCache(int capacity) {
        // 初始容量、负载因子 0.75、开启按访问顺序排序
        super(capacity, 0.75f, true);
        this.capacity = capacity;
    }

    @Override
    protected boolean removeEldestEntry(Map.Entry<K, V> eldest) {
        return size() > capacity;
    }
}
```

**面试官连环追问**：
- **问：如果不让用 `LinkedHashMap`，手撕一个线程安全或 $O(1)$ 的 LRU 怎么做？**
  - **答**：`HashMap<K, Node>` + **手写双向链表**（带哨兵头尾节点 `head`/`tail`）。`get` 命中时把节点从链表摘除并移到头部；`put` 超出容量时淘汰 `tail.prev` 并同步从 `HashMap` 删除。若要高并发线程安全，可参考 Caffeine 采用分片锁 + 读写缓冲队列（RingBuffer）异步更新淘汰策略。

---

## Q12. `TreeMap` 底层原理是什么？`Comparable` 和 `Comparator` 有什么区别？
`⭐⭐ 高频`

**一句话结论**：`TreeMap` 底层基于**红黑树**实现，所有 Key 按自然顺序或自定义比较器有序排列，增删改查时间复杂度均为 $O(\log n)$。

**核心原理与要点**：
- **`Comparable`（内部比较器）**：位于 `java.lang`，由类自身实现 `compareTo(T o)`，定义默认自然排序，侵入性强。
- **`Comparator`（外部比较器）**：位于 `java.util`，通过独立策略类或 Lambda 传入 `compare(T o1, T o2)`，灵活解耦，可为同一类定义多种排序规则。
- **典型场景**：需要范围查询（`subMap`、`ceilingKey`、`floorKey`）或**一致性 Hash 环**（用 `TreeMap.tailMap(hash)` 顺时针找最近节点）。

**面试官连环追问**：
- **问：`TreeMap` 允许 `null` Key 吗？**
  - **答**：默认自然排序下不允许（调用 `key.compareTo()` 会抛 NPE）；只有传入自定义 `Comparator` 且显式处理了 `null` 比较逻辑时才允许。

---

## Q13. `HashSet`、`LinkedHashSet`、`TreeSet` 底层是如何实现去重的？
`⭐⭐ 高频`

**一句话结论**：三者底层分别直接复用 **`HashMap`、`LinkedHashMap`、`TreeMap`**，元素作为 `Map` 的 Key 存放，Value 统一填充一个静态虚对象 `private static final Object PRESENT = new Object()`。

**核心原理与要点**：
- **`HashSet` 去重链路**：先算 `hashCode()` 定位桶位，若桶位已有元素则调用 `equals()` 逐一比对，两者均一致则判定重复不插入。
- **`TreeSet` 去重链路**：不看 `hashCode()` 和 `equals()`，**完全依据 `compareTo()` / `compare()` 返回值是否为 `0`** 判定是否重复！

**面试官连环追问**：
- **问：自定义对象放入 `HashSet` 去重，最容易漏掉什么？**
  - **答**：只重写了 `equals()` 没重写 `hashCode()`（或用 Lombok `@Data` 却在入集后修改了字段值），导致逻辑相同对象去重失败。

---

## Q14. `CopyOnWriteArrayList` 的底层原理、优缺点与适用场景？
`⭐⭐⭐ 必考`

**一句话结论**：采用**写时复制（Copy-On-Write）**思想——读操作完全无锁直接读原数组；写操作加锁拷贝一份新数组修改后再将 `volatile` 引用指向新数组，实现**读写分离**。

**核心原理与要点**：
- **实现细节**：底层为 `private transient volatile Object[] array`。`add`/`set`/`remove` 时加 `synchronized`（JDK 11+，JDK 8 为 `ReentrantLock`），`Arrays.copyOf` 复制出 `length + 1` 的新数组写入，最后原子切换引用。
- **两大缺陷**：
  1. **内存占用翻倍**：每次写入都拷贝整个数组，大集合高频写入极易触发频繁 Young GC 甚至 Full GC。
  2. **数据弱一致性**：读线程可能读到旧数组快照，无法保证强实时一致性。
- **适用场景**：**读多写极少、集合规模较小**的配置白名单、事件监听器列表、路由表缓存。

**面试官连环追问**：
- **问：为什么黑名单有 10 万条数据且每分钟更新几十次，不适合用 `CopyOnWriteArrayList`？**
  - **答**：10 万条数据每次单条写入都要拷贝整块大数组，产生大量巨型对象冲击 GC，且 `contains()` 查询是 $O(n)$；这种场景应改用 `ConcurrentHashMap.newKeySet()`（$O(1)$ 查询 + 桶级细粒度写锁）。

---

## Q15. 阻塞队列 `BlockingQueue` 家族有哪些常见实现？各适用于什么场景？
`⭐⭐⭐ 必考`

**一句话结论**：`BlockingQueue` 是线程池与生产者-消费者模型的核心底座——队列满时阻塞生产者、空时阻塞消费者，核心区别在于**有界/无界、锁数量以及排序/延迟语义**。

**核心原理与要点**：

| 队列实现 | 有界性 | 底层结构与锁机制 | 典型应用场景 |
| :--- | :--- | :--- | :--- |
| **`ArrayBlockingQueue`** | 强制有界 | 定长数组 + **单把 `ReentrantLock`**（读写互斥） | 生产线程池首选，防内存溢出 |
| **`LinkedBlockingQueue`** | 默认 `Integer.MAX_VALUE`（易 OOM，建议指定容量） | 单向链表 + **两把锁**（`putLock`/`takeLock` 读写分离，吞吐更高） | `Executors.newFixedThreadPool` 默认队列 |
| **`SynchronousQueue`** | 容量为 0（不存元素） | 每次 `put` 必须等待 `take` 配对（手递手） | `CachedThreadPool`，极致低延迟直接交接 |
| **`PriorityBlockingQueue`** | 无界 | 最小二叉堆 + 单锁 | 按优先级调度的任务队列 |
| **`DelayQueue`** | 无界 | 基于 `PriorityQueue` + `ReentrantLock` | 本地缓存过期清理、轻量级定时延迟任务 |

**面试官连环追问**：
- **问：`ArrayBlockingQueue` 的 `put`、`offer`、`add` 三组方法有什么区别？**
  - **答**：队列满时——`add()` 直接抛 `IllegalStateException`；`offer()` 立刻返回 `false`（支持带超时参数）；`put()` 会**一直阻塞等待**直到有空位。对应出队则是 `remove()`（抛异常）、`poll()`（返回 `null`）、`take()`（阻塞）。
