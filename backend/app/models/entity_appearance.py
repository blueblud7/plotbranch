"""
EntityAppearance Model - Track entity mentions in chapters
"""

from datetime import datetime
from uuid import uuid4

from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, String, Text, UUID
from sqlalchemy.orm import relationship

from app.database import Base


class EntityAppearance(Base):
    """
    EntityAppearance model for tracking when entities appear in chapters

    Attributes:
        id: Unique appearance identifier (UUID)
        project_id: Parent project ID (FK)
        chapter_id: Chapter where entity appears (FK)
        entity_type: Type of entity (character, location, item, organization)
        entity_id: ID of entity (if linked to existing entity)
        entity_name: Name of entity
        is_first_appearance: Whether this is first appearance
        paragraph_index: Paragraph index in chapter
        context_snippet: Quote from chapter (max 300 chars)
        created_at: Creation timestamp
    """

    __tablename__ = "entity_appearances"

    # Primary Key
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid4)

    # Foreign Keys
    project_id = Column(UUID(as_uuid=True), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    chapter_id = Column(UUID(as_uuid=True), ForeignKey("chapters.id", ondelete="CASCADE"), nullable=False, index=True)

    # Fields
    entity_type = Column(String(50), nullable=False)  # character, location, item, organization
    entity_id = Column(UUID(as_uuid=True), nullable=True)  # Linked to Character.id or Location.id
    entity_name = Column(String(255), nullable=False)

    # Metadata
    is_first_appearance = Column(Boolean, nullable=True)
    paragraph_index = Column(Integer, nullable=True)
    context_snippet = Column(Text, nullable=True)  # Quote (max 300 chars)

    # Timestamps
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow, index=True)

    # Relationships
    chapter = relationship("Chapter", foreign_keys=[chapter_id])
    project = relationship("Project", foreign_keys=[project_id])

    def __repr__(self) -> str:
        return f"<EntityAppearance(id={self.id}, entity_type={self.entity_type}, entity_name={self.entity_name})>"
