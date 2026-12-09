"""
案例 09：30 行代码用 Streamlit 搭建网页版 AI 聊天助手
安装依赖：pip install streamlit openai python-dotenv
运行方式：streamlit run examples/09_streamlit_chat_app.py
"""
import os
import streamlit as st
from dotenv import load_dotenv
from openai import OpenAI

load_dotenv()

st.set_page_config(page_title="我的第一个 AI 聊天网页", page_icon="🤖")
st.title("🤖 零基础 AI 聊天助手")
st.caption("不需要会 HTML/CSS，纯 Python 30 多行代码就能做出网页聊天界面！")

# 1. 用 session_state 记住当前网页里的聊天记录（刷新组件不会丢）
if "messages" not in st.session_state:
    st.session_state.messages = [
        {"role": "assistant", "content": "你好！我是你的专属 AI 助手，有什么我可以帮你的？"}
    ]

# 2. 把历史消息一条条画在页面上
for msg in st.session_state.messages:
    with st.chat_message(msg["role"]):
        st.markdown(msg["content"])

# 3. 底部输入框：用户敲回车后触发
if user_input := st.chat_input("输入你想问的问题..."):
    st.session_state.messages.append({"role": "user", "content": user_input})
    with st.chat_message("user"):
        st.markdown(user_input)

    api_key = os.getenv("OPENAI_API_KEY", "")
    base_url = os.getenv("OPENAI_BASE_URL", "https://api.deepseek.com")
    model = os.getenv("LLM_MODEL", "deepseek-chat")

    with st.chat_message("assistant"):
        if not api_key:
            reply = f"【本地演示模式】你刚才问了：「{user_input}」。在 `.env` 填入 `OPENAI_API_KEY` 即可接入真实大模型！"
            st.markdown(reply)
        else:
            client = OpenAI(api_key=api_key, base_url=base_url)
            stream = client.chat.completions.create(
                model=model,
                messages=st.session_state.messages,
                stream=True,
            )
            # Streamlit 原生支持把流式结果像打字机一样逐字渲染出来
            reply = st.write_stream(
                chunk.choices[0].delta.content or ""
                for chunk in stream
                if chunk.choices
            )

    st.session_state.messages.append({"role": "assistant", "content": reply})
