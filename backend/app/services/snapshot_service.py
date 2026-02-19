"""
Snapshot service
"""

from typing import List, Optional
from uuid import UUID

from sqlalchemy.orm import Session

from app.models.snapshot import Snapshot
from app.models.chapter import Chapter
from app.schemas.snapshot import SnapshotCreate


class SnapshotService:
    """Snapshot management service"""

    @staticmethod
    def create_snapshot(
        db: Session, chapter_id: UUID, trigger_type: str, metadata: Optional[dict] = None
    ) -> Snapshot:
        """Create a new snapshot from current chapter state"""
        chapter = db.query(Chapter).filter(Chapter.id == chapter_id).first()
        if not chapter:
            raise ValueError("Chapter not found")

        snapshot = Snapshot(
            chapter_id=chapter.id,
            branch_id=chapter.branch_id,
            project_id=chapter.project_id,
            trigger_type=trigger_type,
            content_json=chapter.content_json,
            word_count=chapter.word_count,
            snapshot_metadata=metadata or {},
        )
        db.add(snapshot)
        db.commit()
        db.refresh(snapshot)
        return snapshot

    @staticmethod
    def get_snapshot(db: Session, snapshot_id: UUID) -> Optional[Snapshot]:
        """Get snapshot by ID"""
        return db.query(Snapshot).filter(Snapshot.id == snapshot_id).first()

    @staticmethod
    def get_chapter_snapshots(db: Session, chapter_id: UUID) -> List[Snapshot]:
        """Get all snapshots for a chapter, ordered by creation time (newest first)"""
        return (
            db.query(Snapshot)
            .filter(Snapshot.chapter_id == chapter_id)
            .order_by(Snapshot.created_at.desc())
            .all()
        )

    @staticmethod
    def restore_snapshot(db: Session, snapshot_id: UUID) -> Chapter:
        """Restore chapter to a previous snapshot state"""
        snapshot = db.query(Snapshot).filter(Snapshot.id == snapshot_id).first()
        if not snapshot:
            raise ValueError("Snapshot not found")

        chapter = db.query(Chapter).filter(Chapter.id == snapshot.chapter_id).first()
        if not chapter:
            raise ValueError("Chapter not found")

        # Create a backup snapshot before restoring
        SnapshotService.create_snapshot(
            db,
            chapter.id,
            "backup_before_restore",
            {"restored_from": str(snapshot_id)},
        )

        # Restore content and recalculate word count
        from app.services.chapter_service import ChapterService

        chapter.content_json = snapshot.content_json
        chapter.word_count = snapshot.word_count or ChapterService.calculate_word_count(
            snapshot.content_json
        )

        db.commit()
        db.refresh(chapter)
        return chapter

    @staticmethod
    def auto_create_snapshot_if_needed(
        db: Session, chapter_id: UUID, old_word_count: int, new_word_count: int
    ) -> Optional[Snapshot]:
        """Create a snapshot if word count changed by 500+ words"""
        word_count_diff = abs(new_word_count - old_word_count)

        if word_count_diff >= 500:
            return SnapshotService.create_snapshot(
                db,
                chapter_id,
                "auto_wordcount",
                {
                    "old_word_count": old_word_count,
                    "new_word_count": new_word_count,
                    "difference": word_count_diff,
                },
            )

        return None
