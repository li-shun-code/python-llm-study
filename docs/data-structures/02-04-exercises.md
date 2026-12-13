---
title: "练习"
---

# 练习

## 知识巩固

### 生活场景中的数据关系

请根据数据之间的关系，为下面三个场景选择“线性结构、树形结构、网状结构”中的一种，并说明理由：

<!-- numbered-subquestions -->

1. 同学们排成一列，每人只关心自己前面和后面的人；
2. 学校按“学校 → 年级 → 班级”分层管理；
3. 城市道路连接多个路口，一个路口可以通向多个其他路口，也可能形成环路。

### 逻辑顺序怎样存进内存

为了保存逻辑顺序 `A → B → C`，现有两种简化的内存安排：

- 方案甲：`A、B、C` 分别放在编号为 `20、21、22` 的内存格中；
- 方案乙：`A、B、C` 分别放在编号为 `20、7、31` 的内存格中，并由 `A` 记录 `B` 的位置、`B` 记录 `C` 的位置。

<!-- numbered-subquestions -->

1. 哪个方案属于连续空间存储？哪个属于分散空间存储？
2. 两个方案分别更接近数组还是链表？
3. 方案乙的内存格编号没有按大小排列，为什么仍能表示 `A → B → C` 的逻辑顺序？

### 作业记录中的数据类型与结构

某学习小组按座位顺序记录 4 名同学是否交了作业，得到：

`[true, false, true, true]`

<!-- numbered-subquestions -->

1. 每个元素适合使用哪种基本数据类型？
2. 这 4 个元素按座位顺序排成一列，使用了什么逻辑结构？
3. 如果以后改为记录每人的作业分数 `[90, 0, 85, 100]`，改变的是数据的“内容类型”还是“组织方式”？说明理由。

## 编程练习

### 统计二进制表示中的 1

给定非负整数 `n`，请统计它的二进制表示中共有多少个 1。

要求使用位运算完成，不把二进制表示转换成字符串，也不使用直接统计 1 的内置函数。

[LeetCode](https://leetcode.cn/problems/number-of-1-bits/){ .rounded-button .exercise-button target="_blank" rel="noopener noreferrer" } [题目解析](https://leetcode.cn/problems/number-of-1-bits/solutions/2361978/191-wei-1-de-ge-shu-wei-yun-suan-qing-xi-40rw/){ .rounded-button .exercise-button target="_blank" rel="noopener noreferrer" }
