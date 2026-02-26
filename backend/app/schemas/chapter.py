"""
Chapter Pydantic schemas
"""

from datetime import datetime
from typing import Any, Dict, Optional
from uuid import UUID

from pydantic import BaseModel, Field


class SceneMeta(BaseModel):
    """씬 메타데이터"""
    pov: Optional[str] = None          # POV 캐릭터
    location: Optional[str] = None     # 장소
    time_setting: Optional[str] = None # 시간대
    tone: Optional[str] = None         # 감정 톤
    status: Optional[str] = "draft"   # draft | revision | done


class ChapterCreate(BaseModel):
    """Chapter creation schema"""

    branch_id: UUID
    title: str = Field(..., min_length=1, max_length=255)
    order_index: Optional[int] = None
    content_json: Dict[str, Any] = Field(
        default_factory=lambda: {"type": "doc", "content": []}
    )
    scene_meta: Optional[SceneMeta] = None


class ChapterResponse(BaseModel):
    """Chapter response schema"""

    id: UUID
    branch_id: UUID
    project_id: UUID
    title: str
    order_index: int
    content_json: Dict[str, Any]
    word_count: int
    scene_meta: Optional[Dict[str, Any]] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class ChapterUpdate(BaseModel):
    """Chapter update schema"""

    title: Optional[str] = Field(None, min_length=1, max_length=255)
    content_json: Optional[Dict[str, Any]] = None
    order_index: Optional[int] = None
    scene_meta: Optional[Dict[str, Any]] = None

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
