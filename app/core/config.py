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

    # CORS
    cors_origins: List[str]

    class Config:
        env_file = ".env"


settings = Settings()
