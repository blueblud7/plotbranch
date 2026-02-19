"""
Chapters API routes
"""

from typing import List
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas.chapter import ChapterCreate, ChapterListResponse, ChapterResponse, ChapterUpdate
from app.services.chapter_service import ChapterService

router = APIRouter()


@router.post("", response_model=ChapterResponse, status_code=status.HTTP_201_CREATED)
async def create_chapter(
    chapter_create: ChapterCreate,
    db: Session = Depends(get_db),
):
    """
    Create a new chapter

    - **branch_id**: Parent branch ID (required)
    - **title**: Chapter title (required)
    - **content_json**: Tiptap ProseMirror JSON content (optional)
    """
    try:
        chapter = ChapterService.create_chapter(db, chapter_create)
        return chapter
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(e),
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to create chapter",
        )


@router.get("/branch/{branch_id}", response_model=List[ChapterListResponse])
async def list_branch_chapters(
    branch_id: UUID,
    db: Session = Depends(get_db),
):
    """
    List all chapters in a branch (without full content)
    """
    chapters = ChapterService.get_branch_chapters(db, branch_id)
    return chapters


@router.get("/{chapter_id}", response_model=ChapterResponse)
async def get_chapter(
    chapter_id: UUID,
    db: Session = Depends(get_db),
):
    """
    Get chapter details by ID (with full content)
    """
    chapter = ChapterService.get_chapter(db, chapter_id)
    if not chapter:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Chapter not found",
        )
    return chapter


@router.put("/{chapter_id}", response_model=ChapterResponse)
async def update_chapter(
    chapter_id: UUID,
    chapter_update: ChapterUpdate,
    db: Session = Depends(get_db),
):
    """
    Update chapter details and content

    - **title**: New chapter title (optional)
    - **content_json**: New content in Tiptap format (optional)
    """
    chapter = ChapterService.get_chapter(db, chapter_id)
    if not chapter:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Chapter not found",
        )

    updated_chapter = ChapterService.update_chapter(db, chapter, chapter_update)
    return updated_chapter


@router.delete("/{chapter_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_chapter(
    chapter_id: UUID,
    db: Session = Depends(get_db),
):
    """
    Delete a chapter (soft delete)
    """
    chapter = ChapterService.get_chapter(db, chapter_id)
    if not chapter:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Chapter not found",
        )

    ChapterService.delete_chapter(db, chapter)
    return None
