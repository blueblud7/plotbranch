"""
Branch Model - Git-like branches for projects
"""

from datetime import datetime
from uuid import uuid4

from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, String, Text, UUID
from sqlalchemy.orm import relationship

from app.database import Base


class Branch(Base):
    """
    Branch model for story branches (like Git)

    Attributes:
        id: Unique branch identifier (UUID)
        project_id: Parent project ID (FK)
        name: Branch name
        description: Branch description
        parent_branch_id: Parent branch ID (FK) - for branch hierarchy
        is_main: Whether this is the main branch
        word_count: Total word count in this branch
        chapter_count: Total number of chapters in this branch
        created_at: Branch creation timestamp
        updated_at: Last update timestamp
        deleted_at: Soft delete timestamp

    Relationships:
        project: Parent project
        chapters: All chapters in this branch
        parent_branch: Parent branch (if any)
    """

    __tablename__ = "branches"

    # Primary Key
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid4)

    # Foreign Keys
    project_id = Column(UUID(as_uuid=True), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    parent_branch_id = Column(UUID(as_uuid=True), ForeignKey("branches.id", ondelete="SET NULL"), nullable=True)

    # Fields
    name = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)
    is_main = Column(Boolean, nullable=False, default=False)

    # Statistics
    word_count = Column(Integer, nullable=False, default=0)
    chapter_count = Column(Integer, nullable=False, default=0)

    # Timestamps
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow, index=True)
    updated_at = Column(DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)
    deleted_at = Column(DateTime, nullable=True)

    # Relationships
    project = relationship("Project", back_populates="branches")
    chapters = relationship("Chapter", back_populates="branch", cascade="all, delete-orphan")
    parent_branch = relationship("Branch", remote_side=[id])

    def __repr__(self) -> str:
        return f"<Branch(id={self.id}, name={self.name}, is_main={self.is_main})>"

    def is_deleted(self) -> bool:
        """Check if branch is soft-deleted"""
        return self.deleted_at is not None

    def is_side_branch(self) -> bool:
        """Check if this is a side branch (not main)"""
        return not self.is_main
