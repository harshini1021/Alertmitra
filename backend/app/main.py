from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.core.http_client import close_http_client
from app.db.database import init_db
from app.services.dataset_service import seed_fraud_registry
from app.api.routes import router as api_router


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # Initialize SQLite tables & seed starter official domains + labeled test entries
    init_db()
    seed_fraud_registry()
    try:
        yield
    finally:
        await close_http_client()


app = FastAPI(
    title=f"{settings.APP_NAME} API",
    description=(
        "Backend API for AlertMitra AI — Telugu-first bilingual digital fraud "
        "awareness assistant. Guidance only; not an official government service."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

# Allow the React/Vite frontend to talk safely to this backend
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router)


@app.get("/")
def root():
    return {
        "message": f"{settings.APP_NAME} backend is running.",
        "docs": "/docs",
        "health": "/api/health",
    }
