---
title: 03. 强制 JSON 与格式自愈
---

# 03. 强制 JSON 与格式自愈（JsonGuardAgent）

## 真实翻车现场

一旦你想让大模型对接数据库或自动创建工单，就必须让它输出程序可读的 JSON。但大模型天生礼貌，经常在 JSON 前面加一句「好的，解析如下：」，或者包一层 ````json` 代码块——下游代码一调 `json.loads()` 直接抛出 `JSONDecodeError` 导致服务 500 报错。

**建议动手顺序**：
1. 先点「🚨 关闭 JsonGuard」观察经典的 `JSONDecodeError` 崩溃现场。
2. 切回「🛡️ 开启 JsonGuard」，试着把「最大自愈重试次数」调成 `0` 再调回 `2`，对比有无自愈重试的差异，最后在「🧪 本地改 Bug 挑战」亲手写好清洗与校验器。

<ToyAgentLab scene-id="03-json-guard" />

## 核心代码拆解

- **`response_format={"type": "json_object"}`**：从模型采样层强制只吐合法 JSON 字符，并配合 `temperature=0` 消除随机性。
- **正则剥离脏外壳**：即便开了 JSON 模式，部分模型仍可能夹带 Markdown 围栏，提取最外层 `{...}` 是最稳的防御动作。
- **Pydantic 校验 + 报错回喂重试**：用强类型 Schema 检查字段名、类型和枚举值；一旦校验失败，把 `ValidationError` 原文塞回 `messages` 让模型自己修正。

## 生产级避坑清单

1. **重试必须设上限（通常 `max_retries=2`）**：避免模型在复杂 Schema 上反复报错陷入死循环。
2. **明确写出 JSON 字段示例**：在 System Prompt 中给出完整字段名和允许的枚举值（如 `refund|query|complaint`），自愈一次通过率能提升到 99% 以上。
3. **失败降级路径**：多次重试仍失败时，记录原始输出到日志并降级为人工工单，切忌直接把异常栈抛给前端用户。
