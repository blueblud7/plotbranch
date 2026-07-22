"""
Chapter service
"""

from typing import Dict, List, Optional
from uuid import UUID

from sqlalchemy.orm import Session

from app.models.chapter import Chapter
from app.schemas.chapter import ChapterCreate, ChapterUpdate


class ChapterService:
    """Chapter management service"""

    @staticmethod
    def calculate_word_count(content_json: Dict) -> int:
        """Calculate word count from Tiptap JSON content"""
        word_count = 0

        def extract_text(node):
            nonlocal word_count
            if isinstance(node, dict):
                if "text" in node:
                    word_count += len(node["text"].split())
                if "content" in node:
                    for child in node["content"]:
                        extract_text(child)
            elif isinstance(node, list):
                for item in node:
                    extract_text(item)

        extract_text(content_json)
        return word_count

    @staticmethod
    def create_chapter(db: Session, chapter_create: ChapterCreate) -> Chapter:
        """Create a new chapter"""
        from app.models.branch import Branch

        # Get the branch to access its project_id
        branch = db.query(Branch).filter(Branch.id == chapter_create.branch_id).first()
        if not branch:
            raise ValueError("Branch not found")

        word_count = ChapterService.calculate_word_count(chapter_create.content_json)

        chapter = Chapter(
            branch_id=chapter_create.branch_id,
            project_id=branch.project_id,
            title=chapter_create.title,
            order_index=chapter_create.order_index or 0,
            content_json=chapter_create.content_json,
            word_count=word_count,
            outline_beats=[b.model_dump() for b in chapter_create.outline_beats] if chapter_create.outline_beats else None,
        )
        db.add(chapter)
        db.commit()
        db.refresh(chapter)
        return chapter

    @staticmethod
    def get_chapter(db: Session, chapter_id: UUID) -> Optional[Chapter]:
        """Get chapter by ID"""
        return db.query(Chapter).filter(Chapter.id == chapter_id).first()

    @staticmethod
    def get_branch_chapters(db: Session, branch_id: UUID) -> List[Chapter]:
        """Get all chapters in a branch"""
        return (
            db.query(Chapter)
            .filter(Chapter.branch_id == branch_id)
            .filter(Chapter.deleted_at.is_(None))
            .order_by(Chapter.order_index)
            .all()
        )

    @staticmethod
    def update_chapter(
        db: Session, chapter: Chapter, chapter_update: ChapterUpdate
    ) -> Chapter:
        """Update a chapter"""
        old_word_count = chapter.word_count

        if chapter_update.title is not None:
            chapter.title = chapter_update.title
        if chapter_update.content_json is not None:
            chapter.content_json = chapter_update.content_json
            chapter.word_count = ChapterService.calculate_word_count(chapter_update.content_json)
        if chapter_update.order_index is not None:
            chapter.order_index = chapter_update.order_index
        if chapter_update.scene_meta is not None:
            chapter.scene_meta = chapter_update.scene_meta
        if chapter_update.outline_beats is not None:
            chapter.outline_beats = [b.model_dump() for b in chapter_update.outline_beats]

        db.commit()
        db.refresh(chapter)

        # Auto-create snapshot if word count changed significantly
        if chapter_update.content_json is not None:
            from app.services.snapshot_service import SnapshotService
            SnapshotService.auto_create_snapshot_if_needed(
                db, chapter.id, old_word_count, chapter.word_count
            )

        return chapter

    @staticmethod
    def delete_chapter(db: Session, chapter: Chapter) -> None:
        """Soft delete a chapter"""
        from datetime import datetime

        chapter.deleted_at = datetime.utcnow()
        db.commit()
