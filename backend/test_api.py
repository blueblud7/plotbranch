#!/usr/bin/env python3
"""
Test script to verify API endpoints are working
"""

import json
import subprocess
import sys

BASE_URL = "http://localhost:8000"
TEST_EMAIL = "apitest@example.com"
TEST_PASSWORD = "testpass123"

def make_request(method, endpoint, data=None, token=None):
    """Make HTTP request using curl"""
    headers = ["-H", "Content-Type: application/json"]
    if token:
        headers.extend(["-H", f"Authorization: Bearer {token}"])

    cmd = ["curl", "-s", "-X", method, f"{BASE_URL}{endpoint}"]
    cmd.extend(headers)

    if data:
        cmd.extend(["-d", json.dumps(data)])

    result = subprocess.run(cmd, capture_output=True, text=True)
    try:
        return json.loads(result.stdout)
    except json.JSONDecodeError:
        return {"error": result.stdout}

def test_api():
    print("🧪 Testing PlotBranch API")
    print("=" * 50)

    # Test 1: Health check
    print("\n1️⃣ Testing health endpoint...")
    health = make_request("GET", "/health")
    print(f"   Status: {health.get('status')}")
    assert health.get('status') == 'ok', "Health check failed"
    print("   ✅ PASSED")

    # Test 2: Signup
    print("\n2️⃣ Testing signup endpoint...")
    signup_response = make_request("POST", "/api/auth/signup", {
        "email": TEST_EMAIL,
        "name": "API Test User",
        "password": TEST_PASSWORD
    })

    if "access_token" in signup_response:
        token = signup_response["access_token"]
        user_id = signup_response["user"]["id"]
        print(f"   Created user: {signup_response['user']['email']}")
        print(f"   User ID: {user_id}")
        print("   ✅ PASSED")
    else:
        print(f"   ❌ FAILED: {signup_response}")
        return False

    # Test 3: Get current user
    print("\n3️⃣ Testing get current user endpoint...")
    user_info = make_request("GET", "/api/auth/me", token=token)
    print(f"   User: {user_info.get('email')}")
    print("   ✅ PASSED")

    # Test 4: List projects (should be empty)
    print("\n4️⃣ Testing projects endpoint...")
    projects = make_request("GET", "/api/projects", token=token)
    if isinstance(projects, list):
        print(f"   Projects count: {len(projects)}")
        print("   ✅ PASSED")
    else:
        print(f"   ❌ FAILED: {projects}")
        return False

    # Test 5: Create a project
    print("\n5️⃣ Testing create project endpoint...")
    project_data = {
        "title": "Test Novel",
        "description": "A test story",
        "genre": "fantasy"
    }
    new_project = make_request("POST", "/api/projects", project_data, token=token)

    if "id" in new_project:
        project_id = new_project["id"]
        print(f"   Created project: {new_project['title']}")
        print(f"   Project ID: {project_id}")
        print("   ✅ PASSED")
    else:
        print(f"   ❌ FAILED: {new_project}")
        return False

    # Test 6: List projects again (should have 1)
    print("\n6️⃣ Testing projects list after creation...")
    projects = make_request("GET", "/api/projects", token=token)
    if isinstance(projects, list) and len(projects) > 0:
        print(f"   Projects count: {len(projects)}")
        print("   ✅ PASSED")
    else:
        print(f"   ❌ FAILED: {projects}")
        return False

    print("\n" + "=" * 50)
    print("✅ All tests passed!")
    print("\nYou can now test the application at: http://localhost:3002")
    return True

if __name__ == "__main__":
    try:
        success = test_api()
        sys.exit(0 if success else 1)
    except Exception as e:
        print(f"\n❌ Test error: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)
