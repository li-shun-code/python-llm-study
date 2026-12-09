"""统一 LLM 客户端封装（支持网页端热切换 DeepSeek / 通义千问 / Ollama / 零 Key 演示模式）"""
from typing import Any, Dict, Optional
from app.config import settings


class LLMClientWrapper:
    def __init__(self) -> None:
        self._client: Optional[Any] = None
        self.reconfigure(settings.LLM_API_KEY, settings.LLM_BASE_URL, settings.LLM_MODEL)

    def reconfigure(self, api_key: str, base_url: str, model: str) -> Dict[str, Any]:
        """支持在管理后台热切换模型与密钥，无需重启服务"""
        settings.LLM_API_KEY = (api_key or "").strip()
        settings.LLM_BASE_URL = (base_url or "https://api.deepseek.com").strip()
        settings.LLM_MODEL = (model or "deepseek-chat").strip()
        self._client = None

        if settings.is_llm_configured:
            try:
                from openai import OpenAI

                self._client = OpenAI(
                    api_key=settings.LLM_API_KEY,
                    base_url=settings.LLM_BASE_URL,
                )
            except ImportError:
                self._client = None
        return self.get_public_config()

    def get_public_config(self) -> Dict[str, Any]:
        masked_key = ""
        if settings.is_llm_configured:
            k = settings.LLM_API_KEY
            masked_key = k[:4] + "****" + k[-4:] if len(k) > 8 else "****"
        return {
            "mode": "llm" if self.enabled else "local_demo",
            "base_url": settings.LLM_BASE_URL,
            "model": settings.LLM_MODEL,
            "has_api_key": settings.is_llm_configured,
            "masked_api_key": masked_key,
        }

    @property
    def enabled(self) -> bool:
        return self._client is not None

    @property
    def raw(self) -> Any:
        if self._client is None:
            raise RuntimeError("LLM_API_KEY 未配置或未安装 openai 包，当前处于本地演示模式")
        return self._client

    @property
    def model(self) -> str:
        return settings.LLM_MODEL


llm_client = LLMClientWrapper()
