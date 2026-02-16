"""
Chapter Pydantic schemas
"""

from datetime import datetime
from typing import Any, Dict, Optional
from uuid import UUID

from pydantic import BaseModel, Field


class ChapterCreate(BaseModel):
    """Chapter creation schema"""

    branch_id: UUID
    title: str = Field(..., min_length=1, max_length=255)
    order_index: Optional[int] = None
    content_json: Dict[str, Any] = Field(
        default_factory=lambda: {"type": "doc", "content": []}
    )


class ChapterResponse(BaseModel):
    """Chapter response schema"""

    id: UUID
    branch_id: UUID
    project_id: UUID
    title: str
    order_index: int
    content_json: Dict[str, Any]
    word_count: int
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class ChapterUpdate(BaseModel):
    """Chapter update schema"""

    title: Optional[str] = Field(None, min_length=1, max_length=255)
    content_json: Optional[Dict[str, Any]] = None
    order_index: Optional[int] = None

    class Config:
        from_attributes = True


class ChapterListResponse(BaseModel):
    """Chapter list response (without full content)"""

    id: UUID
    branch_id: UUID
    title: str
    order_index: int
    word_count: int
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True
