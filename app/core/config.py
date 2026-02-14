from pydantic_settings import BaseSettings
from typing import List


class Settings(BaseSettings):
    # Environment
    env: str = "dev"

    # API
    api_name: str
    api_version: str

    # Database
    database_url: str

    # Security
    auth_mode: str = "optional"
    jwt_secret: str | None = None
    jwt_algorithm: str
    jwt_access_expire_minutes: int
    jwt_refresh_expire_days: int

    # Application secrets encryption
    app_secret_encryption_key: str | None = None

    # Cloudflare Stream
    cloudflare_account_id: str | None = None
    cloudflare_stream_api_token: str | None = None
    cloudflare_stream_max_duration_seconds: int = 3600
    cloudflare_stream_upload_ttl_seconds: int = 3600

    # CORS
    cors_origins: List[str]

    # Frontend (for links in emails)
    frontend_base_url: str | None = None

    # Email (SMTP)
    email_mode: str = "disabled"
    email_from: str | None = None
    smtp_host: str | None = None
    smtp_port: int = 587
    smtp_username: str | None = None
    smtp_password: str | None = None
    smtp_use_tls: bool = True
    smtp_use_ssl: bool = False

    class Config:
        env_file = ".env"


settings = Settings()
