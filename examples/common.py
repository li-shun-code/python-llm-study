import os
from dotenv import load_dotenv
from openai import OpenAI

load_dotenv()


def get_client() -> tuple[OpenAI, str]:
    """返回配置好的 OpenAI 兼容客户端和默认模型名（后续小案例统一复用）"""
    api_key = os.getenv("LLM_API_KEY")
    if not api_key or api_key.startswith("sk-your-"):
        raise RuntimeError(
            "请先复制 examples/env.example 为 .env，并在其中填入有效的 LLM_API_KEY！"
        )
    client = OpenAI(
        api_key=api_key,
        base_url=os.getenv("LLM_BASE_URL", "https://api.deepseek.com"),
    )
    model = os.getenv("LLM_MODEL", "deepseek-chat")
    return client, model
