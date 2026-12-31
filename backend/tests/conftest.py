import os

os.environ.setdefault("DATABASE_URL", "sqlite:///./test_estate3d.db")
os.environ.setdefault("MEDIA_DIR", "./test_uploads")
os.environ.setdefault("JWT_SECRET", "test-secret-do-not-use-in-production")

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.seed import seed_demo


@pytest.fixture(scope="session")
def client():
    with TestClient(app) as test_client:
        seed_demo(reset=True)
        yield test_client


@pytest.fixture(scope="session")
def tokens(client):
    def login(email: str, password: str) -> str:
        response = client.post("/auth/login", json={"email": email, "password": password})
        assert response.status_code == 200, response.text
        return response.json()["access_token"]

    return {
        "admin": login("admin@estate3d.com", "Admin1234!"),
        "owner": login("owner@estate3d.com", "Demo1234!"),
        "agency": login("agency@estate3d.com", "Demo1234!"),
        "buyer": login("buyer@estate3d.com", "Demo1234!"),
    }


@pytest.fixture(scope="session")
def headers(tokens):
    return {key: {"Authorization": f"Bearer {value}"} for key, value in tokens.items()}