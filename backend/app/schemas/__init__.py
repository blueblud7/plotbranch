"""
Pydantic schemas for API requests/responses
"""

from app.schemas.user import UserCreate, UserLogin, UserResponse, UserUpdate
from app.schemas.project import ProjectCreate, ProjectResponse, ProjectUpdate
from app.schemas.chapter import ChapterCreate, ChapterResponse, ChapterUpdate
from app.schemas.branch import BranchCreate, BranchResponse, BranchUpdate

__all__ = [
    # User schemas
    "UserCreate",
    "UserLogin",
    "UserResponse",
    "UserUpdate",
    # Project schemas
    "ProjectCreate",
    "ProjectResponse",
    "ProjectUpdate",
    # Chapter schemas
    "ChapterCreate",
    "ChapterResponse",
    "ChapterUpdate",
    # Branch schemas
    "BranchCreate",
    "BranchResponse",
    "BranchUpdate",
]
