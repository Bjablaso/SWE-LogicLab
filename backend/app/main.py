from contextlib import asynccontextmanager
import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlmodel import SQLModel

from app import models
from app.database import engine
from app.routers.auth import router as auth_router
from app.routers.engagement import router as engagement_router
from app.routers.events import router as events_router
from app.routers.profiles import router as profiles_router
from app.routers.students import router as students_router
from app.scheduler import scheduler
from app.routers.onboarding import router as onboarding_router

cors_origins = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS",
        "http://localhost:5173,http://localhost:8081",
    ).split(",")
    if origin.strip()
]


@asynccontextmanager
async def lifespan(app: FastAPI):
    SQLModel.metadata.create_all(engine)
    yield

app = FastAPI(
    title="Campus Connect API",
    description="Backend API for Campus Connect",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(events_router)
app.include_router(engagement_router)
app.include_router(students_router)
app.include_router(auth_router)
app.include_router(profiles_router)
app.include_router(onboarding_router)


@app.get("/")
def root():
    return {
        "message": "Campus Connect API is running"
    }


@app.get("/health")
def health():
    return {
        "status": "healthy"
    }