import type { PythonPreset } from "./pythonRunnerPresets";

export const DS_PYTHON_PRESETS: Record<string, PythonPreset> = {
  "ds-01": {
    title: "动手试跑 01：亲眼实测 O(1) / O(log n) / O(n) / O(n²) 耗时差距",
    code: `import bisect
import time

N = 30000
arr = list(range(N))
s = set(arr)
target = N - 1

t0 = time.perf_counter()
for _ in range(500):
    _ = target in s
t_o1 = (time.perf_counter() - t0) * 1000

t0 = time.perf_counter()
for _ in range(500):
    _ = bisect.bisect_left(arr, target)
t_ologn = (time.perf_counter() - t0) * 1000

t0 = time.perf_counter()
for _ in range(500):
    _ = target in arr
t_on = (time.perf_counter() - t0) * 1000

small = list(range(800))
t0 = time.perf_counter()
pairs = 0
for i in range(len(small)):
    for j in range(i + 1, len(small)):
        if small[i] + small[j] == 500:
            pairs += 1
t_on2 = (time.perf_counter() - t0) * 1000

print(f"数据规模 N = {N:,}（查找 500 次）：")
print(f"  O(1)     set 查找   : {t_o1:.4f} ms")
print(f"  O(log n) 二分查找   : {t_ologn:.4f} ms")
print(f"  O(n)     list 扫描  : {t_on:.2f} ms")
print(f"\\n数据规模仅 800 条（双层循环找两数之和）：")
print(f"  O(n²)    暴力枚举   : {t_on2:.2f} ms（找到 {pairs} 组）")`,
  },

  "ds-02": {
    title: "动手试跑 02：手写单链表 + 反转链表 + 快慢指针判环",
    code: `class ListNode:
    def __init__(self, val, nxt=None):
        self.val = val
        self.next = nxt

def build_list(nums):
    dummy = ListNode(0)
    cur = dummy
    for x in nums:
        cur.next = ListNode(x)
        cur = cur.next
    return dummy.next

def to_pylist(head, limit=20):
    res, cur = [], head
    while cur and len(res) < limit:
        res.append(cur.val)
        cur = cur.next
    return res

def reverse_list(head):
    prev, cur = None, head
    while cur:
        nxt = cur.next
        cur.next = prev
        prev = cur
        cur = nxt
    return prev

def has_cycle(head):
    slow = fast = head
    while fast and fast.next:
        slow = slow.next
        fast = fast.next.next
        if slow is fast:
            return True
    return False

head = build_list([10, 20, 30, 40, 50])
print("原链表：", to_pylist(head))
rev = reverse_list(head)
print("反转后：", to_pylist(rev))
print("当前有环吗？", has_cycle(rev))

tail = rev
while tail.next:
    tail = tail.next
tail.next = rev.next
print("人为成环后检测：", has_cycle(rev))`,
  },

  "ds-03": {
    title: "动手试跑 03：括号校验 + 单调栈（每日温度）+ 滑动窗口最大值",
    code: `from collections import deque

def is_valid_brackets(s: str) -> bool:
    stack = []
    pairs = {")": "(", "]": "[", "}": "{"}
    for ch in s:
        if ch in "([{":
            stack.append(ch)
        elif ch in ")]}":
            if not stack or stack.pop() != pairs[ch]:
                return False
    return not stack

def daily_temperatures(temps):
    ans = [0] * len(temps)
    stack = []
    for i, t in enumerate(temps):
        while stack and temps[stack[-1]] < t:
            prev_i = stack.pop()
            ans[prev_i] = i - prev_i
        stack.append(i)
    return ans

def max_sliding_window(nums, k):
    dq = deque()
    res = []
    for i, x in enumerate(nums):
        while dq and nums[dq[-1]] <= x:
            dq.pop()
        dq.append(i)
        if dq[0] <= i - k:
            dq.popleft()
        if i >= k - 1:
            res.append(nums[dq[0]])
    return res

print("1. 括号校验：")
for sample in ['{"a": [1, (2+3)]}', '{"a": [1, 2}']:
    print(f"   {sample} -> {'合法' if is_valid_brackets(sample) else '非法'}")

temps = [73, 74, 75, 71, 69, 72, 76, 73]
print("\\n2. 单调栈·每日温度：", temps)
print("   等待天数：", daily_temperatures(temps))

nums = [1, 3, -1, -3, 5, 3, 6, 7]
print("\\n3. 双端队列·窗口大小 k=3 最大值：", max_sliding_window(nums, 3))`,
  },

  "ds-04": {
    title: "动手试跑 04：手写 O(1) LRU 缓存 + 简易布隆过滤器",
    code: `from collections import OrderedDict

class LRUCache:
    def __init__(self, capacity: int):
        self.cap = capacity
        self.cache = OrderedDict()

    def get(self, key: str):
        if key not in self.cache:
            return None
        self.cache.move_to_end(key)
        return self.cache[key]

    def put(self, key: str, value):
        if key in self.cache:
            self.cache.move_to_end(key)
        self.cache[key] = value
        if len(self.cache) > self.cap:
            evicted_k, _ = self.cache.popitem(last=False)
            print(f"   缓存满员，淘汰最久未用 Key：{evicted_k}")

lru = LRUCache(capacity=2)
lru.put("faq:退货", "7天无理由")
lru.put("faq:运费", "质量问题商家承担")
print("1. 访问 faq:退货 ->", lru.get("faq:退货"))
lru.put("faq:发票", "支持电子专票")
print("   当前缓存 Keys（旧->新）：", list(lru.cache.keys()))

class SimpleBloomFilter:
    def __init__(self, size: int = 128, seeds=(31, 131, 1313)):
        self.size = size
        self.bits = [0] * size
        self.seeds = seeds

    def _hashes(self, item: str):
        for seed in self.seeds:
            h = 0
            for ch in item:
                h = (h * seed + ord(ch)) % self.size
            yield h

    def add(self, item: str):
        for pos in self._hashes(item):
            self.bits[pos] = 1

    def might_contain(self, item: str) -> bool:
        return all(self.bits[pos] == 1 for pos in self._hashes(item))

bf = SimpleBloomFilter()
for item_id in ["DOC-1001", "DOC-1002", "DOC-1003"]:
    bf.add(item_id)

print("\\n2. 布隆过滤器查重实测：")
for test in ["DOC-1001", "DOC-9999"]:
    print(f"   {test} -> {'可能存在（放行查库）' if bf.might_contain(test) else '绝对不存在（直接拦截）'}")`,
  },

  "ds-05": {
    title: "动手试跑 05：KMP 字符串匹配 + Trie 前缀树搜索自动补全",
    code: `def build_lps(pattern: str):
    lps = [0] * len(pattern)
    j = 0
    for i in range(1, len(pattern)):
        while j > 0 and pattern[i] != pattern[j]:
            j = lps[j - 1]
        if pattern[i] == pattern[j]:
            j += 1
            lps[i] = j
    return lps

def kmp_search(text: str, pattern: str) -> int:
    lps = build_lps(pattern)
    j = 0
    for i, ch in enumerate(text):
        while j > 0 and ch != pattern[j]:
            j = lps[j - 1]
        if ch == pattern[j]:
            j += 1
            if j == len(pattern):
                return i - j + 1
    return -1

text = "ABABDABACDABABCABAB"
pat = "ABABCABAB"
print("1. KMP 算法实测：")
print(f"   模式串 {pat} 的前缀表 LPS = {build_lps(pat)}")
print(f"   在主串中首次命中的下标 = {kmp_search(text, pat)}")

class TrieNode:
    def __init__(self):
        self.children = {}
        self.is_end = False

class Trie:
    def __init__(self):
        self.root = TrieNode()

    def insert(self, word: str):
        node = self.root
        for ch in word:
            node = node.children.setdefault(ch, TrieNode())
        node.is_end = True

    def autocomplete(self, prefix: str):
        node = self.root
        for ch in prefix:
            if ch not in node.children:
                return []
            node = node.children[ch]
        results = []
        def dfs(curr, path):
            if curr.is_end:
                results.append(path)
            for ch, nxt in curr.children.items():
                dfs(nxt, path + ch)
        dfs(node, prefix)
        return results

trie = Trie()
for kw in ["python", "pytorch", "pydantic", "pyodide", "pandas", "prompt"]:
    trie.insert(kw)

print("\\n2. Trie 前缀树搜索联想：")
print("   输入 'py' ->", trie.autocomplete("py"))
print("   输入 'p'  ->", trie.autocomplete("p"))`,
  },

  "ds-06": {
    title: "动手试跑 06：二叉树 4 种遍历 + 二叉搜索树（BST）验证",
    code: `from collections import deque

class TreeNode:
    def __init__(self, val, left=None, right=None):
        self.val = val
        self.left = left
        self.right = right

root = TreeNode(
    8,
    TreeNode(4, TreeNode(2), TreeNode(6)),
    TreeNode(12, TreeNode(10), TreeNode(14)),
)

def preorder(node):
    return [] if not node else [node.val] + preorder(node.left) + preorder(node.right)

def inorder(node):
    return [] if not node else inorder(node.left) + [node.val] + inorder(node.right)

def postorder(node):
    return [] if not node else postorder(node.left) + postorder(node.right) + [node.val]

def level_order(node):
    if not node:
        return []
    q, res = deque([node]), []
    while q:
        level = []
        for _ in range(len(q)):
            cur = q.popleft()
            level.append(cur.val)
            if cur.left:
                q.append(cur.left)
            if cur.right:
                q.append(cur.right)
        res.append(level)
    return res

def is_valid_bst(node, low=float("-inf"), high=float("inf")):
    if not node:
        return True
    if not (low < node.val < high):
        return False
    return is_valid_bst(node.left, low, node.val) and is_valid_bst(node.right, node.val, high)

print("前序遍历（根-左-右）：", preorder(root))
print("中序遍历（左-根-右，BST 必为升序）：", inorder(root))
print("后序遍历（左-右-根）：", postorder(root))
print("层序遍历（按层 BFS）：", level_order(root))
print("校验是否为合法 BST：", is_valid_bst(root))`,
  },

  "ds-07": {
    title: "动手试跑 07：BST 退化灾难 vs AVL 平衡树高度对比 + B+ 树扇出估算",
    code: `import math

class BSTNode:
    def __init__(self, val):
        self.val = val
        self.left = self.right = None

def bst_insert_iter(root, val):
    if not root:
        return BSTNode(val)
    cur = root
    while cur:
        if val < cur.val:
            if not cur.left:
                cur.left = BSTNode(val)
                return root
            cur = cur.left
        else:
            if not cur.right:
                cur.right = BSTNode(val)
                return root
            cur = cur.right
    return root

def tree_height_iter(root):
    if not root:
        return 0
    stack, max_h = [(root, 1)], 0
    while stack:
        node, h = stack.pop()
        max_h = max(max_h, h)
        if node.left:
            stack.append((node.left, h + 1))
        if node.right:
            stack.append((node.right, h + 1))
    return max_h

bad_bst = None
for i in range(1, 501):
    bad_bst = bst_insert_iter(bad_bst, i)

avl_max_height = math.ceil(1.44 * math.log2(500 + 2))
print("1. 插入 500 个有序自增 ID 后的树高对比：")
print(f"   普通 BST 实际高度 = {tree_height_iter(bad_bst)} 层（退化成链表）")
print(f"   AVL 平衡树最高仅约 = {avl_max_height} 层（靠旋转自动拉平）")

page_bytes = 16 * 1024
ptr_entry_bytes = 14
fanout = page_bytes // ptr_entry_bytes
rows_per_leaf = page_bytes // 1024
capacity_3_levels = fanout * fanout * rows_per_leaf
print("\\n2. MySQL InnoDB 3 层 B+ 树容量估算（单页 16KB，单行 1KB）：")
print(f"   非叶子节点扇出 ≈ {fanout:,}")
print(f"   3 层理论可容纳记录数 ≈ {capacity_3_levels:,} 行（只需 3 次磁盘 I/O）")`,
  },

  "ds-08": {
    title: "动手试跑 08：堆 Top-K + 数据流实时中位数（对顶堆）+ 优先级任务调度",
    code: `import heapq

logs = [("大模型", 980), ("Python", 1520), ("RAG", 1340), ("Redis", 860), ("MySQL", 1190), ("Agent", 1410)]
top3 = heapq.nlargest(3, logs, key=lambda x: x[1])
print("1. 热搜 Top-3（无需全排序）：", top3)

class MedianFinder:
    def __init__(self):
        self.small = []
        self.large = []

    def add_num(self, num: int):
        heapq.heappush(self.small, -num)
        heapq.heappush(self.large, -heapq.heappop(self.small))
        if len(self.large) > len(self.small):
            heapq.heappush(self.small, -heapq.heappop(self.large))

    def find_median(self) -> float:
        if len(self.small) > len(self.large):
            return float(-self.small[0])
        return (-self.small[0] + self.large[0]) / 2.0

mf = MedianFinder()
print("\\n2. 监控接口 RT 延迟（ms），实时计算中位数（P50）：")
for rt in [120, 45, 300, 80, 95]:
    mf.add_num(rt)
    print(f"   新到达 {rt:>3}ms -> 当前实时中位数 = {mf.find_median():.1f}ms")

tasks = []
for prio, name in [(3, "生成日报"), (1, "P0 线上告警止血"), (2, "VIP 客户退款审批"), (1, "数据库主从切换")]:
    heapq.heappush(tasks, (prio, name))

print("\\n3. 优先级调度执行顺序：")
while tasks:
    p, name = heapq.heappop(tasks)
    print(f"   [P{p}] {name}")`,
  },

  "ds-09": {
    title: "动手试跑 09：图算法全家桶（拓扑排序 + Dijkstra 最短路径 + 并查集）",
    code: `import heapq
from collections import deque

deps = {
    "配置中心": ["认证服务", "订单服务"],
    "认证服务": ["API 网关"],
    "订单服务": ["API 网关", "风控服务"],
    "风控服务": [],
    "API 网关": [],
}
indeg = {u: 0 for u in deps}
for u, nxts in deps.items():
    for v in nxts:
        indeg[v] += 1

q = deque([u for u, d in indeg.items() if d == 0])
order = []
while q:
    u = q.popleft()
    order.append(u)
    for v in deps[u]:
        indeg[v] -= 1
        if indeg[v] == 0:
            q.append(v)
print("1. 拓扑排序（微服务启动顺序）：", " -> ".join(order))

net = {
    "深圳": [("广州", 5), ("香港", 3)],
    "香港": [("新加坡", 28), ("上海", 22)],
    "广州": [("上海", 18)],
    "上海": [("北京", 15)],
    "新加坡": [],
    "北京": [],
}

def dijkstra(graph, start):
    dist = {node: float("inf") for node in graph}
    dist[start] = 0
    pq = [(0, start)]
    while pq:
        d, u = heapq.heappop(pq)
        if d > dist[u]:
            continue
        for v, w in graph[u]:
            if d + w < dist[v]:
                dist[v] = d + w
                heapq.heappush(pq, (dist[v], v))
    return dist

print("\\n2. Dijkstra 最短网络延迟（起点：深圳）：")
for city, ms in dijkstra(net, "深圳").items():
    print(f"   深圳 -> {city}: {ms} ms")

class UnionFind:
    def __init__(self, items):
        self.parent = {x: x for x in items}

    def find(self, x):
        if self.parent[x] != x:
            self.parent[x] = self.find(self.parent[x])
        return self.parent[x]

    def union(self, a, b):
        self.parent[self.find(a)] = self.find(b)

uf = UnionFind(["U1", "U2", "U3", "U4"])
uf.union("U1", "U2")
uf.union("U2", "U3")
print("\\n3. 并查集连通性检测：")
print("   U1 和 U3 是否同一分组？", uf.find("U1") == uf.find("U3"))
print("   U1 和 U4 是否同一分组？", uf.find("U1") == uf.find("U4"))`,
  },

  "ds-10": {
    title: "动手试跑 10：左右边界二分查找 + 归并排序 vs 快速排序",
    code: `def lower_bound(nums, target):
    left, right = 0, len(nums)
    while left < right:
        mid = left + (right - left) // 2
        if nums[mid] < target:
            left = mid + 1
        else:
            right = mid
    return left

sorted_nums = [1, 2, 4, 4, 4, 7, 9]
pos = lower_bound(sorted_nums, 4)
print(f"1. 在 {sorted_nums} 中找第一个 4：下标 = {pos}")

def merge_sort(arr):
    if len(arr) <= 1:
        return arr
    mid = len(arr) // 2
    left = merge_sort(arr[:mid])
    right = merge_sort(arr[mid:])
    res, i, j = [], 0, 0
    while i < len(left) and j < len(right):
        if left[i] <= right[j]:
            res.append(left[i]); i += 1
        else:
            res.append(right[j]); j += 1
    return res + left[i:] + right[j:]

def quick_sort(arr):
    if len(arr) <= 1:
        return arr
    pivot = arr[len(arr) // 2]
    lt = [x for x in arr if x < pivot]
    eq = [x for x in arr if x == pivot]
    gt = [x for x in arr if x > pivot]
    return quick_sort(lt) + eq + quick_sort(gt)

raw = [38, 27, 43, 3, 9, 82, 10]
print("\\n2. 原始数组：", raw)
print("   归并排序：", merge_sort(raw))
print("   快速排序：", quick_sort(raw))`,
  },

  "ds-11": {
    title: "动手试跑 11：滑动窗口限流器 + 简易跳表思路模拟",
    code: `from collections import deque

class SlidingWindowRateLimiter:
    def __init__(self, limit: int, window_sec: float):
        self.limit = limit
        self.window_sec = window_sec
        self.hits = {}

    def allow(self, user_id: str, now_sec: float) -> bool:
        q = self.hits.setdefault(user_id, deque())
        while q and now_sec - q[0] >= self.window_sec:
            q.popleft()
        if len(q) >= self.limit:
            return False
        q.append(now_sec)
        return True

limiter = SlidingWindowRateLimiter(limit=3, window_sec=10.0)
print("1. 滑动窗口限流器实测（每 10 秒最多 3 次）：")
for ts in [1.0, 2.5, 4.0, 5.0, 11.2]:
    ok = limiter.allow("user_01", ts)
    print(f"   t={ts:>4.1f}s -> {'放行' if ok else '触发 429 限流拦截'}")

data = list(range(0, 100, 2))
express_lane = data[::5]
target = 74

steps_linear = sum(1 for x in data if x <= target)
express_idx = 0
steps_skip = 0
while express_idx + 1 < len(express_lane) and express_lane[express_idx + 1] <= target:
    express_idx += 1
    steps_skip += 1
start_pos = express_idx * 5
while start_pos < len(data) and data[start_pos] < target:
    start_pos += 1
    steps_skip += 1

print("\\n2. 普通有序链表 vs 跳表快车道查找 74：")
print(f"   普通链表一步步走：{steps_linear} 步")
print(f"   加上一层快车道  ：{steps_skip} 步")`,
  },

  "ds-12": {
    title: "动手试跑 12：滑动窗口最长无重复子串 + 对撞双指针 + 长度最小子数组",
    code: `# 1. 滑动窗口（LeetCode 3）：无重复字符的最长子串 —— O(n)
def length_of_longest_substring(s: str) -> int:
    window = set()
    left = best = 0
    for right, ch in enumerate(s):
        while ch in window:
            window.remove(s[left])
            left += 1
        window.add(ch)
        best = max(best, right - left + 1)
    return best

# 2. 对撞双指针（LeetCode 167）：有序数组两数之和 —— O(n)
def two_sum_sorted(nums, target):
    left, right = 0, len(nums) - 1
    while left < right:
        s = nums[left] + nums[right]
        if s == target:
            return (left, right)
        if s < target:
            left += 1
        else:
            right -= 1
    return None

# 3. 滑动窗口求最短（LeetCode 209）：和 >= target 的最短连续子数组 —— O(n)
def min_subarray_len(target: int, nums) -> int:
    left = cur_sum = 0
    best = float("inf")
    for right, x in enumerate(nums):
        cur_sum += x
        while cur_sum >= target:
            best = min(best, right - left + 1)
            cur_sum -= nums[left]
            left += 1
    return 0 if best == float("inf") else best

print("1. 'abcabcbb' 无重复最长子串长度 =", length_of_longest_substring("abcabcbb"))
print("2. [2, 7, 11, 15] 中和为 18 的下标 =", two_sum_sorted([2, 7, 11, 15], 18))
print("3. [2, 3, 1, 2, 4, 3] 和 >= 7 的最短子数组长度 =", min_subarray_len(7, [2, 3, 1, 2, 4, 3]))`,
  },

  "ds-13": {
    title: "动手试跑 13：回溯三部曲（全排列 + 带剪枝的组合总和）",
    code: `# 1. 全排列（LeetCode 46）：每层从头选，跳过已在路径里的数字
def permute(nums):
    res, path = [], []
    def backtrack():
        if len(path) == len(nums):
            res.append(path[:])  # 必须浅拷贝！
            return
        for x in nums:
            if x in path:
                continue
            path.append(x)
            backtrack()
            path.pop()
    backtrack()
    return res

# 2. 组合总和（LeetCode 39）：排序 + 剪枝，元素可重复选
def combination_sum(candidates, target):
    candidates.sort()
    res, path = [], []
    def backtrack(start, remain):
        if remain == 0:
            res.append(path[:])
            return
        for i in range(start, len(candidates)):
            val = candidates[i]
            if val > remain:
                break  # 已排序，后面更大直接剪枝！
            path.append(val)
            backtrack(i, remain - val)
            path.pop()
    backtrack(0, target)
    return res

print("1. [1, 2, 3] 全排列共", len(permute([1, 2, 3])), "种：", permute([1, 2, 3]))
print("2. [2, 3, 6, 7] 凑出目标 7 的所有组合：", combination_sum([2, 3, 6, 7], 7))`,
  },

  "ds-14": {
    title: "动手试跑 14：0-1 背包（二维 & 一维压缩）+ 零钱兑换 + 贪心区间调度",
    code: `# 1. 0-1 背包一维滚动数组压缩（时间 O(n*W)，空间 O(W)）
def knapsack_01(weights, values, cap):
    dp = [0] * (cap + 1)
    for w, v in zip(weights, values):
        # 注意：0-1 背包内层必须倒序，防止同一件物品被放两次！
        for j in range(cap, w - 1, -1):
            dp[j] = max(dp[j], dp[j - w] + v)
    return dp[cap]

# 2. 完全背包经典题：零钱兑换（LeetCode 322）—— 最少需要几枚硬币？
def coin_change(coins, amount):
    dp = [amount + 1] * (amount + 1)
    dp[0] = 0
    for c in coins:
        for j in range(c, amount + 1):
            dp[j] = min(dp[j], dp[j - c] + 1)
    return -1 if dp[amount] > amount else dp[amount]

# 3. 贪心算法经典题：会议室最多能安排几场不重叠的会议？
def max_non_overlapping(intervals):
    intervals.sort(key=lambda x: x[1])  # 贪心核心：按结束时间最早排序！
    chosen, end = [], float("-inf")
    for s, e in intervals:
        if s >= end:
            chosen.append((s, e))
            end = e
    return chosen

print("1. 0-1 背包（吉他/音响/笔记本，容量 4）最大价值 = ¥", knapsack_01([1, 4, 3], [15, 30, 20], 4))
print("2. 硬币 [1, 2, 5] 凑出 11 元最少硬币数 =", coin_change([1, 2, 5], 11))
meetings = [(9, 11), (10, 12), (11, 13), (12, 14), (13, 15)]
print("3. 贪心安排最多不冲突会议：", max_non_overlapping(meetings))`,
  },
};
