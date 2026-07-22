"""
Story Guardian routes — 스토리 일관성 보조 시스템 API

모듈:
  A. 스토리 계획   /api/story-guardian/plan/*
  B. 이탈 감지     /api/story-guardian/deviation
  C. 캐릭터 서사   /api/story-guardian/character-arc, /diagnose/*
  D. 복선 추적     /api/story-guardian/foreshadows/*
"""

import logging
from typing import List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.dependencies import get_current_user, get_db
from app.models.project import Project
from app.models.user import User
from app.services.story_guardian_service import StoryGuardianService

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/story-guardian", tags=["story-guardian"])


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


# ---------------------------------------------------------------- schemas
class PlanBeatIn(BaseModel):
    id: Optional[str] = None
    act: Optional[str] = ""
    title: str
    summary: Optional[str] = ""
    intent: Optional[str] = ""
    character_goals: Optional[str] = ""
    chapter_hint: Optional[str] = ""
    status: Optional[str] = "planned"
    order: Optional[int] = 0


class PlanSaveRequest(BaseModel):
    beats: List[PlanBeatIn] = []


class PlanGenerateRequest(BaseModel):
    project_id: str
    count: int = 8
    instruction: Optional[str] = None
    premise: Optional[str] = None


class DeviationRequest(BaseModel):
    project_id: str
    chapter_id: str


class CharacterArcRequest(BaseModel):
    project_id: str
    character_id: str
    instruction: Optional[str] = None


class ForeshadowIn(BaseModel):
    id: Optional[str] = None
    label: str
    setup: Optional[str] = ""
    setup_chapter: Optional[str] = ""
    payoff: Optional[str] = ""
    payoff_chapter: Optional[str] = ""
    status: Optional[str] = "planted"
    importance: Optional[str] = "medium"
    notes: Optional[str] = ""


class ForeshadowSaveRequest(BaseModel):
    items: List[ForeshadowIn] = []


class ForeshadowScanRequest(BaseModel):
    project_id: str


# ============================================================ A. 스토리 계획
@router.get("/plan/{project_id}")
async def get_plan(
    project_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _verify_project(db, project_id, current_user)
    return StoryGuardianService.get_story_plan(db, project_id)


@router.put("/plan/{project_id}")
async def save_plan(
    project_id: str,
    request: PlanSaveRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _verify_project(db, project_id, current_user)
    beats = [b.model_dump() for b in request.beats]
    return StoryGuardianService.save_story_plan(db, project_id, beats)


@router.post("/plan/generate")
async def generate_plan(
    request: PlanGenerateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _verify_project(db, request.project_id, current_user)
    result = StoryGuardianService.generate_story_plan(
        db=db,
        project_id=request.project_id,
        count=max(3, min(request.count, 20)),
        instruction=request.instruction,
        premise=request.premise,
    )
    if "error" in result:
        raise HTTPException(status_code=500, detail=result["error"])
    return result


# ============================================================ B. 이탈 감지
@router.post("/deviation")
async def detect_deviation(
    request: DeviationRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _verify_project(db, request.project_id, current_user)
    try:
        result = StoryGuardianService.detect_deviation(
            db=db,
            chapter_id=UUID(request.chapter_id),
            project_id=request.project_id,
        )
    except ValueError:
        raise HTTPException(status_code=400, detail="잘못된 챕터 ID")
    if "error" in result:
        raise HTTPException(status_code=400, detail=result["error"])
    return result


# ============================================================ C. 캐릭터 서사
@router.post("/character-arc")
async def generate_character_arc(
    request: CharacterArcRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _verify_project(db, request.project_id, current_user)
    try:
        result = StoryGuardianService.generate_character_arc(
            db=db,
            character_id=UUID(request.character_id),
            project_id=request.project_id,
            instruction=request.instruction,
        )
    except ValueError:
        raise HTTPException(status_code=400, detail="잘못된 캐릭터 ID")
    if "error" in result:
        raise HTTPException(status_code=400, detail=result["error"])
    return result


@router.get("/diagnose/{project_id}")
async def diagnose_characters(
    project_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _verify_project(db, project_id, current_user)
    return StoryGuardianService.diagnose_characters(db, project_id)


# ============================================================ D. 복선 추적
@router.get("/foreshadows/{project_id}")
async def get_foreshadows(
    project_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _verify_project(db, project_id, current_user)
    return StoryGuardianService.get_foreshadows(db, project_id)


@router.put("/foreshadows/{project_id}")
async def save_foreshadows(
    project_id: str,
    request: ForeshadowSaveRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _verify_project(db, project_id, current_user)
    items = [it.model_dump() for it in request.items]
    return StoryGuardianService.save_foreshadows(db, project_id, items)


@router.post("/foreshadows/scan")
async def scan_foreshadows(
    request: ForeshadowScanRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _verify_project(db, request.project_id, current_user)
    result = StoryGuardianService.scan_foreshadows(db, request.project_id)
    if "error" in result:
        raise HTTPException(status_code=400, detail=result["error"])
    return result
