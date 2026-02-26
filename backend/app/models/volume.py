"""
Volume Model - Grouping layer above chapters within a branch
"""

from datetime import datetime
from uuid import uuid4

from sqlalchemy import Column, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship

from app.database import Base, GUID


class Volume(Base):
    """
    Volume model for grouping chapters (e.g., 1부, 2부, Arc 1)

    Attributes:
        id: Unique volume identifier (UUID)
        branch_id: Parent branch ID (FK)
        project_id: Parent project ID (FK) - denormalized
        title: Volume title (예: 1부, Arc 1, 서장)
        order_index: Order within the branch
        description: Volume description (optional)
        created_at, updated_at, deleted_at
    """

    __tablename__ = "volumes"

    id = Column(GUID(), primary_key=True, default=uuid4)

    branch_id = Column(GUID(), ForeignKey("branches.id", ondelete="CASCADE"), nullable=False, index=True)
    project_id = Column(GUID(), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)

    title = Column(String(255), nullable=False)
    order_index = Column(Integer, nullable=False, default=0)
    description = Column(Text, nullable=True)

    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    updated_at = Column(DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)
    deleted_at = Column(DateTime, nullable=True)

    branch = relationship("Branch", foreign_keys=[branch_id])
    chapters = relationship("Chapter", back_populates="volume", foreign_keys="Chapter.volume_id")

    def __repr__(self) -> str:
        return f"<Volume(id={self.id}, title={self.title})>"
