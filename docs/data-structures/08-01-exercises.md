---
title: "练习"
---

# 练习

## 知识巩固

### 用两种方式表示同一张图

一个无向图有 4 个顶点 `A、B、C、D`，边为
`A-B、A-C、B-C、C-D`。

<!-- numbered-subquestions -->

1. 写出它的邻接表；
2. 填写只含 0 和 1 的邻接矩阵；
3. 如果要判断 `A` 和 `D` 是否直接相连，哪种图的表示方法只需查看一个存储条目？
4. 如果图的顶点很多但边很少，哪种表示通常更节省空间？

### 广度优先与深度优先访问顺序

一个无向图的顶点为 `A、B、C、D、E`，边为
`A-B、A-C、B-D、C-D、D-E`。

从 A 出发，并规定遇到多个未访问邻接顶点时按字母顺序选择：

<!-- numbered-subquestions -->

1. 写出广度优先遍历（BFS）的访问顺序；
2. 写出递归深度优先遍历（DFS）的访问顺序；
3. 为什么两种遍历都需要记录已经访问过的顶点？

### 一次 BFS 能访问整张图吗

一个无向图有顶点 `A、B、C、D、E、F`，边只有
`A-B、B-C、D-E`。

<!-- numbered-subquestions -->

1. 从 A 开始进行一次 BFS，可以访问哪些顶点？
2. 根据第 1 问，这一次 BFS 是否已经访问图中的所有顶点？为什么？
3. 若按字母顺序扫描所有顶点，每遇到一个未访问顶点就重新开始 BFS，
    各次 BFS 的起点是什么？这个图被分成几个互不连通的部分（连通分量）？

## 编程练习

### 判断无向图中是否存在路径

给定一个含有 $n$ 个顶点的无向图，顶点编号为 $0$ 到 $n-1$。数组 `edges` 中的每一项 `[u, v]` 表示顶点 `u` 和 `v` 之间有一条无向边。

再给定起点 `source` 和终点 `destination`。请先根据 `edges` 建立邻接表，再使用 BFS 或 DFS
判断是否存在一条从 `source` 到 `destination` 的路径：存在则返回 `true`，否则返回 `false`。
图中可能有环，也可能不连通。

[LeetCode](https://leetcode.cn/problems/find-if-path-exists-in-graph/){ .rounded-button .exercise-button target="_blank" rel="noopener noreferrer" }
