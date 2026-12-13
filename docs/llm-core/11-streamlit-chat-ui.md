---
title: 11. 30 行代码搭 AI 聊天界面（Streamlit）
order: 11
---

# 11. 30 行代码搭 AI 聊天界面（Streamlit）

> **本章学习目标**
> 1. 告别黑漆漆的命令行终端，用 **Streamlit** 纯 Python 写出一个带聊天气泡、历史记录和打字机效果的网页应用。
> 2. 搞懂 Streamlit 与 Gradio 两个热门演示工具的区别，知道什么时候该用谁。

## 1. 零前端基础也能做漂亮 AI 网页

前面跑的脚本全都是在终端里一行行打印文字，拿给朋友或同事体验时显得很“简陋”。但为了做个界面再去从头学 HTML、CSS、JavaScript 和 Vue，对零基础来说太绕远路了。

**Streamlit** 就是 Python 开发者的大救星：你只需要写纯 Python 代码，它就能自动帮你生成带侧边栏、输入框、聊天气泡和流式打字机效果的现代网页！

## 2. 动手运行：30 多行代码做出你的第一个 AI 聊天网页

先安装 Streamlit：

```bash
pip install streamlit
```

然后直接启动仓库里写好的 `examples/09_streamlit_chat_app.py`（哪怕没配 API Key 也能跑本地演示模式）：

```bash
streamlit run examples/09_streamlit_chat_app.py
```

浏览器会自动弹出 `http://localhost:8501`，你会看到一个清爽的聊天网页！核心原理只有 3 个超好懂的积木：

```python
import streamlit as st

# 积木 1：用 session_state 记住当前网页的聊天记录（就像一个小记事本）
if "messages" not in st.session_state:
    st.session_state.messages = []

# 积木 2：把记事本里的历史对话画成左右气泡
for msg in st.session_state.messages:
    with st.chat_message(msg["role"]):
        st.markdown(msg["content"])

# 积木 3：底部聊天输入框 + 打字机流式输出
if prompt := st.chat_input("输入你想问的问题..."):
    st.session_state.messages.append({"role": "user", "content": prompt})
    with st.chat_message("assistant"):
        # st.write_stream 能直接把大模型的流式输出逐字画在屏幕上
        reply = st.write_stream(stream_generator)
    st.session_state.messages.append({"role": "assistant", "content": reply})
```

## 3. Streamlit vs Gradio vs FastAPI 怎么选？

| 工具 | 特点 | 最适合干什么 |
| --- | --- | --- |
| **Streamlit** | 写起来像写脚本，做聊天界面、数据看板、表单特别顺手 | 内部效率工具、个人 AI 助手、给老板做演示 Demo |
| **Gradio** | 3 行代码把一个 Python 函数包成网页，天然支持传图片/录音/视频 | 多模态模型测试（生图、语音转文字、看图识字 Demo） |
| **FastAPI + 独立前端** | 性能高、并发强、页面样式可 100% 精细定制 | 正式对外上线、多人同时访问的产品（比如本教程终章的智能客服系统） |

## 4. 课后动手练习

1. 运行 `streamlit run examples/09_streamlit_chat_app.py`，在网页里和它聊上三句。
2. 试着在 `examples/09_streamlit_chat_app.py` 顶部加一行 `st.sidebar.button("清空聊天记录")`，当按钮被点击时把 `st.session_state.messages` 重置为空列表，刷新网页看看效果！
::: details 💡 点击查看参考答案与思路
```python
if st.sidebar.button("🗑️ 清空聊天记录"):
    st.session_state.messages = []
    st.rerun()  # 立刻刷新页面生效
```
:::

<StageQuiz stage="2" />

::: tip 第二阶段通关！
你现在已经掌握了大模型原理、提示词、推理模型、多模态、本地模型以及快速搭网页界面的全部核心技能。
下一阶段，我们进入企业应用最核心的领域——**RAG 知识库与数据问答**，学会解析真实 PDF/表格、搭建高精度知识库，甚至让 AI 直接帮你查数据库！

👉 **[进入第三阶段：12. 真实文档解析：PDF、Word、Excel 与表格处理 →](/rag-data/12-document-parsing.md)**
:::
