from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    secret_key: str
    environment: str = "development"
    openrouter_api_key: str
    supabase_url: str
    supabase_service_role_key: str

    class Config:
        env_file = "../.env"


settings = Settings()
