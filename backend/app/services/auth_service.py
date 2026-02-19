"""
Authentication service
"""

from datetime import timedelta
from typing import Optional
from uuid import UUID

from sqlalchemy.orm import Session

from app.models.user import User
from app.schemas.user import TokenResponse, UserCreate, UserResponse
from app.security import create_access_token, hash_password, verify_password


class AuthService:
    """Authentication and user management service"""

    @staticmethod
    def register_user(db: Session, user_create: UserCreate) -> User:
        """
        Register a new user

        Args:
            db: Database session
            user_create: User creation schema

        Returns:
            Created user

        Raises:
            ValueError: If email already exists
        """
        # Check if user already exists
        existing_user = db.query(User).filter(User.email == user_create.email).first()
        if existing_user:
            raise ValueError(f"Email {user_create.email} already registered")

        # Create new user
        user = User(
            email=user_create.email,
            name=user_create.name,
            hashed_password=hash_password(user_create.password),
        )
        db.add(user)
        db.commit()
        db.refresh(user)
        return user

    @staticmethod
    def authenticate_user(
        db: Session, email: str, password: str
    ) -> Optional[User]:
        """
        Authenticate user by email and password

        Args:
            db: Database session
            email: User email
            password: User password

        Returns:
            User if authentication successful, None otherwise
        """
        user = db.query(User).filter(User.email == email).first()
        if not user:
            return None
        if not verify_password(password, user.hashed_password):
            return None
        return user

    @staticmethod
    def get_user_by_id(db: Session, user_id: UUID) -> Optional[User]:
        """Get user by ID"""
        return db.query(User).filter(User.id == user_id).first()

    @staticmethod
    def get_user_by_email(db: Session, email: str) -> Optional[User]:
        """Get user by email"""
        return db.query(User).filter(User.email == email).first()

    @staticmethod
    def create_token(user: User) -> TokenResponse:
        """
        Create JWT token for user

        Args:
            user: User object

        Returns:
            TokenResponse with access token and user data
        """
        access_token_expires = timedelta(
            minutes=30  # Default 30 minutes
        )
        access_token = create_access_token(
            data={"sub": str(user.id)},
            expires_delta=access_token_expires,
        )
        return TokenResponse(
            access_token=access_token,
            token_type="bearer",
            user=UserResponse.model_validate(user),
        )
