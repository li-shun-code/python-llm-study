---
title: 08. ReAct 思考-行动循环（ReActAgent）
---

# 08. ReAct 思考-行动循环（ReActAgent）

智能体最核心的心跳：不会一步到位，而是「Thought 思考 → Action 调工具 → Observation 看结果」自主循环直到解决，并用 `max_steps` 防止死循环。

<ToyAgentLab scene-id="08-react-loop" />
