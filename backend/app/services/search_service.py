"""
Search Service - Full-text search across project resources
"""

from typing import List, Optional
from uuid import UUID

from sqlalchemy.orm import Session

from app.models.branch import Branch
from app.models.chapter import Chapter
from app.models.character import Character
from app.models.world_rule import WorldRule
from app.schemas.search import SearchResultItem


SNIPPET_RADIUS = 50  # characters on each side of match


def _make_preview(text: Optional[str], query: str) -> Optional[str]:
    """검색어 주변 텍스트 스니펫 추출"""
    if not text:
        return None
    lower_text = text.lower()
    lower_query = query.lower()
    idx = lower_text.find(lower_query)
    if idx == -1:
        return text[:100] if len(text) > 100 else text
    start = max(0, idx - SNIPPET_RADIUS)
    end = min(len(text), idx + len(query) + SNIPPET_RADIUS)
    snippet = text[start:end]
    if start > 0:
        snippet = "..." + snippet
    if end < len(text):
        snippet = snippet + "..."
    return snippet


def search_project(
    db: Session,
    project_id: UUID,
    query: str,
    types: Optional[List[str]] = None,
) -> List[SearchResultItem]:
    results: List[SearchResultItem] = []
    q = query.strip()
    pattern = f"%{q}%"

    search_types = set(types) if types else {"chapter", "character", "world_rule", "branch"}

    # Chapters
    if "chapter" in search_types:
        chapters = (
            db.query(Chapter)
            .filter(
                Chapter.project_id == project_id,
                Chapter.deleted_at.is_(None),
                (Chapter.title.ilike(pattern)) | (Chapter.plain_text.ilike(pattern)),
            )
            .all()
        )
        for ch in chapters:
            preview = _make_preview(ch.plain_text, q)
            results.append(
                SearchResultItem(
                    id=ch.id,
                    type="chapter",
                    title=ch.title,
                    preview=preview,
                    metadata={"branch_id": str(ch.branch_id)},
                )
            )

    # Characters
    if "character" in search_types:
        characters = (
            db.query(Character)
            .filter(
                Character.project_id == project_id,
                Character.deleted_at.is_(None),
                (Character.name.ilike(pattern)) | (Character.aliases.ilike(pattern)),
            )
            .all()
        )
        for char in characters:
            results.append(
                SearchResultItem(
                    id=char.id,
                    type="character",
                    title=char.name,
                    preview=char.aliases if char.aliases else None,
                    metadata={},
                )
            )

    # World Rules
    if "world_rule" in search_types:
        world_rules = (
            db.query(WorldRule)
            .filter(
                WorldRule.project_id == project_id,
                WorldRule.deleted_at.is_(None),
                (WorldRule.title.ilike(pattern)) | (WorldRule.rule_text.ilike(pattern)),
            )
            .all()
        )
        for wr in world_rules:
            preview = _make_preview(wr.rule_text, q)
            results.append(
                SearchResultItem(
                    id=wr.id,
                    type="world_rule",
                    title=wr.title or wr.category,
                    preview=preview,
                    metadata={"category": wr.category},
                )
            )

    # Branches
    if "branch" in search_types:
        branches = (
            db.query(Branch)
            .filter(
                Branch.project_id == project_id,
                Branch.deleted_at.is_(None),
                (Branch.name.ilike(pattern)) | (Branch.description.ilike(pattern)),
            )
            .all()
        )
        for br in branches:
            results.append(
                SearchResultItem(
                    id=br.id,
                    type="branch",
                    title=br.name,
                    preview=br.description,
                    metadata={"is_main": br.is_main},
                )
            )

    return results
