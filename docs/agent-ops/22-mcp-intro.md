---
title: 22. 用“USB 接口”看懂 MCP 协议：即插即用接工具
order: 22
---

# 22. 用“USB 接口”看懂 MCP 协议：即插即用接工具

> **本章学习目标**
> 1. 用“手机 Type-C / 电脑 USB 接口”的生活类比，3 分钟搞懂最近超火的 **MCP（Model Context Protocol）** 是什么。
> 2. 看懂 MCP 里 **客户端（Client）** 和 **工具服务端（Server）** 是怎么配合的。
> 3. 看懂一段 20 行的极简 Python MCP 工具服务代码。

## 1. 为什么大家都在聊 MCP？

以前没有统一标准时，如果你想让 AI 查高德地图、查本地文件、查公司订单，每换一个 AI 软件（比如从你自己的客服换到 Cursor 或其他 AI 助手），都要重新写一遍对接代码，非常折腾。

**MCP（模型上下文协议）就像是 AI 世界的“统一 USB-C 接口”！**
- 只要工具提供方按 MCP 标准写好一次 **工具插件（MCP Server）**；
- 任何支持 MCP 的 AI 应用（**MCP Client**）插上去就能立刻识别“这个插件有哪些功能、怎么调用”，真正做到 **写一次，到处即插即用**！

```mermaid
flowchart LR
    App["你的 AI 应用 / 智能客服\n(MCP 客户端)"]
    S1["订单查询插件\n(MCP Server)"]
    S2["知识库插件\n(MCP Server)"]
    S3["发邮件/日历插件\n(MCP Server)"]

    App <-->|"统一 MCP 接口"| S1
    App <-->|"统一 MCP 接口"| S2
    App <-->|"统一 MCP 接口"| S3
```

## 2. MCP 插件能给 AI 提供哪 3 种东西？

1. **Tools（工具）**：能让 AI 动手干活的函数，比如“查订单”“算汇率”（最常用）。
2. **Resources（只读资料）**：给 AI 看的文档、政策条款或数据表。
3. **Prompts（现成提示词模板）**：提前写好的好用的提问模板。

## 3. 20 行 Python 就能写出一个标准 MCP 工具插件

安装官方包 `pip install mcp` 后，写一个 MCP 工具服务几乎跟写普通 Python 函数一样简单：

```python
from mcp.server.fastmcp import FastMCP

# 1. 创建一个名为“商城订单助手”的 MCP 插件服务
mcp = FastMCP("mall-order-helper")

MOCK_ORDERS = {
    "ORD-2026001": {"product": "降噪耳机 Pro", "status": "已发货", "carrier": "顺丰 SF10293847"},
}

# 2. 在普通函数头顶贴上 @mcp.tool() 标签，它就变成了标准 MCP 工具！
@mcp.tool()
def query_order(order_id: str) -> dict:
    """根据商城订单号（如 ORD-2026001）查询发货状态和快递单号。"""
    order = MOCK_ORDERS.get(order_id.upper())
    return order if order else {"error": f"没找到订单 {order_id}"}

if __name__ == "__main__":
    mcp.run(transport="stdio")
```

你会发现：**根本不用自己手写一大坨 JSON Schema 说明书！** `FastMCP` 会自动读取你的参数类型（`order_id: str`）和函数下面的三引号注释，自动帮 AI 生成规范的说明书！

## 4. 新手踩坑提醒

- 用本机 `stdio` 模式运行 MCP 插件时，**千万不要在工具函数里随便写 `print("调试信息")`**！因为 `stdio` 模式就是靠标准输出通道传数据的，乱 `print` 会把数据格式搞乱。

## 5. 课后思考

如果你平时每天都要整理 Excel 账单、查某个固定网站的价格、再发消息提醒自己，想想看：把这 3 件事拆成 MCP 工具后，你的 AI 助手能帮你省下多少重复劳动？

::: details 💡 点击查看参考答案与思路
- MCP 的最大价值是“一次开发，到处复用”：把公司的订单库封装成 1 个标准 MCP Server 后，无论换成 Claude、Cursor、自研 Python Agent 还是其他支持 MCP 的客户端，插上就能直接调用，无需重复写胶水代码。
:::
