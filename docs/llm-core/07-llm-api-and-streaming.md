---
title: 07. 用 Python 调用大模型 API 与打字机流式输出
order: 7
---

# 07. 用 Python 调用大模型 API 与打字机流式输出

> **本章学习目标**
> 1. 学会申请一个大模型 **API Key（钥匙）**，并安全地存进 `.env` 文件里。
> 2. 掌握最省心的“一套代码通吃主流模型”写法（DeepSeek、通义千问、OpenAI 随便切）。
> 3. 亲手跑通你的第一个 **打字机流式问答程序**，并学会看懂常见报错。

## 1. 什么是 API Key？怎么安全保存？

平时我们在网页上跟 DeepSeek 或通义千问聊天，是人手打字；用 Python 代码跟它聊天，需要去对应官网的「开发者开放平台」申请一串以 `sk-` 开头的密码，叫做 **API Key**（相当于你家门禁卡，用来识别是谁在调用、从谁账户扣几厘钱）。

### 极重要的安全习惯：用 `.env` 文件藏好钥匙！

**千万不要**把 `sk-xxxx` 直接明文写死在 `.py` 代码里，万一以后把代码上传到 GitHub，别人几秒钟就能盗刷你的余额！

正确做法是把钥匙单独放进一个叫 `.env` 的隐藏文件里（仓库的 `.gitignore` 已经配置好绝不上传 `.env`）。复制 `examples/env.example` 为 `.env`，任选下面一个你有的平台填进去即可：

```dotenv
# 方案 A：DeepSeek（国内直连，新号通常有免费额度，非常便宜）
LLM_API_KEY=sk-填你自己的DeepSeek密钥
LLM_BASE_URL=https://api.deepseek.com
LLM_MODEL=deepseek-chat

# 方案 B：阿里云百炼 / 通义千问（国内直连，新用户有免费额度）
# LLM_API_KEY=sk-填你自己的百炼密钥
# LLM_BASE_URL=https://dashscope.aliyuncs.com/compatible-mode/v1
# LLM_MODEL=qwen-plus

# 方案 C：OpenAI 官方
# LLM_API_KEY=sk-填你自己的OpenAI密钥
# LLM_BASE_URL=https://api.openai.com/v1
# LLM_MODEL=gpt-4o-mini
```

## 2. 为什么只装一个 `openai` 包就能调所有国产大模型？

因为行业里大家都默契地采用了统一接口格式（就像手机充电口现在统一用 Type-C 一样）。我们只需要安装 `openai` 这一个官方包，换模型时**一行代码都不用改**，只要改 `.env` 里的 `LLM_BASE_URL`（网址）和 `LLM_MODEL`（模型名）就行了！

我们在 `examples/common.py` 中写了一个公共小工具，后面的所有案例都会直接复用它：

```python
import os
from dotenv import load_dotenv
from openai import OpenAI

load_dotenv()  # 自动读取同级或项目根目录的 .env 文件

def get_client() -> tuple[OpenAI, str]:
    """返回配置好的大模型客户端和默认模型名"""
    client = OpenAI(
        api_key=os.getenv("LLM_API_KEY"),
        base_url=os.getenv("LLM_BASE_URL", "https://api.deepseek.com"),
    )
    model = os.getenv("LLM_MODEL", "deepseek-chat")
    return client, model
```

## 3. 三种对话角色：`system`、`user`、`assistant`

每次发给 AI 的 `messages` 列表里，每条消息都必须标明是谁说的：

```mermaid
flowchart LR
    S["system（系统设定）\n给 AI 立人设和规矩\n例如：你是温柔的英语老师"] --> AI["大语言模型"]
    U["user（用户提问）\n你当前想问的话"] --> AI
    A["assistant（AI 历史回复）\nAI 之前说过的话"] --> AI
    AI --> Out["生成最新回答"]
```

## 4. 实战小案例：打字机流式输出 + 统计耗时

如果不开流式输出（`stream=False`），AI 写一篇 500 字的回答可能要让你盯着空白屏幕干等 8 秒；开启 `stream=True` 后，AI 每蹦出 1~2 个字就立刻打印到屏幕上，体验丝滑很多！

运行仓库中已经写好的 `examples/01_llm_basics.py`：

```bash
python examples/01_llm_basics.py
```

核心流式代码如下（逐行看懂）：

```python
from common import get_client

def demo_streaming():
    client, model = get_client()

    # stream=True 开启打字机流式模式
    stream = client.chat.completions.create(
        model=model,
        temperature=0.3,
        stream=True,
        messages=[
            {"role": "system", "content": "你是一位擅长用生活化大白话讲解 AI 的耐心导师。"},
            {"role": "user", "content": "用 3 句大白话向零基础新手解释什么是 Token 和流式输出。"},
        ],
    )

    # 用 for 循环一块一块接住 AI 吐出来的文字
    for chunk in stream:
        delta = chunk.choices[0].delta.content
        if delta:
            # end="" 表示不换行，flush=True 表示立刻刷到屏幕上
            print(delta, end="", flush=True)
    print()

if __name__ == "__main__":
    demo_streaming()
```

## 5. 给程序加上“超时与自动重试”保护

网络偶尔会抖动，调用云端 AI 时建议在初始化 `OpenAI(...)` 时加上 `timeout=20.0`（超过 20 秒就别死等）和 `max_retries=2`（遇到网络临时出错自动重试 2 次）：

```python
client = OpenAI(
    api_key=api_key,
    base_url=base_url,
    timeout=20.0,
    max_retries=2,
)
```

## 6. 新手最常遇到的 4 个报错排查表（FAQ）

| 报错关键词 | 真实原因 | 10 秒解决办法 |
| --- | --- | --- |
| `401 AuthenticationError` | API Key 填错了、多复制了空格，或者没读到 `.env` | 检查 `.env` 文件名是不是漏了前面的点，确认 `LLM_API_KEY` 正确无误 |
| `402 Insufficient Balance` | 账户余额用完了 | 去对应模型开放平台充值几块钱（一般充 5~10 元够学好几个月） |
| `404 Model Not Found` | `LLM_MODEL` 模型名字拼错了，或者和 `LLM_BASE_URL` 不匹配 | 对照上面配置表，确认网址和模型名属于同一家平台 |
| `APIConnectionError` | 网络连不上（尤其是连海外 OpenAI 官网时） | 国内学习强烈建议直接用 DeepSeek 或阿里云百炼，无需折腾代理 |

## 7. 课后动手练习

1. 配置好 `.env` 后运行 `python examples/01_llm_basics.py`，亲眼看看终端里的打字机效果和下方的 JSON 提取效果。
2. 把 `system` 的人设改成 `"你是一位说话幽默的东北大厨，喜欢用做菜比喻一切"`，再问它什么是“人工智能”，体验 `system` 提示词的威力！

::: details 💡 点击查看参考答案与思路
- 国内主流模型（DeepSeek、通义千问、智谱等）都兼容 OpenAI 接口协议，切换模型只需修改 `.env` 里的 `base_url`、`api_key` 和 `model` 三个配置；
- 开启 `stream=True` 后用 `for chunk in resp:` 逐块读取并打印，就能把用户感知等待时间从几秒降到几百毫秒。
:::
