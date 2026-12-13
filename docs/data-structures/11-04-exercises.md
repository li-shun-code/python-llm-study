---
title: "练习"
---

# 练习

## 知识巩固

### 哪些任务适合分治

一位同学想用“先分成两半，分别解决，再合并结果”的方法完成以下任务。
请分别判断它们是“适合分治”“可以分治，但不会减少总工作量”还是“两半不能独立解决”，并说明理由。

<!-- numbered-subquestions -->

1. 将一个无序数组排序；
2. 求一个数组中的最大值；
3. 按顺序执行一串 `push(x)`、`pop()` 栈操作，并输出每次 `pop()` 得到的元素。

### 快速幂是怎样减少计算的

下面的递归函数用分治计算 $x^n$：

```python
def fast_pow(x: int, n: int) -> int:
    """快速幂"""
    if n == 0:
        return 1
    half = fast_pow(x, n // 2)
    if n % 2 == 0:
        return half * half
    return half * half * x
```

令 `x = 3`、`n = 5`，用这个函数计算：

<!-- numbered-subquestions -->

1. 递归调用时，参数 `n` 依次变成哪些值？
2. 从最深层开始返回时，各层依次返回什么值？
3. 为什么要先把递归结果保存为 `half`，而不是在乘法两边各调用一次相同的子问题？

### 从遍历序列拆分左右子树

一棵没有重复节点的二叉树，其前序遍历和中序遍历分别为：

- 前序遍历：`[A, B, D, E, C]`
- 中序遍历：`[D, B, E, A, C]`

只完成根节点这一层的拆分，不必继续递归，也不必画出整棵树：

<!-- numbered-subquestions -->

1. 根节点是什么？
2. 左、右子树在中序遍历中分别对应哪一段？
3. 左、右子树在前序遍历中分别对应哪一段？根节点有哪些直接孩子？

## 编程练习

### 快速幂

给定实数 `x` 和整数 `n`，请计算 $x^n$，且不能调用语言内置的幂函数。
要求使用递归分治：每次把指数缩小一半，并复用已经算出的子问题结果。
本题规定 $x^0=1$，包括 `x = 0` 时；当 `n < 0` 时保证 `x != 0`，答案可转化为 $(1/x)^{-n}$。

[LeetCode](https://leetcode.cn/problems/powx-n/){ .rounded-button .exercise-button target="_blank" rel="noopener noreferrer" } [题目解析](https://leetcode.cn/problems/powx-n/solutions/241471/50-powx-n-kuai-su-mi-qing-xi-tu-jie-by-jyd/){ .rounded-button .exercise-button target="_blank" rel="noopener noreferrer" }

> **说明：** 链接中的题解使用迭代位运算，与本练习指定的递归分治方法不同；请根据本题的解题提示完成递归版本
