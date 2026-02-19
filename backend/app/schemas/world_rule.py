"""
WorldRule Pydantic schemas
"""

from datetime import datetime
from typing import Optional
from uuid import UUID

from pydantic import BaseModel, Field


class WorldRuleCreate(BaseModel):
    """WorldRule creation schema"""

    project_id: UUID
    category: str = Field(..., min_length=1, max_length=50)
    title: Optional[str] = None
    rule_text: str = Field(..., min_length=1)


class WorldRuleResponse(BaseModel):
    """WorldRule response schema"""

    id: UUID
    project_id: UUID
    category: str
    title: Optional[str]
    rule_text: str
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class WorldRuleUpdate(BaseModel):
    """WorldRule update schema"""

    category: Optional[str] = Field(None, min_length=1, max_length=50)
    title: Optional[str] = None
    rule_text: Optional[str] = Field(None, min_length=1)

    class Config:
        from_attributes = True


class WorldRuleListResponse(BaseModel):
    """WorldRule list response"""

    id: UUID
    project_id: UUID
    category: str
    title: Optional[str]
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True
