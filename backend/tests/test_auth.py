"""
Tests for authentication endpoints
"""

import pytest
from fastapi.testclient import TestClient


class TestAuthSignup:
    """User signup endpoint tests"""

    def test_signup_success(self, client: TestClient, test_user_data: dict):
        """Test successful user signup"""
        response = client.post("/api/auth/signup", json=test_user_data)

        assert response.status_code == 201
        data = response.json()
        assert data["email"] == test_user_data["email"]
        assert data["name"] == test_user_data["name"]
        assert "id" in data

    def test_signup_duplicate_email(
        self, client: TestClient, test_user_data: dict
    ):
        """Test signup with duplicate email"""
        # First signup
        response = client.post("/api/auth/signup", json=test_user_data)
        assert response.status_code == 201

        # Try duplicate email
        response = client.post("/api/auth/signup", json=test_user_data)
        assert response.status_code == 400

    def test_signup_missing_fields(self, client: TestClient):
        """Test signup with missing required fields"""
        response = client.post(
            "/api/auth/signup",
            json={"email": "test@example.com"},
        )
        assert response.status_code == 422  # Validation error

    def test_signup_invalid_email(self, client: TestClient):
        """Test signup with invalid email"""
        response = client.post(
            "/api/auth/signup",
            json={
                "email": "invalid-email",
                "name": "Test User",
                "password": "testpass123",
            },
        )
        assert response.status_code == 422

    def test_signup_short_password(self, client: TestClient):
        """Test signup with password that's too short"""
        response = client.post(
            "/api/auth/signup",
            json={
                "email": "test@example.com",
                "name": "Test User",
                "password": "short",
            },
        )
        assert response.status_code == 422


class TestAuthLogin:
    """User login endpoint tests"""

    def test_login_success(self, client: TestClient, test_user_data: dict):
        """Test successful login"""
        # First signup
        client.post("/api/auth/signup", json=test_user_data)

        # Then login
        response = client.post(
            "/api/auth/login",
            json={
                "email": test_user_data["email"],
                "password": test_user_data["password"],
            },
        )

        assert response.status_code == 200
        data = response.json()
        assert "access_token" in data
        assert data["token_type"] == "bearer"
        assert "user" in data

    def test_login_invalid_email(self, client: TestClient):
        """Test login with non-existent email"""
        response = client.post(
            "/api/auth/login",
            json={"email": "nonexistent@example.com", "password": "password123"},
        )

        assert response.status_code == 401

    def test_login_invalid_password(self, client: TestClient, test_user_data: dict):
        """Test login with wrong password"""
        # First signup
        client.post("/api/auth/signup", json=test_user_data)

        # Try login with wrong password
        response = client.post(
            "/api/auth/login",
            json={
                "email": test_user_data["email"],
                "password": "wrongpassword",
            },
        )

        assert response.status_code == 401

    def test_login_missing_fields(self, client: TestClient):
        """Test login with missing fields"""
        response = client.post(
            "/api/auth/login",
            json={"email": "test@example.com"},
        )
        assert response.status_code == 422


class TestAuthMe:
    """Get current user endpoint tests"""

    def test_get_current_user_success(
        self, authenticated_client: TestClient, test_user_data: dict
    ):
        """Test getting current user info"""
        response = authenticated_client.get("/api/auth/me")

        assert response.status_code == 200
        data = response.json()
        assert data["email"] == test_user_data["email"]
        assert data["name"] == test_user_data["name"]

    def test_get_current_user_without_auth(self, client: TestClient):
        """Test getting current user without authentication"""
        response = client.get("/api/auth/me")

        assert response.status_code == 403

    def test_get_current_user_invalid_token(self, client: TestClient):
        """Test getting current user with invalid token"""
        client.headers["Authorization"] = "Bearer invalid-token"
        response = client.get("/api/auth/me")

        assert response.status_code == 403
