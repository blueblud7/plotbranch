"""
Chapter Model - Individual chapters in a branch
"""

from datetime import datetime
from uuid import uuid4

from sqlalchemy import Column, DateTime, ForeignKey, Integer, String, Text, UUID
from sqlalchemy.dialects.postgresql import JSON
from sqlalchemy.orm import relationship

from app.database import Base


class Chapter(Base):
    """
    Chapter model for individual chapters

    Attributes:
        id: Unique chapter identifier (UUID)
        branch_id: Parent branch ID (FK)
        project_id: Parent project ID (FK) - denormalized for faster queries
        title: Chapter title
        order_index: Order within the branch
        content_json: Tiptap ProseMirror JSON content
        plain_text: Extracted plain text for full-text search
        word_count: Word count in this chapter
        created_at: Chapter creation timestamp
        updated_at: Last update timestamp
        deleted_at: Soft delete timestamp

    Relationships:
        branch: Parent branch
        project: Parent project
        snapshots: All snapshots for this chapter
    """

    __tablename__ = "chapters"

    # Primary Key
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid4)

    # Foreign Keys
    branch_id = Column(UUID(as_uuid=True), ForeignKey("branches.id", ondelete="CASCADE"), nullable=False, index=True)
    project_id = Column(UUID(as_uuid=True), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)

    # Fields
    title = Column(String(255), nullable=False)
    order_index = Column(Integer, nullable=False)

    # Content
    content_json = Column(JSON, nullable=False, default={"type": "doc", "content": []})
    plain_text = Column(Text, nullable=True)  # For full-text search
    word_count = Column(Integer, nullable=False, default=0)

    # Timestamps
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow, index=True)
    updated_at = Column(DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)
    deleted_at = Column(DateTime, nullable=True)

    # Relationships
    branch = relationship("Branch", back_populates="chapters")
    project = relationship("Project", foreign_keys=[project_id])
    snapshots = relationship("Snapshot", back_populates="chapter", cascade="all, delete-orphan")

    def __repr__(self) -> str:
        return f"<Chapter(id={self.id}, title={self.title}, word_count={self.word_count})>"

    def is_deleted(self) -> bool:
        """Check if chapter is soft-deleted"""
        return self.deleted_at is not None
