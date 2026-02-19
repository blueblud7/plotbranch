"""
Test configuration and fixtures
"""

import os
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, Session
from fastapi.testclient import TestClient
import pytest

from app.main import app
from app.database import Base, get_db
from app.config import settings

# Use in-memory SQLite for tests
TEST_SQLALCHEMY_DATABASE_URL = "sqlite:///:memory:"

engine = create_engine(
    TEST_SQLALCHEMY_DATABASE_URL, connect_args={"check_same_thread": False}
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


@pytest.fixture(scope="function")
def db() -> Session:
    """Create a fresh database for each test"""
    Base.metadata.create_all(bind=engine)
    session = TestingSessionLocal()

    # Override the get_db dependency
    def override_get_db():
        try:
            yield session
        finally:
            session.close()

    app.dependency_overrides[get_db] = override_get_db

    yield session

    # Cleanup
    Base.metadata.drop_all(bind=engine)
    app.dependency_overrides.clear()


@pytest.fixture(scope="function")
def client(db: Session) -> TestClient:
    """Create a test client with database session"""
    return TestClient(app)


@pytest.fixture
def test_user_data():
    """Test user credentials"""
    return {
        "email": "test@example.com",
        "name": "Test User",
        "password": "testpass123",
    }


@pytest.fixture
def test_project_data():
    """Test project data"""
    return {
        "title": "Test Project",
        "description": "A test story project",
        "genre": "Fantasy",
    }


@pytest.fixture
def test_branch_data():
    """Test branch data"""
    return {
        "name": "Main Branch",
        "description": "Main story branch",
    }


@pytest.fixture
def test_chapter_data():
    """Test chapter data"""
    return {
        "title": "Chapter 1: Beginning",
        "content_json": {
            "type": "doc",
            "content": [
                {
                    "type": "paragraph",
                    "content": [
                        {"type": "text", "text": "Once upon a time in a land far away..."}
                    ],
                }
            ],
        },
    }


@pytest.fixture
def authenticated_client(client: TestClient, test_user_data: dict):
    """Create a test client with authenticated user"""
    # Register user
    response = client.post("/api/auth/signup", json=test_user_data)
    assert response.status_code == 201

    # Login
    response = client.post(
        "/api/auth/login",
        json={"email": test_user_data["email"], "password": test_user_data["password"]},
    )
    assert response.status_code == 200
    token = response.json()["access_token"]

    # Set authorization header
    client.headers["Authorization"] = f"Bearer {token}"
    return client
