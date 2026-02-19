"""
AICheck Pydantic schemas
"""

from datetime import datetime
from typing import Optional
from uuid import UUID

from pydantic import BaseModel


class AICheckResponse(BaseModel):
    """AICheck response schema"""

    id: UUID
    chapter_id: UUID
    project_id: UUID
    check_type: str
    severity: str
    entity_type: Optional[str]
    entity_id: Optional[UUID]
    entity_name: Optional[str]
    description: str
    context_snippet: Optional[str]
    resolved: bool
    created_at: datetime

    class Config:
        from_attributes = True


class AICheckListResponse(BaseModel):
    """AICheck list response"""

    id: UUID
    check_type: str
    severity: str
    entity_name: Optional[str]
    description: str
    resolved: bool
    created_at: datetime

    class Config:
        from_attributes = True
