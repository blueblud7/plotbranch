"""
Tests for business logic services
"""

import pytest
from sqlalchemy.orm import Session

from app.services.auth_service import AuthService
from app.services.chapter_service import ChapterService
from app.models.user import User


class TestAuthService:
    """Authentication service tests"""

    def test_password_hashing(self):
        """Test password hashing"""
        password = "myPassword123!"
        hashed = AuthService.hash_password(password)

        assert hashed != password
        assert AuthService.verify_password(password, hashed)

    def test_verify_password_invalid(self):
        """Test password verification with wrong password"""
        password = "myPassword123!"
        hashed = AuthService.hash_password(password)

        assert not AuthService.verify_password("wrongPassword", hashed)

    def test_create_token(self):
        """Test JWT token creation"""
        user_id = "test-user-123"
        token = AuthService.create_token(user_id)

        assert isinstance(token, str)
        assert len(token) > 0

    def test_register_user(self, db: Session):
        """Test user registration"""
        user = AuthService.register_user(
            db=db,
            email="newuser@example.com",
            name="New User",
            password="securePassword123",
        )

        assert user.email == "newuser@example.com"
        assert user.name == "New User"
        assert user.hashed_password != "securePassword123"

    def test_register_user_duplicate_email(self, db: Session):
        """Test registration with duplicate email"""
        AuthService.register_user(
            db=db,
            email="existing@example.com",
            name="User One",
            password="password123",
        )

        with pytest.raises(ValueError):
            AuthService.register_user(
                db=db,
                email="existing@example.com",
                name="User Two",
                password="password123",
            )

    def test_authenticate_user(self, db: Session):
        """Test user authentication"""
        email = "auth@example.com"
        password = "testPassword123"

        # Register user
        AuthService.register_user(db=db, email=email, name="Auth User", password=password)

        # Authenticate
        user = AuthService.authenticate_user(db=db, email=email, password=password)

        assert user is not None
        assert user.email == email

    def test_authenticate_user_wrong_password(self, db: Session):
        """Test authentication with wrong password"""
        email = "auth@example.com"
        password = "correctPassword123"

        AuthService.register_user(db=db, email=email, name="Auth User", password=password)

        user = AuthService.authenticate_user(db=db, email=email, password="wrongPassword")
        assert user is None

    def test_authenticate_user_not_found(self, db: Session):
        """Test authentication for non-existent user"""
        user = AuthService.authenticate_user(
            db=db, email="nonexistent@example.com", password="password"
        )
        assert user is None

    def test_get_user_by_email(self, db: Session):
        """Test getting user by email"""
        email = "lookup@example.com"
        AuthService.register_user(db=db, email=email, name="Lookup User", password="pass123")

        user = AuthService.get_user_by_email(db=db, email=email)

        assert user is not None
        assert user.email == email

    def test_get_user_by_email_not_found(self, db: Session):
        """Test getting non-existent user by email"""
        user = AuthService.get_user_by_email(db=db, email="notfound@example.com")
        assert user is None

    def test_get_user_by_id(self, db: Session):
        """Test getting user by ID"""
        registered_user = AuthService.register_user(
            db=db, email="byid@example.com", name="ByID User", password="pass123"
        )

        user = AuthService.get_user_by_id(db=db, user_id=registered_user.id)

        assert user is not None
        assert user.id == registered_user.id


class TestChapterService:
    """Chapter service tests"""

    def test_calculate_word_count_simple(self):
        """Test simple word count calculation"""
        content_json = {
            "type": "doc",
            "content": [
                {
                    "type": "paragraph",
                    "content": [
                        {"type": "text", "text": "Hello world test"}
                    ],
                }
            ],
        }

        count = ChapterService.calculate_word_count(content_json)
        assert count == 3

    def test_calculate_word_count_multiple_paragraphs(self):
        """Test word count with multiple paragraphs"""
        content_json = {
            "type": "doc",
            "content": [
                {
                    "type": "paragraph",
                    "content": [
                        {"type": "text", "text": "First paragraph"}
                    ],
                },
                {
                    "type": "paragraph",
                    "content": [
                        {"type": "text", "text": "Second paragraph"}
                    ],
                },
            ],
        }

        count = ChapterService.calculate_word_count(content_json)
        assert count == 4

    def test_calculate_word_count_with_formatting(self):
        """Test word count includes formatted text"""
        content_json = {
            "type": "doc",
            "content": [
                {
                    "type": "paragraph",
                    "content": [
                        {"type": "text", "text": "Bold ", "marks": [{"type": "bold"}]},
                        {"type": "text", "text": "and ", "marks": [{"type": "italic"}]},
                        {"type": "text", "text": "text"},
                    ],
                }
            ],
        }

        count = ChapterService.calculate_word_count(content_json)
        assert count == 3

    def test_calculate_word_count_empty_content(self):
        """Test word count with empty content"""
        content_json = {
            "type": "doc",
            "content": [
                {
                    "type": "paragraph",
                    "content": [],
                }
            ],
        }

        count = ChapterService.calculate_word_count(content_json)
        assert count == 0

    def test_calculate_word_count_with_headings(self):
        """Test word count includes headings"""
        content_json = {
            "type": "doc",
            "content": [
                {
                    "type": "heading",
                    "attrs": {"level": 2},
                    "content": [
                        {"type": "text", "text": "Chapter Title"}
                    ],
                },
                {
                    "type": "paragraph",
                    "content": [
                        {"type": "text", "text": "Paragraph content"}
                    ],
                },
            ],
        }

        count = ChapterService.calculate_word_count(content_json)
        assert count == 4

    def test_calculate_word_count_with_blockquote(self):
        """Test word count includes blockquotes"""
        content_json = {
            "type": "doc",
            "content": [
                {
                    "type": "blockquote",
                    "content": [
                        {
                            "type": "paragraph",
                            "content": [
                                {"type": "text", "text": "Quoted text here"}
                            ],
                        }
                    ],
                }
            ],
        }

        count = ChapterService.calculate_word_count(content_json)
        assert count == 3
