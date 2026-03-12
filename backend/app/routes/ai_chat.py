"""
AI Chat - Streaming chat endpoint for writing assistant
"""

import json
import logging
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse, JSONResponse
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.dependencies import get_current_user, get_db
from app.models.user import User
from app.models.world_rule import WorldRule
from app.services.ai_service import AIService

logger = logging.getLogger(__name__)

router = APIRouter()


class ChatRequest(BaseModel):
    project_id: str
    chapter_id: Optional[str] = None
    chapter_content: Optional[str] = None
    message: str
    action: Optional[str] = None  # "continue", "style_feedback", "dialogue", "scene_description", "polish", "expand", "shorten"
    temperature: Optional[float] = None  # 0.3–1.5, mapped from creativity slider (1–5)
    length: Optional[str] = None  # "short" | "medium" | "long"


class GeneratePlotRequest(BaseModel):
    project_id: str
    title: str
    genre: str
    synopsis: str
    chapter_count: int = 10


class AnalyzeStyleRequest(BaseModel):
    project_id: str


class AnalyzeReferenceRequest(BaseModel):
    project_id: str
    reference_text: str
    source_title: str


class CompareReferenceRequest(BaseModel):
    project_id: str
    reference_id: str
    user_text: str


class GenerateWorldRequest(BaseModel):
    project_id: str
    genre: str
    setting_desc: str
    keywords: str = ""
    tone: str = ""
    extra: str = ""


class SaveWorldRulesRequest(BaseModel):
    project_id: str
    generated_text: str  # Full markdown text from generation


@router.post("/api/ai/chat")
async def ai_chat_stream(
    request: ChatRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Streaming AI chat endpoint for writing assistance"""
    try:
        stream = AIService.chat_stream(
            db=db,
            project_id=request.project_id,
            chapter_id=request.chapter_id,
            chapter_content=request.chapter_content or "",
            message=request.message,
            action=request.action,
            temperature=request.temperature,
            length=request.length,
        )

        return StreamingResponse(
            stream,
            media_type="text/event-stream",
            headers={
                "Cache-Control": "no-cache",
                "Connection": "keep-alive",
                "X-Accel-Buffering": "no",
            },
        )
    except Exception as e:
        logger.error(f"AI chat error: {str(e)}")
        raise HTTPException(status_code=500, detail="AI 채팅 중 오류가 발생했습니다")


@router.post("/api/ai/generate-plot")
async def generate_plot_stream(
    request: GeneratePlotRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Streaming plot generation endpoint"""
    try:
        stream = AIService.generate_plot_stream(
            db=db,
            project_id=request.project_id,
            title=request.title,
            genre=request.genre,
            synopsis=request.synopsis,
            chapter_count=max(3, min(20, request.chapter_count)),
        )

        return StreamingResponse(
            stream,
            media_type="text/event-stream",
            headers={
                "Cache-Control": "no-cache",
                "Connection": "keep-alive",
                "X-Accel-Buffering": "no",
            },
        )
    except Exception as e:
        logger.error(f"Plot generation error: {str(e)}")
        raise HTTPException(status_code=500, detail="플롯 생성 중 오류가 발생했습니다")


@router.post("/api/ai/analyze-style")
async def analyze_style(
    request: AnalyzeStyleRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Analyze writing style from project chapters and save style profile"""
    try:
        result = AIService.analyze_style(db=db, project_id=request.project_id)
        return JSONResponse(content=result)
    except Exception as e:
        logger.error(f"Style analysis error: {str(e)}")
        raise HTTPException(status_code=500, detail="문체 분석 중 오류가 발생했습니다")


@router.post("/api/ai/analyze-reference")
async def analyze_reference(
    request: AnalyzeReferenceRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Analyze a reference text and save the analysis"""
    try:
        result = AIService.analyze_reference(
            db=db,
            project_id=request.project_id,
            reference_text=request.reference_text,
            source_title=request.source_title,
        )
        return JSONResponse(content=result)
    except Exception as e:
        logger.error(f"Reference analysis error: {str(e)}")
        raise HTTPException(status_code=500, detail="레퍼런스 분석 중 오류가 발생했습니다")


@router.post("/api/ai/compare-reference")
async def compare_reference(
    request: CompareReferenceRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Compare user text with a saved reference"""
    try:
        result = AIService.compare_with_reference(
            db=db,
            project_id=request.project_id,
            reference_id=request.reference_id,
            user_text=request.user_text,
        )
        return JSONResponse(content=result)
    except Exception as e:
        logger.error(f"Reference comparison error: {str(e)}")
        raise HTTPException(status_code=500, detail="비교 분석 중 오류가 발생했습니다")


@router.post("/api/ai/generate-world")
async def generate_world_stream(
    request: GenerateWorldRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """세계관 스트리밍 생성"""
    try:
        stream = AIService.generate_world_stream(
            project_id=request.project_id,
            genre=request.genre,
            setting_desc=request.setting_desc,
            keywords=request.keywords,
            tone=request.tone,
            extra=request.extra,
        )
        return StreamingResponse(
            stream,
            media_type="text/event-stream",
            headers={"Cache-Control": "no-cache", "Connection": "keep-alive", "X-Accel-Buffering": "no"},
        )
    except Exception as e:
        logger.error(f"World generation error: {str(e)}")
        raise HTTPException(status_code=500, detail="세계관 생성 중 오류가 발생했습니다")


# Category mapping: ## 헤더 → WorldRule.category
WORLD_CATEGORY_MAP = {
    "배경": "geography",
    "지리": "geography",
    "배경/지리": "geography",
    "사회": "society",
    "정치": "society",
    "사회/정치": "society",
    "사회/정치 체계": "society",
    "마법": "magic_system",
    "기술": "magic_system",
    "마법/기술": "magic_system",
    "마법/기술 체계": "magic_system",
    "역사": "history",
    "신화": "history",
    "역사/신화": "history",
    "문화": "culture",
    "관습": "culture",
    "문화/관습": "culture",
    "핵심 갈등": "conflict",
    "갈등": "conflict",
    "핵심 갈등/규칙": "conflict",
}


def _parse_world_sections(text: str):
    """## 헤더 기준으로 섹션 파싱 → [(category, title, content)]"""
    import re
    sections = []
    parts = re.split(r'\n##\s+', '\n' + text)
    for part in parts:
        part = part.strip()
        if not part:
            continue
        lines = part.split('\n', 1)
        header = lines[0].strip()
        content = lines[1].strip() if len(lines) > 1 else ""
        if not content:
            continue
        # Match category
        category = "general"
        for key, cat in WORLD_CATEGORY_MAP.items():
            if key in header:
                category = cat
                break
        sections.append((category, header, content))
    return sections


@router.post("/api/ai/save-world-rules")
async def save_world_rules(
    request: SaveWorldRulesRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """생성된 세계관 텍스트를 파싱해 WorldRule로 저장"""
    from datetime import datetime
    from uuid import uuid4
    from app.models.project import Project

    project = db.query(Project).filter(
        Project.id == request.project_id,
        Project.deleted_at.is_(None),
    ).first()
    if not project:
        raise HTTPException(status_code=404, detail="프로젝트를 찾을 수 없습니다")
    if project.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="접근 권한이 없습니다")

    sections = _parse_world_sections(request.generated_text)
    if not sections:
        raise HTTPException(status_code=422, detail="저장할 세계관 내용을 파싱할 수 없습니다")

    saved = []
    for category, title, rule_text in sections:
        rule = WorldRule(
            id=uuid4(),
            project_id=project.id,
            category=category,
            title=title,
            rule_text=rule_text,
        )
        db.add(rule)
        saved.append({"category": category, "title": title})

    db.commit()
    return JSONResponse(content={"saved": len(saved), "rules": saved})


@router.get("/api/ai/references/{project_id}")
async def list_references(
    project_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """List saved references for a project"""
    try:
        rules = db.query(WorldRule).filter(
            WorldRule.project_id == project_id,
            WorldRule.category == "_ai_reference",
            WorldRule.deleted_at == None,
        ).order_by(WorldRule.created_at.desc()).all()

        references = []
        for rule in rules:
            try:
                data = json.loads(rule.rule_text)
                references.append({
                    "id": str(rule.id),
                    "source_title": data.get("source_title", rule.title or ""),
                    "original_text": data.get("original_text", ""),
                    "analysis": data.get("analysis", {}),
                    "created_at": rule.created_at.isoformat() if rule.created_at else None,
                })
            except Exception:
                continue

        return JSONResponse(content=references)
    except Exception as e:
        logger.error(f"List references error: {str(e)}")
        raise HTTPException(status_code=500, detail="레퍼런스 목록 조회 중 오류가 발생했습니다")


@router.delete("/api/ai/references/{reference_id}")
async def delete_reference(
    reference_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Delete a saved reference"""
    try:
        from datetime import datetime
        rule = db.query(WorldRule).filter(
            WorldRule.id == reference_id,
            WorldRule.category == "_ai_reference",
            WorldRule.deleted_at == None,
        ).first()

        if not rule:
            raise HTTPException(status_code=404, detail="레퍼런스를 찾을 수 없습니다")

        rule.deleted_at = datetime.utcnow()
        db.commit()
        return JSONResponse(content={"message": "삭제되었습니다"})
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Delete reference error: {str(e)}")
        raise HTTPException(status_code=500, detail="레퍼런스 삭제 중 오류가 발생했습니다")


# ─── 심층 일관성 검증 + 스토리 진행 추적 ────────────────────────────────────

class DeepCheckRequest(BaseModel):
    project_id: str
    chapter_id: str


class DigestRequest(BaseModel):
    project_id: str
    chapter_id: str


class ArcSummaryRequest(BaseModel):
    project_id: str
    focus: str = "both"  # "characters" | "plot" | "both"


@router.post("/api/ai/deep-check")
async def deep_check_chapter(
    request: DeepCheckRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """말투·성격·플롯 연속성·문체 심층 검증"""
    from uuid import UUID
    from app.models.project import Project

    project = db.query(Project).filter(
        Project.id == request.project_id,
        Project.deleted_at.is_(None),
    ).first()
    if not project:
        raise HTTPException(status_code=404, detail="프로젝트를 찾을 수 없습니다")
    if project.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="접근 권한이 없습니다")

    try:
        result = AIService.deep_check_chapter(
            db=db,
            chapter_id=UUID(request.chapter_id),
            project_id=request.project_id,
        )
        if "error" in result:
            raise HTTPException(status_code=400, detail=result["error"])
        return JSONResponse(content=result)
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Deep check error: {str(e)}")
        raise HTTPException(status_code=500, detail="심층 검증 중 오류가 발생했습니다")


@router.post("/api/ai/generate-digest")
async def generate_digest(
    request: DigestRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """챕터 다이제스트 생성 (요약·캐릭터 변화·플롯 이벤트)"""
    from uuid import UUID
    from app.models.project import Project

    project = db.query(Project).filter(
        Project.id == request.project_id,
        Project.deleted_at.is_(None),
    ).first()
    if not project:
        raise HTTPException(status_code=404, detail="프로젝트를 찾을 수 없습니다")
    if project.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="접근 권한이 없습니다")

    try:
        result = AIService.generate_chapter_digest(
            db=db,
            chapter_id=UUID(request.chapter_id),
            project_id=request.project_id,
        )
        if "error" in result:
            raise HTTPException(status_code=400, detail=result["error"])
        return JSONResponse(content=result)
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Digest error: {str(e)}")
        raise HTTPException(status_code=500, detail="다이제스트 생성 중 오류가 발생했습니다")


@router.get("/api/ai/progression/{project_id}")
async def get_progression(
    project_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """프로젝트 스토리 진행 타임라인 반환"""
    from app.models.project import Project

    project = db.query(Project).filter(
        Project.id == project_id,
        Project.deleted_at.is_(None),
    ).first()
    if not project:
        raise HTTPException(status_code=404, detail="프로젝트를 찾을 수 없습니다")
    if project.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="접근 권한이 없습니다")

    digests = AIService.get_progression(db=db, project_id=project_id)
    return JSONResponse(content={"digests": digests})


@router.post("/api/ai/arc-summary")
async def arc_summary_stream(
    request: ArcSummaryRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """캐릭터 아크·플롯 변화 스트리밍 요약"""
    from app.models.project import Project

    project = db.query(Project).filter(
        Project.id == request.project_id,
        Project.deleted_at.is_(None),
    ).first()
    if not project:
        raise HTTPException(status_code=404, detail="프로젝트를 찾을 수 없습니다")
    if project.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="접근 권한이 없습니다")

    stream = AIService.generate_arc_summary_stream(
        db=db,
        project_id=request.project_id,
        focus=request.focus,
    )
    return StreamingResponse(
        stream,
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "Connection": "keep-alive", "X-Accel-Buffering": "no"},
    )
