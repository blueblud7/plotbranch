"""
Snapshot Pydantic schemas
"""

from datetime import datetime
from typing import Any, Dict, Optional
from uuid import UUID

from pydantic import BaseModel, Field


class SnapshotCreate(BaseModel):
    """Snapshot creation schema"""

    chapter_id: UUID
    trigger_type: str = Field(..., min_length=1, max_length=50)
    metadata: Optional[Dict[str, Any]] = Field(default_factory=dict)


class SnapshotResponse(BaseModel):
    """Snapshot response schema (with full content)"""

    id: UUID
    chapter_id: UUID
    branch_id: UUID
    project_id: UUID
    trigger_type: str
    content_json: Dict[str, Any]
    word_count: Optional[int]
    snapshot_metadata: Dict[str, Any]
    created_at: datetime

    class Config:
        from_attributes = True
        populate_by_name = True


class SnapshotListResponse(BaseModel):
    """Snapshot list response (without full content)"""

    id: UUID
    chapter_id: UUID
    trigger_type: str
    word_count: Optional[int]
    snapshot_metadata: Dict[str, Any]
    created_at: datetime

    class Config:
        from_attributes = True
        populate_by_name = True
