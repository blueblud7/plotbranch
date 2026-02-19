"""
AI Checks API routes
"""

from typing import List
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas.ai_check import AICheckListResponse, AICheckResponse
from app.services.ai_check_service import AICheckService

router = APIRouter()


@router.get(
    "/chapter/{chapter_id}",
    response_model=List[AICheckListResponse],
)
async def list_chapter_checks(
    chapter_id: UUID,
    include_resolved: bool = False,
    db: Session = Depends(get_db),
):
    """
    List all AI checks for a chapter

    - **chapter_id**: Chapter to get checks for
    - **include_resolved**: Include resolved checks (default: false)
    """
    checks = AICheckService.get_chapter_checks(db, chapter_id, include_resolved)
    return checks


@router.get("/{check_id}", response_model=AICheckResponse)
async def get_check(
    check_id: UUID,
    db: Session = Depends(get_db),
):
    """
    Get AI check details by ID
    """
    check = AICheckService.get_check(db, check_id)
    if not check:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Check not found",
        )
    return check


@router.put("/{check_id}/resolve", response_model=AICheckResponse)
async def resolve_check(
    check_id: UUID,
    db: Session = Depends(get_db),
):
    """
    Mark an AI check as resolved
    """
    check = AICheckService.get_check(db, check_id)
    if not check:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Check not found",
        )

    resolved_check = AICheckService.mark_check_resolved(db, check)
    return resolved_check
