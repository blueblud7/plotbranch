"""
AICheck Model - AI consistency check results
"""

from datetime import datetime
from uuid import uuid4

from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, String, Text, UUID
from sqlalchemy.dialects.postgresql import JSON
from sqlalchemy.orm import relationship

from app.database import Base


class AICheck(Base):
    """
    AICheck model for AI-generated consistency checks

    Attributes:
        id: Unique check identifier (UUID)
        chapter_id: Chapter being checked (FK)
        project_id: Parent project ID (FK)
        check_type: Type of check (character_consistency, world_rule_violation, etc.)
        severity: Severity level (info, warning, error)
        entity_type: Type of entity involved (character, world_rule, etc.)
        entity_id: ID of entity involved
        entity_name: Name of entity involved
        description: Check description/warning message
        context_snippet: Quoted text from chapter
        context_span: Line/paragraph location
        resolved: Whether issue has been resolved
        resolved_at: When issue was resolved
        created_at: Check creation timestamp
    """

    __tablename__ = "ai_checks"

    # Primary Key
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid4)

    # Foreign Keys
    chapter_id = Column(UUID(as_uuid=True), ForeignKey("chapters.id", ondelete="CASCADE"), nullable=False, index=True)
    project_id = Column(UUID(as_uuid=True), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False)

    # Fields
    check_type = Column(String(50), nullable=False)  # character_consistency, world_rule_violation, etc.
    severity = Column(String(20), nullable=False, default="info")  # info, warning, error
    entity_type = Column(String(50), nullable=True)  # character, world_rule, etc.
    entity_id = Column(UUID(as_uuid=True), nullable=True)
    entity_name = Column(String(255), nullable=True)

    # Content
    description = Column(Text, nullable=False)  # Warning message
    context_snippet = Column(Text, nullable=True)  # Quote from chapter (max 500 chars)
    context_span = Column(JSON, nullable=True)  # {"start": line_num, "end": line_num}

    # Resolution
    resolved = Column(Boolean, nullable=False, default=False, index=True)
    resolved_at = Column(DateTime, nullable=True)

    # Timestamps
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow, index=True)

    # Relationships
    chapter = relationship("Chapter", foreign_keys=[chapter_id])
    project = relationship("Project", foreign_keys=[project_id])

    def __repr__(self) -> str:
        return f"<AICheck(id={self.id}, chapter_id={self.chapter_id}, check_type={self.check_type})>"

    def mark_resolved(self):
        """Mark this check as resolved"""
        self.resolved = True
        self.resolved_at = datetime.utcnow()
