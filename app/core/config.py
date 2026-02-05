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

    class Config:
        env_file = ".env"


settings = Settings()
