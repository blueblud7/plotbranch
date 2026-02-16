"""
Snapshot Model - Chapter snapshots and version history
"""

from datetime import datetime
from uuid import uuid4

from sqlalchemy import Column, DateTime, ForeignKey, Integer, String, UUID
from sqlalchemy.dialects.postgresql import JSON
from sqlalchemy.orm import relationship

from app.database import Base


class Snapshot(Base):
    """
    Snapshot model for chapter versions

    Attributes:
        id: Unique snapshot identifier (UUID)
        chapter_id: Parent chapter ID (FK)
        branch_id: Parent branch ID (FK)
        project_id: Parent project ID (FK)
        trigger_type: How snapshot was created (auto_wordcount, auto_event, manual, branch_point)
        content_json: Chapter content at snapshot time
        word_count: Word count at snapshot time
        metadata: Additional metadata
        created_at: Snapshot creation timestamp
    """

    __tablename__ = "snapshots"

    # Primary Key
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid4)

    # Foreign Keys
    chapter_id = Column(UUID(as_uuid=True), ForeignKey("chapters.id", ondelete="CASCADE"), nullable=False, index=True)
    branch_id = Column(UUID(as_uuid=True), ForeignKey("branches.id", ondelete="CASCADE"), nullable=False)
    project_id = Column(UUID(as_uuid=True), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False)

    # Fields
    trigger_type = Column(String(50), nullable=False)  # auto_wordcount, auto_event, manual, branch_point
    content_json = Column(JSON, nullable=False)
    word_count = Column(Integer, nullable=True)
    metadata = Column(JSON, nullable=False, default={})

    # Timestamps
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow, index=True)

    # Relationships
    chapter = relationship("Chapter", back_populates="snapshots")
    branch = relationship("Branch", foreign_keys=[branch_id])
    project = relationship("Project", foreign_keys=[project_id])

    def __repr__(self) -> str:
        return f"<Snapshot(id={self.id}, chapter_id={self.chapter_id}, trigger_type={self.trigger_type})>"
