---
title: 24. 上线前体检：自动测试与一键打包（Docker）
order: 24
---

# 24. 上线前体检：自动测试与一键打包（Docker）

> **本章学习目标**
> 1. 学会用自动化测试脚本，1 秒钟把你的客服机器人所有核心功能自动测一遍，改代码不再提心吊胆。
> 2. 用“集装箱打包”的大白话看懂什么是 **Docker**，知道怎么把做好的 AI 应用搬到任何一台电脑或云服务器上直接跑。

## 1. 改完代码怕把旧功能改坏？写一份“自动体检脚本”！

假如你修改了智能客服的提示词，想确认：
- 问运费还能正常走知识库吗？
- 查订单还能查出快递单号吗？
- 客户骂人还能自动转人工吗？

如果每次改完都要自己打开浏览器手动敲 4 句话测试，太累了！我们可以写一个几十行的 Python 自动体检脚本（仓库里的 `capstone-smart-cs/test_api.py` 就是现成范本），每次改完代码敲一行 `python test_api.py`，1 秒钟自动替你全测一遍：

```python
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

# 自动测试 1：问退货运费，检查有没有走知识库（rag）
r1 = client.post("/api/chat", json={"session_id": "t1", "message": "非质量问题退货，快递费谁承担？"})
assert r1.json()["trace"]["route"] == "rag"

# 自动测试 2：用户投诉，检查有没有自动建工单转人工
r2 = client.post("/api/chat", json={"session_id": "t1", "message": "发错货我要投诉找人工！"})
assert r2.json()["handoff_to_human"] is True
print("全部检查通过！")
```

## 2. 什么是 Docker？用“带家具的集装箱”秒懂

新手把程序发给朋友或放到云服务器上时，最头疼的一句话是：“在我电脑上明明跑得好好的，怎么到你那儿就报错了？”（往往是因为 Python 版本不同、少装了某个包）。

**Docker 就像一个标准集装箱**：它把你的 Python 环境、所有第三方包、代码和知识库文件全部打成一个密封的包（叫做 **镜像 Image**）。无论搬到 Windows、macOS 还是 Linux 云服务器，只要装了 Docker，一行命令就能 100% 原样跑起来！

仓库的 `capstone-smart-cs/Dockerfile` 已经帮你写好了打包清单（只有十几行，像菜谱一样清晰）：

```dockerfile
FROM python:3.11-slim          # 1. 准备一台装好 Python 3.11 的干净小电脑
WORKDIR /app                   # 2. 在里面建一个叫 /app 的工作文件夹
COPY requirements.txt .        # 3. 把依赖清单拷进去
RUN pip install -r requirements.txt  # 4. 自动装好所有需要的工具包
COPY app/ ./app/               # 5. 把代码、知识库和网页拷进去
COPY data/ ./data/
COPY static/ ./static/
EXPOSE 8000                    # 6. 打开 8000 端口
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
```

如果以后你的电脑装了 Docker Desktop，在 `capstone-smart-cs` 文件夹里只需敲两行命令就能打包并运行：

```bash
docker build -t smart-cs:1.0 .
docker run -d --name smart-cs -p 8000:8000 smart-cs:1.0
```

::: details 💡 点击查看参考答案与思路
- 每次修改提示词或检索逻辑后跑一遍 `python3 test_api.py`，能在 1 秒内发现有没有把旧功能改坏；
- 使用 Dockerfile 打包镜像时，记得把 `.env` 密钥通过运行时 `--env-file .env` 注入，**千万不要把真实 API Key 直接打进镜像或推到 GitHub**！
:::

<StageQuiz stage="4" />

::: tip 第四阶段通关！
你已经把大模型应用开发的全部核心积木（Python、API、Prompt、多模态、Ollama、RAG、Text2SQL、工具调用、LangGraph、多智能体、MCP、隐私与 Trace）全部收入囊中！
现在，进入激动人心的终章：亲手把它们拼装成一个带网页界面、能查单、能翻知识库、能自动转人工的**完整智能客服系统**！

👉 **[进入终章：25. 智能客服实战（上）—— 功能全貌与数据设计 →](/capstone/25-cs-overview-and-data.md)**
:::
