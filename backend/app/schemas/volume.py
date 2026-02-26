"""
Volume Pydantic schemas
"""

from datetime import datetime
from typing import Optional
from uuid import UUID

from pydantic import BaseModel, Field


class VolumeCreate(BaseModel):
    branch_id: UUID
    title: str = Field(..., min_length=1, max_length=255)
    order_index: Optional[int] = None
    description: Optional[str] = None


class VolumeUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=255)
    order_index: Optional[int] = None
    description: Optional[str] = None


class VolumeResponse(BaseModel):
    id: UUID
    branch_id: UUID
    project_id: UUID
    title: str
    order_index: int
    description: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True
