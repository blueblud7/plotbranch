"""
Search Pydantic schemas
"""

from typing import Any, Dict, List, Optional
from uuid import UUID

from pydantic import BaseModel


class SearchResultItem(BaseModel):
    id: UUID
    type: str  # "chapter" | "character" | "world_rule" | "branch"
    title: str
    preview: Optional[str] = None  # 검색어 주변 텍스트 스니펫
    metadata: Dict[str, Any] = {}  # branch_id (챕터), category (세계관) 등 이동에 필요한 정보


class SearchResponse(BaseModel):
    query: str
    total: int
    results: List[SearchResultItem]
