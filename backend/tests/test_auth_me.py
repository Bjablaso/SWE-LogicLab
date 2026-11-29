"""Login checks for GET /api/auth/me that need no real Supabase project.

A missing token must be refused, and a server without SUPABASE_URL must say
login isn't set up (503) instead of failing to start.
"""
from app import current_user


def test_me_without_token_returns_401(client):
    response = client.get("/api/auth/me")
    assert response.status_code == 401
    assert response.json()["detail"] == "Not logged in"


def test_me_without_supabase_url_returns_503(client, monkeypatch):
    monkeypatch.setattr(current_user, "_jwks_client", None)
    response = client.get("/api/auth/me", headers={"Authorization": "Bearer any-token"})
    assert response.status_code == 503
    assert "SUPABASE_URL" in response.json()["detail"]
