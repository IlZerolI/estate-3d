from __future__ import annotations

from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.config import settings
from app.db import init_db
from app.routers import admin, amenities, appointments, auth, comparisons, dashboard, developments, favorites, inquiries, locations, meta, properties, reports

settings.media_dir.mkdir(parents=True, exist_ok=True)
(settings.media_dir / "images").mkdir(parents=True, exist_ok=True)
(settings.media_dir / "assets").mkdir(parents=True, exist_ok=True)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    if settings.seed_demo:
        from app.seed import seed_demo

        seed_demo(reset=False)
    yield


app = FastAPI(title="ESTATE 3D API", version="1.0.0", lifespan=lifespan, description="Premium real-estate discovery, management and 3D visualization for Bosnia and Herzegovina.")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(StarletteHTTPException)
async def http_exception_handler(_request: Request, exc: StarletteHTTPException):
    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": exc.detail, "code": "http_error"},
        headers=getattr(exc, "headers", None),
    )


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(_request: Request, exc: RequestValidationError):
    return JSONResponse(status_code=422, content={"detail": exc.errors(), "code": "validation_error"})


for router in (
    auth.router,
    properties.router,
    locations.router,
    amenities.router,
    meta.router,
    favorites.router,
    comparisons.router,
    inquiries.router,
    appointments.router,
    reports.router,
    dashboard.router,
    developments.router,
    admin.router,
):
    app.include_router(router)


app.mount("/media", StaticFiles(directory=settings.media_dir), name="media")


@app.get("/")
def root():
    return {"service": "ESTATE 3D API", "docs": "/docs", "health": "/health"}