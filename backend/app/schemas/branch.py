"""
Branch Pydantic schemas
"""

from datetime import datetime
from typing import Optional
from uuid import UUID

from pydantic import BaseModel, Field


class BranchCreate(BaseModel):
    """Branch creation schema"""

    project_id: UUID
    name: str = Field(..., min_length=1, max_length=255)
    description: Optional[str] = None
    parent_branch_id: Optional[UUID] = None
    is_main: Optional[bool] = False


class BranchResponse(BaseModel):
    """Branch response schema"""

    id: UUID
    project_id: UUID
    name: str
    description: Optional[str]
    parent_branch_id: Optional[UUID]
    is_main: bool
    word_count: int
    chapter_count: int
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class BranchUpdate(BaseModel):
    """Branch update schema"""

    name: Optional[str] = Field(None, min_length=1, max_length=255)
    description: Optional[str] = None
    is_main: Optional[bool] = None

    class Config:
        from_attributes = True
