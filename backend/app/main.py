"""
PlotBranch Backend - FastAPI Application
"""

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.database import Base, engine

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    Application lifespan events: startup and shutdown
    """
    # Startup
    logger.info("Starting PlotBranch Backend")
    logger.info(f"Environment: {settings.ENVIRONMENT}")
    logger.info(f"Debug: {settings.DEBUG}")

    # Create database tables if they don't exist (skip for SQLite UUID compatibility)
    if not settings.DATABASE_URL.startswith("sqlite://"):
        Base.metadata.create_all(bind=engine)
    else:
        logger.info("Skipping table creation for SQLite (UUID type compatibility)")

    yield

    # Shutdown
    logger.info("Shutting down PlotBranch Backend")


# Create FastAPI application
app = FastAPI(
    title="PlotBranch API",
    description="AI-powered story management platform",
    version="0.0.1",
    lifespan=lifespan,
)

# CORS Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Include API routes
from app.routes import auth, chapters, projects, branches, ai, characters, world_rules, snapshots, ai_checks, ai_chat, search, file_parse, volumes, export, story_guardian, lorebook

app.include_router(auth.router, prefix="/api/auth", tags=["auth"])
app.include_router(projects.router, prefix="/api/projects", tags=["projects"])
app.include_router(branches.router, prefix="/api/branches", tags=["branches"])
app.include_router(chapters.router, prefix="/api/chapters", tags=["chapters"])
app.include_router(characters.router, prefix="/api/characters", tags=["characters"])
app.include_router(world_rules.router, prefix="/api/world-rules", tags=["world-rules"])
app.include_router(snapshots.router, prefix="/api/snapshots", tags=["snapshots"])
app.include_router(ai_checks.router, prefix="/api/ai-checks", tags=["ai-checks"])
app.include_router(ai.router, tags=["ai"])
app.include_router(ai_chat.router, tags=["ai-chat"])
app.include_router(search.router, prefix="/api/search", tags=["search"])
app.include_router(file_parse.router, prefix="/api/files", tags=["files"])
app.include_router(volumes.router, prefix="/api/volumes", tags=["volumes"])
app.include_router(export.router, prefix="/api", tags=["export"])
app.include_router(story_guardian.router, tags=["story-guardian"])
app.include_router(lorebook.router, tags=["lorebook"])


@app.get("/")
async def root():
    """Root endpoint"""
    return {
        "message": "PlotBranch API",
        "version": "0.0.1",
        "docs": "/docs",
        "openapi": "/openapi.json",
    }


@app.get("/health")
async def health_check():
    """Health check endpoint"""
    return {
        "status": "ok",
        "environment": settings.ENVIRONMENT,
    }


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "app.main:app",
        host="0.0.0.0",
        port=8000,
        reload=settings.DEBUG,
    )
