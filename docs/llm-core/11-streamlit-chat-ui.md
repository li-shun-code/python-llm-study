---
title: 11. 30 行代码搭 AI 聊天界面（Streamlit）
order: 11
---

# 11. 30 行代码搭 AI 聊天界面（Streamlit）

写完命令行对话脚本后，你最想做的往往是给它套上一层像 ChatGPT 一样的网页界面，发给同事或客户试用。如果从零学 HTML/CSS/Vue，还没做出聊天框热情就耗光了；而 **Streamlit** 让你用纯 Python 在几分钟内搭出支持流式打字机、侧边栏调参、文件上传与聊天导出的交互式 AI 工作台。

本仓库已内置可直接运行的精简示例 `examples/09_streamlit_chat_app.py`，在虚拟环境中执行下面命令即可体验：

```bash
pip install streamlit openai
streamlit run examples/09_streamlit_chat_app.py
```

跑通 Demo 很容易，但要写出**不丢对话、不卡顿、不爆内存**的实用级应用，必须先吃透 Streamlit 最核心的两个底层机制：**Rerun 重跑模型** 与 **双层缓存机制**。

## 一、彻底搞懂 Streamlit 的核心运行模型（Rerun 机制）

传统 Web 前端只刷新被点击的局部区域，而 Streamlit 采用的是极其独特的 **全脚本重跑（Rerun）模型**：只要用户在页面上点击按钮、拖动滑块、上传文件或在 `st.chat_input()` 里按下回车，Streamlit 就会**把你的 `.py` 脚本从第一行到最后一行完整重新执行一遍**。

```mermaid
flowchart LR
    A["用户交互 (发消息/点按钮/调滑块)"] --> B["Streamlit 触发 Rerun"]
    B --> C["从第 1 行重跑整个 .py 脚本"]
    C --> D["读取 st.session_state (持久化状态)"]
    C --> E["命中 cache 装饰器 (跳过耗时初始化)"]
    D --> F["Diff 对比并更新浏览器 DOM"]
    E --> F
```

理解了这个机制，新手最常见的困惑就迎刃而解了：

- **为什么普通列表存不住聊天记录？** 如果你写 `messages = []`，每次用户发新消息都会触发 Rerun，`messages = []` 重新执行，历史记录瞬间清空。
- **为什么必须用 `st.session_state`？** `st.session_state` 是 Streamlit 为**每个浏览器标签页（独立用户会话）**分配的持久化字典，在多次 Rerun 之间不会重置。

```python
import streamlit as st

# 正确做法：先判空再初始化，避免 Rerun 覆盖已有历史
if "messages" not in st.session_state:
    st.session_state.messages = []

st.session_state.messages.append({"role": "user", "content": "你好"})
```

::: warning 作用域边界
`st.session_state` 是**按用户会话隔离**的（用户 A 看不到用户 B 的对话），但一旦刷新浏览器页面（F5），会话重新建立，其中的内存状态也会清空；若需长期落盘，应写入 SQLite / PostgreSQL 或提供导出按钮。
:::

## 二、性能生命线：`@st.cache_resource` vs `@st.cache_data`

因为脚本每次交互都要从头重跑，如果你在顶层直接写 `client = OpenAI()`、加载本地 Embedding 模型或建立向量数据库连接，用户每点一次按钮就会重新初始化一遍，页面会卡死甚至把显存撑爆。

Streamlit 提供了两个语义截然不同的缓存装饰器（旧版 `@st.cache` 已废弃，切勿再用）：

| 对比维度 | `@st.cache_resource` | `@st.cache_data` |
| :--- | :--- | :--- |
| **适用对象** | **不可序列化**的全局长生命周期资源 | **可序列化**的数据计算结果 |
| **典型场景** | `OpenAI()` 客户端、Embedding/LLM 模型、向量库/数据库连接池 | 读取 CSV/PDF 解析结果、API 静态查询、DataFrame、词表字典 |
| **返回机制** | 直接返回**同一个对象引用**（全进程共享，不拷贝） | 每次返回**独立副本**（防止多用户修改互相污染） |
| **避坑注意** | 不要在业务代码里原地修改被缓存的全局对象 | 仅用于纯数据，传不可序列化对象会报 `UnserializableReturnValueError` |

```python
import streamlit as st
from openai import OpenAI

@st.cache_resource
def get_llm_client(api_key: str, base_url: str) -> OpenAI:
    # 整个服务生命周期内只创建一次连接池，所有 Rerun 复用
    return OpenAI(api_key=api_key, base_url=base_url)

@st.cache_data(ttl=3600)
def parse_text_preview(file_bytes: bytes) -> str:
    # 同一份文件 1 小时内重复 Rerun 直接命中缓存，不重复解码
    return file_bytes.decode("utf-8", errors="replace")[:3000]
```

## 三、完整实战：升级版多功能 AI 聊天工作台

下面这份约 100 行的脚本是一个可直接替换 `examples/09_streamlit_chat_app.py` 或另存运行的生产级原型，集成了**侧边栏动态配置、文件上传上下文注入、`st.status()` 折叠进度、`st.write_stream()` 打字机流式输出、Markdown 聊天记录导出**以及**异常兜底**：

```python
"""多功能 AI 聊天工作台：运行命令 streamlit run examples/09_streamlit_chat_app.py"""

import os
from datetime import datetime
from typing import Iterator

import streamlit as st
from openai import OpenAI

st.set_page_config(page_title="AI 聊天工作台", page_icon="🤖", layout="wide")


@st.cache_resource
def get_client(api_key: str, base_url: str) -> OpenAI:
    return OpenAI(api_key=api_key, base_url=base_url)


@st.cache_data(show_spinner=False)
def read_uploaded_text(file_bytes: bytes) -> str:
    return file_bytes.decode("utf-8", errors="replace")


def export_markdown(messages: list[dict[str, str]], model: str) -> str:
    lines = [f"# AI 对话记录（{model}）", f"- 导出时间：{datetime.now():%Y-%m-%d %H:%M}\n"]
    for msg in messages:
        role_label = "用户" if msg["role"] == "user" else "助手"
        lines.append(f"### {role_label}\n\n{msg['content']}\n")
    return "\n".join(lines)


def stream_reply(
    client: OpenAI,
    model: str,
    messages: list[dict[str, str]],
    temperature: float,
) -> Iterator[str]:
    response = client.chat.completions.create(
        model=model,
        messages=messages,
        temperature=temperature,
        stream=True,
    )
    for chunk in response:
        delta = chunk.choices[0].delta.content if chunk.choices else None
        if delta:
            yield delta


if "messages" not in st.session_state:
    st.session_state.messages = []

with st.sidebar:
    st.header("工作台配置")
    api_key = st.text_input("API Key", value=os.getenv("OPENAI_API_KEY", ""), type="password")
    base_url = st.text_input("Base URL", value=os.getenv("OPENAI_BASE_URL", "https://api.deepseek.com"))
    model = st.selectbox("选择模型", ["deepseek-chat", "gpt-4o-mini", "gpt-4o", "qwen-plus"])
    temperature = st.slider("Temperature（随机度）", min_value=0.0, max_value=1.5, value=0.7, step=0.1)
    system_prompt = st.text_area(
        "System Prompt",
        value="你是一位严谨、简洁的 AI 工程助手，优先给出可运行的解决方案。",
        height=100,
    )

    uploaded = st.file_uploader("上传参考文本（txt/md/py/csv）", type=["txt", "md", "py", "csv"])
    doc_context = ""
    if uploaded is not None:
        doc_context = read_uploaded_text(uploaded.getvalue())[:4000]
        with st.expander(f"预览附件：{uploaded.name}（{len(doc_context)} 字符）"):
            st.code(doc_context[:600], language="text")

    col1, col2 = st.columns(2)
    with col1:
        if st.button("清空对话", use_container_width=True):
            st.session_state.messages = []
            st.rerun()
    with col2:
        st.download_button(
            label="导出 MD",
            data=export_markdown(st.session_state.messages, model),
            file_name=f"chat_{datetime.now():%Y%m%d_%H%M}.md",
            mime="text/markdown",
            disabled=not st.session_state.messages,
            use_container_width=True,
        )

st.title("🤖 AI 聊天工作台")
for msg in st.session_state.messages:
    with st.chat_message(msg["role"]):
        st.markdown(msg["content"])

if prompt := st.chat_input("输入你的问题，按 Enter 发送..."):
    if not api_key:
        st.error("请先在左侧边栏填写 API Key，或配置环境变量 OPENAI_API_KEY。")
        st.stop()

    st.session_state.messages.append({"role": "user", "content": prompt})
    with st.chat_message("user"):
        st.markdown(prompt)

    effective_system = system_prompt
    if doc_context:
        effective_system += f"\n\n以下是用户上传的参考资料：\n{doc_context}"

    payload = [{"role": "system", "content": effective_system}, *st.session_state.messages]

    with st.chat_message("assistant"):
        try:
            client = get_client(api_key, base_url)
            with st.status("正在组装上下文并请求模型...", expanded=False) as status:
                st.write(f"模型：`{model}` | 历史轮次：{len(st.session_state.messages)}")
                if doc_context:
                    st.write(f"已注入附件上下文：{len(doc_context)} 字符")
                status.update(label="模型连接成功，正在流式生成", state="complete")

            full_reply = st.write_stream(stream_reply(client, model, payload, temperature))
            st.session_state.messages.append({"role": "assistant", "content": str(full_reply)})
        except Exception as exc:
            st.error(f"调用模型失败：{exc}")
```

::: tip `st.write_stream()` 的两个省心细节
1. 它原生接收 Python 生成器、OpenAI Stream 或 LangChain Stream，自动以打字机效果渲染，并在流结束时**直接返回拼接好的完整字符串**。
2. 流式输出完成后，务必把返回值 `append` 到 `st.session_state.messages`，否则下次 Rerun 时这轮回复会消失。
:::

## 四、AI 前端框架选型全景对比

| 框架 / 方案 | 核心定位 | 优势 | 局限性 | 推荐场景 |
| :--- | :--- | :--- | :--- | :--- |
| **Streamlit** | 数据与 AI 混合应用 | 纯 Python、图表/表格生态极强、`st.chat_*` 开箱即用 | 全脚本 Rerun 模型，超高并发与深度定制 UI 受限 | 内部工具、数据分析 + AI 助手、快速 MVP 验证 |
| **Gradio (5/6)** | 模型演示与多模态交互 | 音视频/图像组件最全、原生队列与 Hugging Face 托管、支持 MCP/API | 复杂多页业务与深度品牌定制不如前端框架 | 算法评测、多模态（文生图/语音）Demo、开源项目展示 |
| **Chainlit** | 专为 LLM/Agent 打造 | 原生支持思维链步骤折叠、文件引用侧栏、消息反馈与认证 | 通用数据看板和复杂表单能力较弱 | 专注对话的 Agent / RAG 知识库问答界面 |
| **FastAPI + Vue/React** | 独立前后端生产架构 | 并发高、SSE 流控与鉴权完全可控、UI 像素级定制 | 开发成本高，需维护前后端两套工程 | 面向 C 端/大客户的正式商业化 AI 产品 |

## 五、常见踩坑 FAQ

1. **为什么点了「清空对话」按钮，界面要再点一次才真的清空？**
   清空 `st.session_state.messages` 后立刻调用 `st.rerun()`，即可强制立即重绘。
2. **报错 `StreamlitAPIException: st.chat_input() can't be used inside ...`？**
   `st.chat_input()` 默认固定在页面底部，请直接放在主脚本顶层，不要塞进 `st.sidebar` 或 `st.expander`。
3. **侧边栏切换了模型或修改了配置，需要重新初始化客户端吗？**
   不需要！`@st.cache_resource` 会把函数参数（如 `api_key`、`base_url`）作为缓存 Key，参数一变自动创建并缓存新客户端。

## 六、分层课后练习

### 练习 1（基础题）：给工作台加上「快捷提示词按钮」

在侧边栏增加 3 个常见场景快捷按钮（如「总结要点」「代码审查」「中英互译」），点击后自动把对应 Prompt 填入对话并触发回复（提示：把待发送内容写入 `st.session_state.pending_prompt`，再配合 `st.rerun()` 消费它）。

::: details 查看参考代码
```python
QUICK_PROMPTS = {
    "总结要点": "请用 3 条项目符号总结我们刚才讨论的核心结论。",
    "代码审查": "请从可读性、边界条件和性能三个维度审查我提供的代码。",
    "中英互译": "请把下面这段内容翻译为自然地道的英文技术文档：",
}

with st.sidebar:
    st.subheader("快捷指令")
    for label, text in QUICK_PROMPTS.items():
        if st.button(label, use_container_width=True):
            st.session_state.pending_prompt = text
            st.rerun()

prompt = st.chat_input("输入你的问题...") or st.session_state.pop("pending_prompt", None)
if prompt:
    st.session_state.messages.append({"role": "user", "content": prompt})
```
:::

### 练习 2（进阶题）：统计并展示每轮对话的耗时与预估字符数

使用 `time.perf_counter()` 记录从发起请求到 `st.write_stream()` 结束的首尾耗时，并在助手气泡底部用 `st.caption()` 显示本次生成的字符数与耗时，同时在侧边栏用 `st.metric()` 实时统计当前会话的总轮次。

::: details 查看参考代码
```python
import time
import streamlit as st

user_turns = sum(1 for m in st.session_state.messages if m["role"] == "user")
with st.sidebar:
    st.metric("当前对话轮次", f"{user_turns} 轮")

start = time.perf_counter()
full_reply = str(st.write_stream(stream_reply(client, model, payload, temperature)))
elapsed = time.perf_counter() - start
st.caption(f"生成 {len(full_reply)} 字符 · 耗时 {elapsed:.2f}s · 模型 {model}")
```
:::

<StageQuiz stage="2" />

::: tip 第二阶段通关！
你现在已经掌握了大模型原理、流式 API、结构化提示词、推理模型、多模态、本地模型以及快速搭网页界面的全部核心技能。
下一阶段，我们进入企业应用最核心的领域——**RAG 知识库与数据问答**，学会解析真实 PDF/表格、搭建高精度知识库，甚至让 AI 直接帮你查数据库！

👉 **[进入第三阶段：12. 真实文档解析：PDF、Word、Excel 与表格处理 →](/rag-data/12-document-parsing.md)**
:::
