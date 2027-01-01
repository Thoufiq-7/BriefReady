"""Environment configuration for BriefReady.

Privacy rule: never log request bodies, client messages, masked messages, or quotes.
"""

from __future__ import annotations

import logging
from pathlib import Path
from typing import List, Optional, Tuple

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

# Resolve backend/.env explicitly so loading works regardless of uvicorn's working directory.
ENV_FILE = Path(__file__).resolve().parent.parent / ".env"

_settings_cache: Optional[Settings] = None
_settings_env_sig: Optional[Tuple[int, int]] = None


class Settings(BaseSettings):
    """Runtime settings loaded from environment variables or backend/.env."""

    model_config = SettingsConfigDict(
        env_file=str(ENV_FILE),
        env_file_encoding="utf-8",
        env_ignore_empty=True,
        extra="ignore",
    )

    gemini_api_key: str = Field(default="", alias="GEMINI_API_KEY")
    gemini_model: str = Field(default="gemini-3.5-flash-lite", alias="GEMINI_MODEL")
    allowed_origins: str = Field(
        default="http://localhost:5173,http://127.0.0.1:5173",
        alias="ALLOWED_ORIGINS",
    )
    min_input_chars: int = Field(default=10, alias="MIN_INPUT_CHARS")
    max_input_chars: int = Field(default=6000, alias="MAX_INPUT_CHARS")
    rate_limit_requests: int = Field(default=15, alias="RATE_LIMIT_REQUESTS")
    rate_limit_window_seconds: int = Field(default=60, alias="RATE_LIMIT_WINDOW_SECONDS")
    llm_timeout_seconds: float = Field(default=45.0, alias="LLM_TIMEOUT_SECONDS")

    @property
    def cors_origins(self) -> List[str]:
        origins = [
            origin.strip().rstrip("/")
            for origin in self.allowed_origins.split(",")
            if origin.strip().rstrip("/")
        ]
        return origins or ["http://localhost:5173"]


def _env_signature() -> Optional[Tuple[int, int]]:
    try:
        st = ENV_FILE.stat()
        return (st.st_mtime_ns, st.st_size)
    except OSError:
        return None


def get_settings() -> Settings:
    """Return runtime settings, automatically refreshing if backend/.env changes."""
    global _settings_cache, _settings_env_sig
    current_sig = _env_signature()
    if _settings_cache is None or current_sig != _settings_env_sig:
        _settings_cache = Settings()
        _settings_env_sig = current_sig
    return _settings_cache


def get_logger(name: str) -> logging.Logger:
    """Return a minimally verbose logger configured for metadata-only logging."""
    logger = logging.getLogger(name)
    if not logger.handlers:
        handler = logging.StreamHandler()
        formatter = logging.Formatter("%(asctime)s | %(levelname)s | %(name)s | %(message)s")
        handler.setFormatter(formatter)
        logger.addHandler(handler)
    logger.setLevel(logging.INFO)
    logger.propagate = False
    return logger
