from __future__ import annotations

from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=BASE_DIR / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "ESTATE 3D API"
    environment: str = "development"
    debug: bool = True

    database_url: str = f"sqlite:///{BASE_DIR / 'estate3d.db'}"

    jwt_secret: str = "dev-only-secret-change-me"
    jwt_algorithm: str = "HS256"
    jwt_expiry_minutes: int = 60

    cors_origins: list[str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    ]

    media_dir: Path = BASE_DIR / "uploads"
    max_image_mb: int = 15
    max_model_mb: int = 100
    max_floor_plan_mb: int = 20

    # EUR conversion. Left unset by design: no exchange rate is invented.
    eur_per_bam: float | None = None
    eur_rate_updated_at: str | None = None

    # Mail. When disabled, password-reset links are returned in the API response
    # in development so the flow can be tested without an SMTP server.
    email_enabled: bool = False
    smtp_host: str | None = None
    smtp_port: int = 587
    smtp_user: str | None = None
    smtp_password: str | None = None
    email_from: str = "no-reply@estate3d.test"
    public_api_url: str = "http://localhost:8000"

    map_style_url: str = "https://demotiles.maplibre.org/style.json"
    maplibre_token: str | None = None

    allow_registration: bool = True
    seed_demo: bool = True
    rate_limit_per_minute: int = 60


settings = Settings()