"""
Volumes API routes
"""

from datetime import datetime
from typing import List
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_current_user
from app.models.branch import Branch
from app.models.chapter import Chapter
from app.models.user import User
from app.models.volume import Volume
from app.schemas.volume import VolumeCreate, VolumeResponse, VolumeUpdate

router = APIRouter()


def _check_branch_access(db: Session, branch_id: UUID, user_id: UUID) -> Branch:
    branch = db.query(Branch).filter(Branch.id == branch_id, Branch.deleted_at.is_(None)).first()
    if not branch:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Branch not found")
    if branch.project.user_id != user_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="접근 권한 없음")
    return branch


@router.post("", response_model=VolumeResponse, status_code=status.HTTP_201_CREATED)
async def create_volume(
    data: VolumeCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """볼륨 생성"""
    branch = _check_branch_access(db, data.branch_id, current_user.id)

    # Auto assign order_index if not provided
    if data.order_index is None:
        existing = db.query(Volume).filter(
            Volume.branch_id == data.branch_id,
            Volume.deleted_at.is_(None)
        ).count()
        order_index = existing
    else:
        order_index = data.order_index

    volume = Volume(
        id=uuid4(),
        branch_id=data.branch_id,
        project_id=branch.project_id,
        title=data.title,
        order_index=order_index,
        description=data.description,
    )
    db.add(volume)
    db.commit()
    db.refresh(volume)
    return volume


@router.get("/branch/{branch_id}", response_model=List[VolumeResponse])
async def list_branch_volumes(
    branch_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """브랜치 내 볼륨 목록"""
    _check_branch_access(db, branch_id, current_user.id)
    volumes = (
        db.query(Volume)
        .filter(Volume.branch_id == branch_id, Volume.deleted_at.is_(None))
        .order_by(Volume.order_index)
        .all()
    )
    return volumes


@router.put("/{volume_id}", response_model=VolumeResponse)
async def update_volume(
    volume_id: UUID,
    data: VolumeUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """볼륨 수정"""
    volume = db.query(Volume).filter(Volume.id == volume_id, Volume.deleted_at.is_(None)).first()
    if not volume:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Volume not found")
    _check_branch_access(db, volume.branch_id, current_user.id)

    if data.title is not None:
        volume.title = data.title
    if data.order_index is not None:
        volume.order_index = data.order_index
    if data.description is not None:
        volume.description = data.description

    db.commit()
    db.refresh(volume)
    return volume


@router.delete("/{volume_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_volume(
    volume_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """볼륨 삭제 (소속 챕터는 volume_id만 NULL로)"""
    volume = db.query(Volume).filter(Volume.id == volume_id, Volume.deleted_at.is_(None)).first()
    if not volume:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Volume not found")
    _check_branch_access(db, volume.branch_id, current_user.id)

    # Unlink chapters
    db.query(Chapter).filter(Chapter.volume_id == volume_id).update({"volume_id": None})
    volume.deleted_at = datetime.utcnow()
    db.commit()
    return None


@router.put("/{volume_id}/chapters/{chapter_id}", response_model=dict)
async def assign_chapter_to_volume(
    volume_id: UUID,
    chapter_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """챕터를 볼륨에 배정"""
    volume = db.query(Volume).filter(Volume.id == volume_id, Volume.deleted_at.is_(None)).first()
    if not volume:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Volume not found")
    _check_branch_access(db, volume.branch_id, current_user.id)

    chapter = db.query(Chapter).filter(Chapter.id == chapter_id, Chapter.deleted_at.is_(None)).first()
    if not chapter:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Chapter not found")

    chapter.volume_id = volume_id
    db.commit()
    return {"ok": True}
