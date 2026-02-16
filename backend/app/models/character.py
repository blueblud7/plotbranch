"""
Character Model - Character settings/profiles
"""

from datetime import datetime
from uuid import uuid4

from sqlalchemy import Column, DateTime, ForeignKey, String, Text
from sqlalchemy.dialects.postgresql import JSON
from sqlalchemy.orm import relationship

from app.database import Base, GUID


class Character(Base):
    """
    Character model for character profiles

    Attributes:
        id: Unique character identifier (UUID)
        project_id: Parent project ID (FK)
        name: Character name
        aliases: Alternative names (comma-separated)
        profile_json: Character profile data (appearance, personality, etc.)
        embedding: Vector embedding for similarity search
        created_at: Creation timestamp
        updated_at: Last update timestamp
        deleted_at: Soft delete timestamp
    """

    __tablename__ = "characters"

    # Primary Key
    id = Column(GUID(), primary_key=True, default=uuid4)

    # Foreign Keys
    project_id = Column(GUID(), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)

    # Fields
    name = Column(String(255), nullable=False)
    aliases = Column(String(1024), nullable=True)  # Comma-separated aliases

    # Profile data
    profile_json = Column(JSON, nullable=False, default={})
    embedding = Column(Text, nullable=True)  # Claude embeddings (stored as JSON string for SQLite compatibility)

    # Timestamps
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    updated_at = Column(DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)
    deleted_at = Column(DateTime, nullable=True)

    # Relationships
    project = relationship("Project", foreign_keys=[project_id])

    def __repr__(self) -> str:
        return f"<Character(id={self.id}, name={self.name}, project_id={self.project_id})>"

    def is_deleted(self) -> bool:
        """Check if character is soft-deleted"""
        return self.deleted_at is not None
