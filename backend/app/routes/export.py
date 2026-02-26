"""
Export API - 프로젝트 챕터를 TXT로 내보내기 + 글쓰기 통계
"""

from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import PlainTextResponse, JSONResponse
from sqlalchemy.orm import Session

from app.dependencies import get_current_user, get_db
from app.models.branch import Branch
from app.models.chapter import Chapter
from app.models.project import Project
from app.models.user import User

router = APIRouter()


def _json_to_text(node, lines: list[str]) -> None:
    """TipTap JSON → 순수 텍스트 재귀 추출"""
    if isinstance(node, dict):
        t = node.get("type", "")
        if t == "hardBreak":
            lines.append("\n")
        elif "text" in node:
            lines.append(node["text"])
        if "content" in node:
            for child in node["content"]:
                _json_to_text(child, lines)
            # 블록 요소 뒤에 줄바꿈
            if t in ("paragraph", "heading", "blockquote", "listItem", "bulletList", "orderedList"):
                lines.append("\n")
    elif isinstance(node, list):
        for item in node:
            _json_to_text(item, lines)


def extract_plain_text(content_json: dict) -> str:
    lines: list[str] = []
    _json_to_text(content_json, lines)
    return "".join(lines).strip()


@router.get("/export/{project_id}")
async def export_project(
    project_id: str,
    branch_id: Optional[str] = Query(None, description="특정 브랜치만 내보내기 (없으면 메인 브랜치)"),
    format: str = Query("txt", description="내보내기 형식 (현재 txt만 지원)"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """프로젝트 챕터 전체를 TXT 파일로 내보내기"""
    project = db.query(Project).filter(
        Project.id == project_id,
        Project.deleted_at.is_(None),
    ).first()
    if not project:
        raise HTTPException(status_code=404, detail="프로젝트를 찾을 수 없습니다")
    if project.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="접근 권한이 없습니다")

    # 브랜치 선택
    if branch_id:
        branches = db.query(Branch).filter(
            Branch.id == branch_id,
            Branch.project_id == project_id,
            Branch.deleted_at.is_(None),
        ).all()
    else:
        # 메인 브랜치 우선, 없으면 첫 번째 브랜치
        branches = db.query(Branch).filter(
            Branch.project_id == project_id,
            Branch.is_main == True,
            Branch.deleted_at.is_(None),
        ).all()
        if not branches:
            branches = db.query(Branch).filter(
                Branch.project_id == project_id,
                Branch.deleted_at.is_(None),
            ).order_by(Branch.created_at).limit(1).all()

    if not branches:
        raise HTTPException(status_code=404, detail="내보낼 브랜치가 없습니다")

    # 텍스트 조립
    output: list[str] = [project.title, "=" * len(project.title), ""]

    for branch in branches:
        if len(branches) > 1:
            output.append(f"[{branch.name}]")
            output.append("")

        chapters = (
            db.query(Chapter)
            .filter(Chapter.branch_id == branch.id, Chapter.deleted_at.is_(None))
            .order_by(Chapter.order_index)
            .all()
        )

        for chapter in chapters:
            output.append(f"# {chapter.title}")
            output.append("")
            if chapter.content_json:
                text = extract_plain_text(chapter.content_json)
                if text:
                    output.append(text)
            output.append("")
            output.append("")

    full_text = "\n".join(output)
    safe_title = "".join(c for c in project.title if c.isalnum() or c in " _-")
    filename = f"{safe_title}.txt"

    return PlainTextResponse(
        content=full_text,
        headers={
            "Content-Disposition": f'attachment; filename*=UTF-8\'\'{filename}',
            "Content-Type": "text/plain; charset=utf-8",
        },
    )


@router.get("/stats/{project_id}")
async def get_project_stats(
    project_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """프로젝트 글쓰기 통계 반환"""
    project = db.query(Project).filter(
        Project.id == project_id,
        Project.deleted_at.is_(None),
    ).first()
    if not project:
        raise HTTPException(status_code=404, detail="프로젝트를 찾을 수 없습니다")
    if project.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="접근 권한이 없습니다")

    branches = db.query(Branch).filter(
        Branch.project_id == project_id,
        Branch.deleted_at.is_(None),
    ).all()

    branch_stats = []
    total_words = 0
    total_chapters = 0

    for branch in branches:
        chapters = db.query(Chapter).filter(
            Chapter.branch_id == branch.id,
            Chapter.deleted_at.is_(None),
        ).all()
        branch_words = sum(c.word_count for c in chapters)
        total_words += branch_words
        total_chapters += len(chapters)
        branch_stats.append({
            "branch_id": str(branch.id),
            "branch_name": branch.name,
            "is_main": branch.is_main,
            "chapter_count": len(chapters),
            "word_count": branch_words,
            "chapters": [
                {"id": str(c.id), "title": c.title, "word_count": c.word_count}
                for c in sorted(chapters, key=lambda x: x.order_index)
            ],
        })

    return JSONResponse(content={
        "project_id": project_id,
        "project_title": project.title,
        "branch_count": len(branches),
        "total_chapters": total_chapters,
        "total_word_count": total_words,
        "branches": branch_stats,
    })
