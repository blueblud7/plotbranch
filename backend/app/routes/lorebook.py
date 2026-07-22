"""
Lorebook routes — 설정집(World Info) 관리 및 트리거 미리보기
"""

import logging
from typing import Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.dependencies import get_current_user, get_db
from app.models.project import Project
from app.models.user import User
from app.services.lorebook_service import LorebookService

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/lorebook", tags=["lorebook"])


def _verify_project(db: Session, project_id: str, user: User) -> Project:
    project = db.query(Project).filter(
        Project.id == project_id,
        Project.deleted_at.is_(None),
    ).first()
    if not project:
        raise HTTPException(status_code=404, detail="프로젝트를 찾을 수 없습니다")
    if project.user_id != user.id:
        raise HTTPException(status_code=403, detail="접근 권한이 없습니다")
    return project


class EntityConfig(BaseModel):
    always_on: Optional[bool] = None
    keywords: Optional[List[str]] = None
    enabled: Optional[bool] = True


class SaveConfigRequest(BaseModel):
    entities: Dict[str, EntityConfig] = {}


class PreviewRequest(BaseModel):
    project_id: str
    scene_text: str = ""
    budget_chars: Optional[int] = None


@router.get("/{project_id}")
async def list_entries(
    project_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _verify_project(db, project_id, current_user)
    return LorebookService.list_entries(db, project_id)


@router.put("/{project_id}")
async def save_config(
    project_id: str,
    request: SaveConfigRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _verify_project(db, project_id, current_user)
    entities = {k: v.model_dump() for k, v in request.entities.items()}
    LorebookService.save_config(db, project_id, entities)
    return LorebookService.list_entries(db, project_id)


@router.post("/preview")
async def preview(
    request: PreviewRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _verify_project(db, request.project_id, current_user)
    budget = request.budget_chars if (request.budget_chars and request.budget_chars > 0) else 3500
    return LorebookService.preview(db, request.project_id, request.scene_text, budget)
