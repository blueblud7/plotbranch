"""
User Model - PlotBranch Users
"""

from datetime import datetime
from uuid import uuid4

from sqlalchemy import Boolean, Column, DateTime, String, UUID
from sqlalchemy.orm import relationship

from app.database import Base


class User(Base):
    """
    User model for authentication and account management

    Attributes:
        id: Unique user identifier (UUID)
        email: User email address (unique)
        name: User display name
        hashed_password: Bcrypt hashed password
        plan: Subscription plan (free, pro, studio)
        is_active: Whether user account is active
        created_at: Account creation timestamp
        updated_at: Last update timestamp
        deleted_at: Soft delete timestamp

    Relationships:
        projects: User's projects
    """

    __tablename__ = "users"

    # Primary Key
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid4)

    # Fields
    email = Column(String(255), unique=True, nullable=False, index=True)
    name = Column(String(255), nullable=False)
    hashed_password = Column(String(255), nullable=False)
    plan = Column(String(50), nullable=False, default="free")  # free, pro, studio
    is_active = Column(Boolean, nullable=False, default=True)

    # Timestamps
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    updated_at = Column(DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)
    deleted_at = Column(DateTime, nullable=True)

    # Relationships
    projects = relationship("Project", back_populates="user", cascade="all, delete-orphan")

    def __repr__(self) -> str:
        return f"<User(id={self.id}, email={self.email}, name={self.name}, plan={self.plan})>"

    def is_deleted(self) -> bool:
        """Check if user is soft-deleted"""
        return self.deleted_at is not None
