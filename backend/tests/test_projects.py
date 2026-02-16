"""
Tests for projects endpoints
"""

import pytest
from fastapi.testclient import TestClient


class TestProjectsCRUD:
    """Project CRUD endpoint tests"""

    def test_create_project_success(
        self, authenticated_client: TestClient, test_project_data: dict
    ):
        """Test successful project creation"""
        response = authenticated_client.post("/api/projects", json=test_project_data)

        assert response.status_code == 201
        data = response.json()
        assert data["title"] == test_project_data["title"]
        assert data["description"] == test_project_data["description"]
        assert data["genre"] == test_project_data["genre"]
        assert "id" in data
        assert "user_id" in data

    def test_create_project_without_auth(
        self, client: TestClient, test_project_data: dict
    ):
        """Test project creation without authentication"""
        response = client.post("/api/projects", json=test_project_data)

        assert response.status_code == 403

    def test_list_projects(
        self, authenticated_client: TestClient, test_project_data: dict
    ):
        """Test listing projects"""
        # Create a project first
        authenticated_client.post("/api/projects", json=test_project_data)

        # List projects
        response = authenticated_client.get("/api/projects")

        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        assert len(data) > 0
        assert data[0]["title"] == test_project_data["title"]

    def test_list_projects_empty(self, authenticated_client: TestClient):
        """Test listing projects when none exist"""
        response = authenticated_client.get("/api/projects")

        assert response.status_code == 200
        data = response.json()
        assert data == []

    def test_list_projects_without_auth(self, client: TestClient):
        """Test listing projects without authentication"""
        response = client.get("/api/projects")

        assert response.status_code == 403

    def test_get_project(
        self, authenticated_client: TestClient, test_project_data: dict
    ):
        """Test getting single project"""
        # Create a project
        create_response = authenticated_client.post("/api/projects", json=test_project_data)
        project_id = create_response.json()["id"]

        # Get the project
        response = authenticated_client.get(f"/api/projects/{project_id}")

        assert response.status_code == 200
        data = response.json()
        assert data["id"] == project_id
        assert data["title"] == test_project_data["title"]

    def test_get_nonexistent_project(self, authenticated_client: TestClient):
        """Test getting non-existent project"""
        response = authenticated_client.get("/api/projects/nonexistent-id")

        assert response.status_code == 404

    def test_update_project(
        self, authenticated_client: TestClient, test_project_data: dict
    ):
        """Test updating project"""
        # Create a project
        create_response = authenticated_client.post("/api/projects", json=test_project_data)
        project_id = create_response.json()["id"]

        # Update the project
        updated_data = {
            "title": "Updated Title",
            "description": "Updated description",
            "status": "in_progress",
        }
        response = authenticated_client.put(
            f"/api/projects/{project_id}", json=updated_data
        )

        assert response.status_code == 200
        data = response.json()
        assert data["title"] == updated_data["title"]
        assert data["description"] == updated_data["description"]

    def test_delete_project(
        self, authenticated_client: TestClient, test_project_data: dict
    ):
        """Test deleting project (soft delete)"""
        # Create a project
        create_response = authenticated_client.post("/api/projects", json=test_project_data)
        project_id = create_response.json()["id"]

        # Delete the project
        response = authenticated_client.delete(f"/api/projects/{project_id}")

        assert response.status_code == 204

        # Verify it's deleted (soft delete)
        response = authenticated_client.get(f"/api/projects/{project_id}")
        assert response.status_code == 404

    def test_project_isolation(
        self, client: TestClient, test_user_data: dict, test_project_data: dict
    ):
        """Test that projects are isolated by user"""
        # Create first user and project
        user1_data = test_user_data.copy()
        user1_data["email"] = "user1@example.com"

        client.post("/api/auth/signup", json=user1_data)
        login_response = client.post(
            "/api/auth/login",
            json={"email": user1_data["email"], "password": user1_data["password"]},
        )
        user1_token = login_response.json()["access_token"]

        client.headers["Authorization"] = f"Bearer {user1_token}"
        create_response = client.post("/api/projects", json=test_project_data)
        user1_project_id = create_response.json()["id"]

        # Create second user
        user2_data = test_user_data.copy()
        user2_data["email"] = "user2@example.com"
        client.post("/api/auth/signup", json=user2_data)
        login_response = client.post(
            "/api/auth/login",
            json={"email": user2_data["email"], "password": user2_data["password"]},
        )
        user2_token = login_response.json()["access_token"]

        # Try to access user1's project with user2
        client.headers["Authorization"] = f"Bearer {user2_token}"
        response = client.get(f"/api/projects/{user1_project_id}")

        assert response.status_code == 404  # Should not find it
