"""Tests for the student search route, GET /api/students/{id}/events/search.

The route runs the search service, so these tests cover the filters the app sends
(keyword, category) and the search history it writes to the searches table.
Each test runs in a rolled-back transaction, so row counts start from the seed data.
"""
import pytest
from sqlmodel import func, select

from app.models import SearchHistory

pytestmark = pytest.mark.integration

SEARCH_URL = "/api/students/1/events/search"


def count_searches(session) -> int:
    return session.exec(select(func.count()).select_from(SearchHistory)).one()


def event_titles(response) -> list[str]:
    return [event["title"] for event in response.json()["events"]]


def test_category_filter_returns_only_that_category(client):
    response = client.get(SEARCH_URL, params={"category": "Technology"})
    assert response.status_code == 200
    assert event_titles(response) == ["AWS Security Workshop", "Cybersecurity Club Meeting"]


def test_keyword_search_writes_one_search_row(client, session):
    before = count_searches(session)
    response = client.get(SEARCH_URL, params={"q": " career "})
    assert response.status_code == 200
    assert count_searches(session) == before + 1
    newest = session.exec(
        select(SearchHistory).order_by(SearchHistory.search_id.desc())
    ).first()
    assert newest.keyword == "career"


def test_search_without_keyword_writes_no_search_row(client, session):
    before = count_searches(session)
    response = client.get(SEARCH_URL, params={"category": "Sports"})
    assert response.status_code == 200
    assert count_searches(session) == before


def test_search_for_unknown_student_returns_404(client):
    response = client.get("/api/students/9999/events/search", params={"q": "aws"})
    assert response.status_code == 404


def test_interest_filter_returns_only_events_tagged_with_it(client):
    response = client.get(SEARCH_URL, params={"interest": "cloud"})
    assert response.status_code == 200
    assert event_titles(response) == ["AWS Security Workshop"]


def test_category_list_comes_from_the_database(client):
    response = client.get("/api/students/categories/all")
    assert response.status_code == 200
    assert "Arts" in response.json() and "Technology" in response.json()


def test_search_sends_published_and_last_viewed_times(client):
    event_id = client.get(SEARCH_URL).json()["events"][0]["event_id"]
    before = client.get(SEARCH_URL).json()["events"][0]
    assert before["last_viewed_at"] is None
    assert "published_at" in before

    client.post(f"/api/students/1/events/{event_id}/view")
    events = {e["event_id"]: e for e in client.get(SEARCH_URL).json()["events"]}
    assert events[event_id]["last_viewed_at"] is not None
