import os
from datetime import timedelta
from dotenv import load_dotenv

load_dotenv()

class Config:
    SQLALCHEMY_DATABASE_URI     = os.getenv("DATABASE_URL")
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    SQLALCHEMY_ENGINE_OPTIONS   = {
        "pool_pre_ping": True,
        "pool_recycle":  300,
    }
    SECRET_KEY                  = os.getenv("SECRET_KEY")
    JWT_SECRET_KEY              = os.getenv("JWT_SECRET_KEY")
    JWT_ACCESS_TOKEN_EXPIRES    = timedelta(seconds=int(os.getenv("JWT_ACCESS_TOKEN_EXPIRES", 3600)))
    JWT_REFRESH_TOKEN_EXPIRES   = timedelta(days=30)
    FRONTEND_URL                = os.getenv("FRONTEND_URL", "http://localhost:5173")
    OLLAMA_BASE_URL             = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434")
    OLLAMA_MODEL                = os.getenv("OLLAMA_MODEL",    "llama3")

class DevelopmentConfig(Config):
    DEBUG = True

class ProductionConfig(Config):
    DEBUG = False

config = {
    "development": DevelopmentConfig,
    "production":  ProductionConfig,
}