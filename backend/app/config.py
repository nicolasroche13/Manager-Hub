"""Configuration, lue dans les variables d'environnement puis dans le fichier .env."""

from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="HUB_", env_file=ROOT / ".env", extra="ignore")

    db_path: Path = Path("data/hub.db")
    allowed_hosts: str = "localhost,127.0.0.1"
    # À activer dès que l'application est servie en HTTPS.
    https: bool = False
    timezone: str = "Europe/Paris"

    @property
    def database_file(self) -> Path:
        return self.db_path if self.db_path.is_absolute() else ROOT / self.db_path

    @property
    def hosts(self) -> list[str]:
        return [host.strip() for host in self.allowed_hosts.split(",") if host.strip()]


settings = Settings()
