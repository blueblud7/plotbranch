"""
AI Check service
"""

from datetime import datetime
from typing import List, Optional
from uuid import UUID

from sqlalchemy.orm import Session

from app.models.ai_check import AICheck


class AICheckService:
    """AI Check management service"""

    @staticmethod
    def get_chapter_checks(
        db: Session, chapter_id: UUID, include_resolved: bool = False
    ) -> List[AICheck]:
        """Get all AI checks for a chapter"""
        query = db.query(AICheck).filter(AICheck.chapter_id == chapter_id)

        if not include_resolved:
            query = query.filter(AICheck.resolved == False)

        return query.order_by(AICheck.created_at.desc()).all()

    @staticmethod
    def get_check(db: Session, check_id: UUID) -> Optional[AICheck]:
        """Get an AI check by ID"""
        return db.query(AICheck).filter(AICheck.id == check_id).first()

    @staticmethod
    def mark_check_resolved(db: Session, check: AICheck) -> AICheck:
        """Mark an AI check as resolved"""
        check.mark_resolved()
        db.commit()
        db.refresh(check)
        return check
