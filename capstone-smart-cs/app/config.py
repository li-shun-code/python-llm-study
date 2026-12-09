"""全局配置模块（统一读取 .env 配置与文件路径）"""
import os
from pathlib import Path

try:
    from dotenv import load_dotenv
    load_dotenv(Path(__file__).resolve().parent.parent / ".env")
except ImportError:
    pass

BASE_DIR = Path(__file__).resolve().parent.parent


class Settings:
    LLM_API_KEY: str = os.getenv("LLM_API_KEY", "").strip()
    LLM_BASE_URL: str = os.getenv("LLM_BASE_URL", "https://api.deepseek.com").strip()
    LLM_MODEL: str = os.getenv("LLM_MODEL", "deepseek-chat").strip()
    VISION_MODEL: str = os.getenv("VISION_MODEL", "qwen-vl-plus").strip()
    KB_PATH: Path = BASE_DIR / "data" / "knowledge_base.md"
    DB_PATH: Path = BASE_DIR / "data" / "smart_cs.db"
    MAX_RECENT_TURNS: int = 6
    AUTO_REFUND_LIMIT: float = 200.0  # 200 元以内自动极速退款，超过 200 元进入人工审批

    @property
    def is_llm_configured(self) -> bool:
        return bool(self.LLM_API_KEY) and not self.LLM_API_KEY.startswith("sk-your-")


settings = Settings()
