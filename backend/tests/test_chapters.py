"""
Tests for chapters endpoints
"""

import pytest
from fastapi.testclient import TestClient


class TestChaptersCRUD:
    """Chapter CRUD endpoint tests"""

    @pytest.fixture
    def project_with_branch(self, authenticated_client: TestClient, test_project_data: dict):
        """Create a project and branch for testing"""
        # Create project
        project_response = authenticated_client.post("/api/projects", json=test_project_data)
        project_id = project_response.json()["id"]

        # Create branch (simplified - assuming default branch is created)
        # TODO: Once branches endpoint is created, replace this
        return project_id

    def test_create_chapter_success(
        self,
        authenticated_client: TestClient,
        project_with_branch: str,
        test_chapter_data: dict,
    ):
        """Test successful chapter creation"""
        # For now, we'll skip this test as it requires branch ID
        # This will be fully implemented once branches endpoint is ready
        pytest.skip("Requires branch endpoint")

    def test_get_chapter_without_auth(self, client: TestClient):
        """Test getting chapter without authentication"""
        response = client.get("/api/chapters/some-id")

        assert response.status_code == 403

    def test_update_chapter_without_auth(self, client: TestClient, test_chapter_data: dict):
        """Test updating chapter without authentication"""
        response = client.put("/api/chapters/some-id", json=test_chapter_data)

        assert response.status_code == 403

    def test_delete_chapter_without_auth(self, client: TestClient):
        """Test deleting chapter without authentication"""
        response = client.delete("/api/chapters/some-id")

        assert response.status_code == 403


class TestChapterWordCount:
    """Chapter word count calculation tests"""

    def test_word_count_from_json(self):
        """Test word count calculation from Tiptap JSON"""
        from app.services.chapter_service import ChapterService

        content_json = {
            "type": "doc",
            "content": [
                {
                    "type": "paragraph",
                    "content": [
                        {"type": "text", "text": "Once upon a time in a land far away"}
                    ],
                }
            ],
        }

        # Word count should be 7 words
        word_count = ChapterService.calculate_word_count(content_json)
        assert word_count == 7

    def test_word_count_multiple_paragraphs(self):
        """Test word count with multiple paragraphs"""
        from app.services.chapter_service import ChapterService

        content_json = {
            "type": "doc",
            "content": [
                {
                    "type": "paragraph",
                    "content": [
                        {"type": "text", "text": "First paragraph with words"}
                    ],
                },
                {
                    "type": "paragraph",
                    "content": [
                        {"type": "text", "text": "Second paragraph here"}
                    ],
                },
            ],
        }

        # Total: 8 words
        word_count = ChapterService.calculate_word_count(content_json)
        assert word_count == 8

    def test_word_count_empty(self):
        """Test word count with empty content"""
        from app.services.chapter_service import ChapterService

        content_json = {
            "type": "doc",
            "content": [
                {
                    "type": "paragraph",
                    "content": [],
                }
            ],
        }

        word_count = ChapterService.calculate_word_count(content_json)
        assert word_count == 0

    def test_word_count_with_formatting(self):
        """Test word count with formatted text"""
        from app.services.chapter_service import ChapterService

        content_json = {
            "type": "doc",
            "content": [
                {
                    "type": "paragraph",
                    "content": [
                        {"type": "text", "text": "Bold ", "marks": [{"type": "bold"}]},
                        {"type": "text", "text": "and italic"},
                    ],
                }
            ],
        }

        # Total: 3 words
        word_count = ChapterService.calculate_word_count(content_json)
        assert word_count == 3
