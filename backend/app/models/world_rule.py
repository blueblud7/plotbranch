"""
WorldRule Model - World building rules and settings
"""

from datetime import datetime
from uuid import uuid4

from sqlalchemy import Column, DateTime, ForeignKey, String, Text, UUID
from sqlalchemy.dialects.postgresql import VECTOR
from sqlalchemy.orm import relationship

from app.database import Base


class WorldRule(Base):
    """
    WorldRule model for world building rules

    Attributes:
        id: Unique rule identifier (UUID)
        project_id: Parent project ID (FK)
        category: Rule category (magic_system, geography, history, etc.)
        title: Rule title
        rule_text: Rule description
        embedding: Vector embedding for similarity search
        created_at: Creation timestamp
        updated_at: Last update timestamp
        deleted_at: Soft delete timestamp
    """

    __tablename__ = "world_rules"

    # Primary Key
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid4)

    # Foreign Keys
    project_id = Column(UUID(as_uuid=True), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)

    # Fields
    category = Column(String(50), nullable=False)  # magic_system, geography, history, etc.
    title = Column(String(255), nullable=True)
    rule_text = Column(Text, nullable=False)
    embedding = Column(VECTOR(1536), nullable=True)  # Claude embeddings

    # Timestamps
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    updated_at = Column(DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)
    deleted_at = Column(DateTime, nullable=True)

    # Relationships
    project = relationship("Project", foreign_keys=[project_id])

    def __repr__(self) -> str:
        return f"<WorldRule(id={self.id}, category={self.category}, project_id={self.project_id})>"

    def is_deleted(self) -> bool:
        """Check if rule is soft-deleted"""
        return self.deleted_at is not None
