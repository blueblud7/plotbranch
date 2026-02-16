"""
Project Model - PlotBranch Projects (작품)
"""

from datetime import datetime
from uuid import uuid4

from sqlalchemy import Column, DateTime, ForeignKey, Integer, String, Text, UUID
from sqlalchemy.orm import relationship

from app.database import Base


class Project(Base):
    """
    Project model representing a single story/novel

    Attributes:
        id: Unique project identifier (UUID)
        user_id: Owner's user ID (FK)
        title: Project title
        description: Project description
        genre: Story genre (fantasy, romance, etc.)
        status: Project status (draft, writing, completed)
        total_word_count: Total word count across all chapters
        chapter_count: Total number of chapters
        created_at: Project creation timestamp
        updated_at: Last update timestamp
        deleted_at: Soft delete timestamp

    Relationships:
        user: Project owner
        branches: All branches in this project
        characters: All characters for this project
        world_rules: All world rules for this project
    """

    __tablename__ = "projects"

    # Primary Key
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid4)

    # Foreign Keys
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)

    # Fields
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)
    genre = Column(String(100), nullable=True)  # fantasy, romance, etc.
    status = Column(String(50), nullable=False, default="draft")  # draft, writing, completed

    # Statistics
    total_word_count = Column(Integer, nullable=False, default=0)
    chapter_count = Column(Integer, nullable=False, default=0)

    # Timestamps
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow, index=True)
    updated_at = Column(DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)
    deleted_at = Column(DateTime, nullable=True)

    # Relationships
    user = relationship("User", back_populates="projects")
    branches = relationship("Branch", back_populates="project", cascade="all, delete-orphan")
    characters = relationship("Character", back_populates="project", cascade="all, delete-orphan")
    world_rules = relationship("WorldRule", back_populates="project", cascade="all, delete-orphan")

    def __repr__(self) -> str:
        return f"<Project(id={self.id}, title={self.title}, user_id={self.user_id})>"

    def is_deleted(self) -> bool:
        """Check if project is soft-deleted"""
        return self.deleted_at is not None
