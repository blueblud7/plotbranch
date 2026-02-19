# PlotBranch Backend Testing Guide

This document describes how to run tests for the PlotBranch backend.

## Setup

### 1. Install Test Dependencies

Using Poetry:
```bash
poetry install --with dev
```

Or with pip:
```bash
pip install pytest pytest-asyncio pytest-cov httpx-mock
```

## Running Tests

### Run All Tests
```bash
pytest
```

### Run with Verbose Output
```bash
pytest -v
```

### Run Specific Test File
```bash
pytest tests/test_auth.py
```

### Run Specific Test Class
```bash
pytest tests/test_auth.py::TestAuthSignup
```

### Run Specific Test Function
```bash
pytest tests/test_auth.py::TestAuthSignup::test_signup_success
```

## Test Coverage

### Generate Coverage Report
```bash
pytest --cov=app --cov-report=html
```

This generates an HTML report in `htmlcov/index.html`

### View Coverage Report
```bash
pytest --cov=app --cov-report=term-missing
```

Shows which lines are not covered by tests

## Test Structure

Tests are organized by feature:

- **test_auth.py**: Authentication endpoints (signup, login, get current user)
- **test_projects.py**: Project CRUD operations and user isolation
- **test_chapters.py**: Chapter operations and word count calculation
- **test_services.py**: Business logic services (AuthService, ChapterService)

## Test Fixtures

Common fixtures defined in `conftest.py`:

- `db`: Fresh in-memory SQLite database for each test
- `client`: FastAPI TestClient
- `authenticated_client`: TestClient with JWT authentication
- `test_user_data`: Sample user credentials
- `test_project_data`: Sample project data
- `test_chapter_data`: Sample chapter with Tiptap JSON content

## Writing New Tests

### Basic Test Example

```python
def test_example(authenticated_client: TestClient):
    """Test description"""
    response = authenticated_client.get("/api/projects")

    assert response.status_code == 200
    assert isinstance(response.json(), list)
```

### Using Database Fixture

```python
def test_with_db(db: Session):
    """Test that uses database directly"""
    user = AuthService.register_user(
        db=db,
        email="test@example.com",
        name="Test User",
        password="password123"
    )

    assert user.email == "test@example.com"
```

## Continuous Integration

Tests should pass before merging PRs. Run tests locally before pushing:

```bash
# Run all tests with coverage
pytest --cov=app --cov-report=term-missing
```

## Known Limitations

- Branch endpoints not yet implemented (some chapter tests skipped)
- AI service tests not included (require mocking external API)
- WebSocket tests not implemented (Phase 3)

## Troubleshooting

### Tests fail with database errors
Ensure SQLite is installed and the in-memory database can be created.

### Import errors
Make sure to run tests from the backend directory:
```bash
cd backend
pytest
```

### Async test errors
Install `pytest-asyncio`:
```bash
pip install pytest-asyncio
```

## Next Steps

- Add integration tests for AI service (with Claude API mocking)
- Add tests for branch operations
- Add tests for snapshot auto-generation
- Add performance tests for large chapters
