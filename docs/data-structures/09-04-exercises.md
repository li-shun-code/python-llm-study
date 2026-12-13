---
title: "练习"
---

# 练习

## 知识巩固

### 二分查找怎样缩小搜索区间

在有序数组 `[2, 5, 8, 12, 16, 23, 38]` 中查找 16。
使用双闭区间 `[i, j]`，中点为
$m=i+(j-i)/2$（向下取整）。

请写出每轮的 `(i, j, m)`、中点元素，以及下一步如何缩小区间，
直到找到目标。

### 重复元素的左右边界

在数组 `[1, 2, 2, 2, 4, 6]` 中查找数字 2。
一名同学用二分查找在索引 2 找到目标后立即返回，并说：
“索引 2 就是数字 2 的左边界。”

<!-- numbered-subquestions -->

1. 这名同学的说法是否正确？数字 2 的左、右边界分别是多少？请说明理由。
2. 查找左边界时，若中点元素等于目标，接下来应继续搜索哪一侧？
3. 查找右边界时又应继续搜索哪一侧？只需说明方向，无须写出完整的查找过程。

### 不同数据该选哪种搜索方法

请在“顺序查找、二分查找、哈希表”中，为下面三个场景选择合适的方法，并说明理由：

<!-- numbered-subquestions -->

1. 在 $10^7$ 个已经有序且不再变动的整数中反复查找，不额外建立其他数据结构；
2. 在频繁插入、删除的数据集中反复判断某个键是否存在，不要求保持有序，也不进行范围查找；
3. 在无序数组中只查找一次某个值。

## 编程练习

### 有序数组的二分查找

给定一个按严格递增顺序排列的整数数组 `nums` 和目标值 `target`。请使用二分查找找到 `target`：若存在，返回它的数组索引；若不存在，返回 -1。

[LeetCode](https://leetcode.cn/problems/binary-search/){ .rounded-button .exercise-button target="_blank" rel="noopener noreferrer" } [题目解析](https://leetcode.cn/problems/binary-search/solutions/1692151/by-jyd-i7xr/){ .rounded-button .exercise-button target="_blank" rel="noopener noreferrer" }

### 有序数组的插入位置

给定一个按严格递增顺序排列的整数数组 `nums` 和目标值 `target`。

若 `target` 已在数组中，返回它的索引；否则，返回把 `target` 插入数组后仍能保持严格递增顺序的位置。答案可能是 0，也可能等于数组长度。请使用二分查找。

[LeetCode](https://leetcode.cn/problems/search-insert-position/){ .rounded-button .exercise-button target="_blank" rel="noopener noreferrer" }
