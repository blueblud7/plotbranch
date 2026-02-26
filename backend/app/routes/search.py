"""
Search API routes
"""

from typing import List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_current_user
from app.models.project import Project
from app.models.user import User
from app.schemas.search import SearchResponse
from app.services.search_service import search_project

router = APIRouter()


@router.get("", response_model=SearchResponse)
async def search(
    project_id: UUID = Query(..., description="프로젝트 ID"),
    q: str = Query(..., description="검색어 (최소 2자)"),
    type: Optional[str] = Query(None, description="검색 대상 타입 (chapter|character|world_rule|branch)"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    프로젝트 내 통합 검색

    - **project_id**: 검색할 프로젝트 ID
    - **q**: 검색어 (최소 2자)
    - **type**: 검색 대상 필터 (선택, 미입력 시 전체 검색)
    """
    if len(q.strip()) < 2:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="검색어는 최소 2자 이상이어야 합니다",
        )

    project = db.query(Project).filter(
        Project.id == project_id,
        Project.deleted_at.is_(None),
    ).first()

    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="프로젝트를 찾을 수 없습니다",
        )

    if project.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="접근 권한이 없습니다",
        )

    types = [t.strip() for t in type.split(",")] if type else None

    results = search_project(db, project_id, q.strip(), types)

    return SearchResponse(
        query=q.strip(),
        total=len(results),
        results=results,
    )
