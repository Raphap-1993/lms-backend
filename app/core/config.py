from __future__ import annotations

from typing import List, Optional

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    # Environment
    env: str = "dev"

    # API
    api_name: str
    api_version: str

    # Database
    database_url: str
    database_pool_size: int = 10
    database_max_overflow: int = 20
    database_pool_timeout_seconds: int = 30
    database_pool_recycle_seconds: int = 1800

    # Runtime concurrency
    web_concurrency: int = 2

    # Security
    auth_mode: str = "optional"
    jwt_secret: Optional[str] = None
    jwt_algorithm: str
    jwt_access_expire_minutes: int
    jwt_refresh_expire_days: int

    # Application secrets encryption
    app_secret_encryption_key: Optional[str] = None

    # Cloudflare Stream
    cloudflare_account_id: Optional[str] = None
    cloudflare_stream_api_token: Optional[str] = None
    cloudflare_stream_max_duration_seconds: int = 3600
    cloudflare_stream_upload_ttl_seconds: int = 3600

    # CORS
    cors_origins: List[str]

    # Frontend (for links in emails)
    frontend_base_url: Optional[str] = None

    # Email (SMTP)
    email_mode: str = "disabled"
    email_from: Optional[str] = None
    smtp_host: Optional[str] = None
    smtp_port: int = 587
    smtp_username: Optional[str] = None
    smtp_password: Optional[str] = None
    smtp_use_tls: bool = True
    smtp_use_ssl: bool = False

    class Config:
        env_file = ".env"


settings = Settings()
