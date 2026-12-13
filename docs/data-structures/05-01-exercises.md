---
title: "练习"
---

# 练习

## 知识巩固

### 发生哈希冲突后怎样查找

一个哈希表有 5 个桶，哈希函数为 $h(x)=x \bmod 5$，冲突时把元素依次放进该桶的列表中。
依次插入 `[1, 6, 11, 7]`：

<!-- numbered-subquestions -->

1. 写出 0～4 号桶中的内容；
2. 查找 6 时会先进入哪个桶，并依次检查哪些元素？
3. 根据第 1 问写出的桶内容，后插入的元素是否覆盖了先插入的元素？结合这种冲突处理方式说明理由。

### 哈希表扩容后元素去哪儿

一个使用链式地址的哈希表原有 5 个桶，哈希函数为 $h(x)=x\bmod5$。
键 `[1, 6, 11]` 都在 1 号桶中。

现在把哈希表扩容为 7 个桶，哈希函数相应变为 $h(x)=x\bmod7$：

<!-- numbered-subquestions -->

1. 分别计算 1、6、11 的新桶号。
2. 扩容后哪些桶中有元素？
3. 扩容时能否把原来 1 号桶中的列表原样复制到新的 1 号桶？结合第 1、2 问的结果说明理由。

### 删除 6 后还能找到 11 吗

一个哈希表有 5 个位置，索引为 `0～4`，哈希函数为 $h(x)=x\bmod5$。
发生冲突时，从哈希函数算出的索引开始，向右寻找第一个空位。

依次插入 `[1, 6, 11]`：

<!-- numbered-subquestions -->

1. 三个数最终分别放在哪个索引？
2. 查找 11 时，会依次检查哪些索引？
3. 如果删除 6 时直接把它的位置改成“从未使用的空位”，而查找遇到空位就停止，
    再查找 11 时会发生什么？这个查找结果是否正确？如果有问题，应怎样避免？

## 编程练习

### 比较两个字符串的字符组成

给定两个只含小写英文字母的字符串 `s` 和 `t`。
可以任意调整 `s` 中字符的位置，但不能添加、删除或替换字符。

请判断调整后能否得到 `t`；可以则返回 `true`，否则返回 `false`。
请使用哈希表记录各字母的出现次数，不对字符串中的字符排序。

[LeetCode](https://leetcode.cn/problems/valid-anagram/){ .rounded-button .exercise-button target="_blank" rel="noopener noreferrer" } [题目解析](https://leetcode.cn/problems/valid-anagram/solutions/2362065/242-you-xiao-de-zi-mu-yi-wei-ci-ha-xi-bi-cch7/){ .rounded-button .exercise-button target="_blank" rel="noopener noreferrer" }
