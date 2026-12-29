import os
from pathlib import Path
from dotenv import load_dotenv

# Load environment variables from backend/.env if present.
# Missing .env is fine during early phases — safe defaults are used.
BACKEND_DIR = Path(__file__).resolve().parents[2]
ENV_PATH = BACKEND_DIR / ".env"
load_dotenv(dotenv_path=ENV_PATH)


class Settings:
    """Centralized backend configuration loaded from environment variables."""

    APP_NAME: str = os.getenv("APP_NAME", "AlertMitra AI")
    APP_ENV: str = os.getenv("APP_ENV", "development")

    # Comma-separated frontend origins allowed by CORS
    ALLOWED_ORIGINS: list[str] = [
        origin.strip()
        for origin in os.getenv(
            "ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
        ).split(",")
        if origin.strip()
    ]

    # SQLite database path (stores NON-SENSITIVE metadata only)
    DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite:///./alertmitra.db")

    # Sarvam AI (Saaras STT & Bulbul TTS — integrated in Phase 6)
    SARVAM_API_KEY: str = os.getenv("SARVAM_API_KEY", "").strip()

    # Configurable LLM provider (integrated in Phase 4)
    # Options: mock | gemini | openai | groq | custom (any OpenAI-compatible URL)
    LLM_PROVIDER: str = os.getenv("LLM_PROVIDER", "mock").strip().lower()
    LLM_API_KEY: str = os.getenv("LLM_API_KEY", "").strip()
    LLM_MODEL: str = os.getenv("LLM_MODEL", "").strip()
    LLM_BASE_URL: str = os.getenv("LLM_BASE_URL", "").strip()

    # Optional Threat Intelligence APIs (Phase 4 Scam Indicator Analysis)
    # Never required — without these, results are honestly labeled preliminary assessments.
    GOOGLE_SAFE_BROWSING_API_KEY: str = os.getenv("GOOGLE_SAFE_BROWSING_API_KEY", "").strip()
    VIRUSTOTAL_API_KEY: str = os.getenv("VIRUSTOTAL_API_KEY", "").strip()

    @property
    def is_safe_browsing_configured(self) -> bool:
        return bool(
            self.GOOGLE_SAFE_BROWSING_API_KEY
            and self.GOOGLE_SAFE_BROWSING_API_KEY != "your_google_safe_browsing_key_here"
        )

    @property
    def is_virustotal_configured(self) -> bool:
        return bool(
            self.VIRUSTOTAL_API_KEY
            and self.VIRUSTOTAL_API_KEY != "your_virustotal_key_here"
        )

    @property
    def is_sarvam_configured(self) -> bool:
        return bool(
            self.SARVAM_API_KEY
            and self.SARVAM_API_KEY != "your_sarvam_api_key_here"
        )

    @property
    def is_llm_configured(self) -> bool:
        return bool(
            self.LLM_PROVIDER != "mock"
            and self.LLM_API_KEY
            and self.LLM_API_KEY != "your_llm_api_key_here"
        )

    @property
    def sqlite_path(self) -> Path:
        raw = self.DATABASE_URL.replace("sqlite:///", "", 1)
        path = Path(raw)
        if not path.is_absolute():
            path = BACKEND_DIR / path
        return path


settings = Settings()
