---
title: 03. 函数、读文件、异步并发与第一个网页接口
order: 3
---

# 03. 函数、读文件、异步并发与第一个网页接口

> **本章学习目标**
> 1. 学会用 **函数（`def`）** 把一段代码打包成可重复调用的工具。
> 2. 学会用 `with open` 读取本地文档（做知识库 RAG 必会！）。
> 3. 通过**“点奶茶排队 vs 拿号并行”动画**，用大白话秒懂什么是 `async / await` 异步编程。
> 4. 认识 **Pydantic** 数据模板和 **FastAPI**，亲手跑起你的第一个能在浏览器打开的网页对话接口！

## 1. 函数（`def`）：把常用步骤打包成一个“遥控器按钮”

如果一段查订单的代码要在 5 个地方用到，复制粘贴 5 遍既累又难改。用 `def` 把它打包成一个**函数**，起个名字，以后随时一键调用：

```python
def check_return_eligible(days_since_signed: int, is_activated: bool = False) -> str:
    """判断商品是否满足 7 天无理由退货条件"""
    if days_since_signed <= 7 and not is_activated:
        return "✅ 满足 7 天无理由退货条件，可直接申请退货。"
    return "❌ 不满足无理由退货条件（已超 7 天或已激活），如属质量问题可联系售后。"

# 调用函数（像按按钮一样简单）
print(check_return_eligible(5, False))
print(check_return_eligible(10))  # 不传第 2 个参数时，自动使用默认值 False
```

::: tip 代码里 `: int` 和 `-> str` 是干嘛的？
这叫**类型提示（Type Hints）**：告诉自己和编辑器“这个参数应该传整数，结果会返回文字”。写上它以后，VS Code 会自动给你提示补全，少写很多低级拼写错误！
:::

## 2. 读写本地文件（`with open`）

后面我们要把公司政策文档、个人笔记喂给 AI，第一步就是用 Python 把电脑里的 `.txt` 或 `.md` 文件读进来。记住固定句式 `with open(...) as f:`（离开缩进后会自动帮你关掉文件，不会忘关）：

```python
# 1. 写入一段文字到 policy.txt（"w" 表示写入，encoding="utf-8" 防止中文乱码）
with open("policy.txt", "w", encoding="utf-8") as f:
    f.write("商品签收 7 日内未激活支持无理由退货。\n质量问题退货运费由商家承担。")

# 2. 从 policy.txt 读取全部文字（"r" 表示读取）
with open("policy.txt", "r", encoding="utf-8") as f:
    content = f.read()

print("读到的文件内容：\n" + content)
```

## 3. 拆文件与 `import`（借用别人的好工具）

Python 之所以在 AI 领域天下无敌，是因为全世界开发者写了海量现成工具包，只要用 `pip install 包名` 装好，再用 **`import`** 借过来就能直接用：
- `import json`：Python 自带，用来把字典和 JSON 文本互相转换。
- `from openai import OpenAI`：装好 `openai` 包后，用它给 DeepSeek / 通义千问 / ChatGPT 发消息。
- `from fastapi import FastAPI`：几行代码就能搭出一个网站后台。

::: warning 跨文件导入的小常识
当项目变大、拆成多个文件夹（比如终章的 `capstone-smart-cs/app/`）时，**一定要在项目最外层根目录运行启动命令**（如 `uvicorn app.main:app`），不要钻进 `app/` 子文件夹里直接运行，否则 Python 会找不到 `app` 这个文件夹而报 `ModuleNotFoundError`。
:::

## 4. 交互式动画图解：大白话秒懂“同步”与“异步（`async/await`）”

问 AI 一个问题，通常要等网络传输和 AI 思考 2~5 秒。如果同时来了 3 个问题：
- **同步（传统方式）**：就像点奶茶时，点完第 1 杯就在柜台前死等做好，才肯点第 2 杯。
- **异步（`async / await`）**：点完第 1 杯拿了号，立刻接着点第 2 杯、第 3 杯，谁先做好就先拿谁！

点击下方 **「重新播放对比动画」**，一眼看懂为什么写 AI 网站大家都用异步：

<AnimDiagram
  file="sync-vs-async-simple.html"
  title="点奶茶类比：同步死等 vs 异步拿号并行对比动画"
  height="410"
  caption="在 Python 里，函数前面加 async def，遇到需要等待网络的地方写 await，电脑就会自动帮你“拿号并行”！"
/>

## 5. 用 FastAPI + Pydantic 跑通你的第一个网页对话接口

后面终章的智能客服是一个真正的网页应用，靠两个极好用的库撑起来：
- **Pydantic**：像一张“入场检查表”，自动检查前端发来的数据合不合格（比如问题不能为空、字数不能超 500 字）。
- **FastAPI**：几十行代码就能把你的 Python 函数变成网页接口，还**自动送你一个可视化网页测试后台**！

仓库里已经准备好了现成的可运行示例 `examples/00_fastapi_sse_demo.py`，核心逻辑只有下面这几行：

```python
from fastapi import FastAPI
from pydantic import BaseModel, Field

app = FastAPI(title="我的第一个 AI 网页接口")

class ChatInput(BaseModel):
    question: str = Field(min_length=1, max_length=500)

@app.post("/api/echo")
async def echo(body: ChatInput):
    return {"reply": f"已收到你的问题：{body.question}"}
```

### 动手启动并在浏览器里玩一玩

```bash
# 1. 安装 FastAPI 和启动器 uvicorn（如果还没装过）
pip install fastapi uvicorn pydantic

# 2. 启动本地网页服务
uvicorn examples.00_fastapi_sse_demo:app --reload --port 8001
```

启动成功后，打开电脑浏览器访问 **`localhost:8001/docs`**，你会看到一个漂亮的网页界面：点开 `/api/echo` → 点击 **Try it out** → 随便输入一句话 → 点击 **Execute**，恭喜你，你已经成功运行了自己的第一个网页后端接口！

::: details 💡 点击查看参考答案与思路
- 用 `with open("policy.txt", "r", encoding="utf-8") as f:` 可以自动关闭文件并避免 Windows 中文乱码；
- FastAPI 接口加上 `async def` 后，在 `await` 等待大模型响应期间可以并发接待其他请求，启动后访问 `localhost:8001/docs` 即可在线测试。
:::

::: tip 下一篇预告
你已经学会了写函数、读写文件、异步并发，甚至跑通了第一个网页后端接口！
下一篇，我们补齐零基础看懂真实项目代码最关键的最后两块基石：**类与对象（`class`）、异常处理（`try/except`）和网络请求**。

👉 **[继续学习：04. 类与对象、异常处理与网络请求 →](/python-basics/04-oop-errors-and-http.md)**
:::
