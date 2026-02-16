"""
Project Pydantic schemas
"""

from datetime import datetime
from typing import Optional
from uuid import UUID

from pydantic import BaseModel, Field


class ProjectCreate(BaseModel):
    """Project creation schema"""

    title: str = Field(..., min_length=1, max_length=255)
    description: Optional[str] = None
    genre: Optional[str] = Field(None, max_length=100)


class ProjectResponse(BaseModel):
    """Project response schema"""

    id: UUID
    user_id: UUID
    title: str
    description: Optional[str]
    genre: Optional[str]
    status: str
    total_word_count: int
    chapter_count: int
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class ProjectUpdate(BaseModel):
    """Project update schema"""

    title: Optional[str] = Field(None, min_length=1, max_length=255)
    description: Optional[str] = None
    genre: Optional[str] = Field(None, max_length=100)
    status: Optional[str] = None

    class Config:
        from_attributes = True
