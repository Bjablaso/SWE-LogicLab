"""Tests for AI picks through GET /api/students/{id}/feed, with the model faked.

Seed student 1 likes Cybersecurity, Cloud, Career and Sports; the seed has four
events. FakeModel stands in for the real model so no key or network is needed.
"""
import json
from datetime import datetime, timedelta, timezone

import pytest
from sqlmodel import select

import app.services.ai_recommender as ai
from app.models import Event, Recommendation, StudentInterest, User

STUDENT = 1
FEED_URL = f"/api/students/{STUDENT}/feed"


class FakeModel:
    """Records every prompt and returns a fixed reply, or raises when reply is None."""

    def __init__(self, reply: str | None):
        self.reply = reply
        self.prompts: list[str] = []

    def __call__(self, prompt: str) -> str:
        self.prompts.append(prompt)
        if self.reply is None:
            raise TimeoutError("model too slow")
        return self.reply


def reply_for(*picks: tuple) -> str:
    return json.dumps({"picks": [{"event_id": i, "reason": r} for i, r in picks]})


@pytest.fixture
def fake_model(monkeypatch):
    def install(reply: str | None) -> FakeModel:
        model = FakeModel(reply)
        monkeypatch.setattr(ai, "ask_model", model)
        return model
    return install


def event_ids(session) -> dict[str, int]:
    return {e.title: e.event_id for e in session.exec(select(Event)).all()}


def feed(client) -> dict:
    response = client.get(FEED_URL)
    assert response.status_code == 200
    return response.json()


def reasons_by_title(body: dict) -> dict[str, str | None]:
    return {e["title"]: e["reason"] for e in body["events"] if e["is_recommended"]}


@pytest.mark.integration
def test_model_order_and_reasons_are_used(client, session, fake_model):
    ids = event_ids(session)
    model = fake_model(reply_for(
        (ids["Basketball Tournament"], "Try something new"),
        (ids["AWS Security Workshop"], "Fits your cloud interest"),
    ))

    body = feed(client)

    assert body["recommended_ids"][:2] == [
        ids["Basketball Tournament"], ids["AWS Security Workshop"],
    ]
    assert reasons_by_title(body)["AWS Security Workshop"] == "Fits your cloud interest"
    assert len(model.prompts) == 1


@pytest.mark.integration
def test_prompt_has_no_student_name_or_email(client, session, fake_model):
    user = session.get(User, STUDENT)
    user.email, user.display_name = "jordan.lee@example.com", "Jordan Lee"
    session.add(user)
    session.commit()
    model = fake_model(reply_for())

    feed(client)

    prompt = model.prompts[0]
    assert "Jordan" not in prompt and "jordan.lee" not in prompt
    assert "Cybersecurity" in prompt          # interest names are what the model gets


@pytest.mark.integration
def test_bad_picks_are_cleaned_and_the_list_is_topped_up(client, session, fake_model):
    ids = event_ids(session)
    messy = (
        "Sure! ```json\n"
        + reply_for((ids["AI Career Panel"], "Good fit"), (9999, "unknown"),
                    (ids["AI Career Panel"], "again"),
                    (str(ids["Basketball Tournament"]), "Sent as text"))
        + "\n```"
    )
    fake_model(messy)

    recommended = feed(client)["recommended_ids"]

    assert recommended[:2] == [ids["AI Career Panel"], ids["Basketball Tournament"]]
    assert 9999 not in recommended
    assert len(recommended) == len(set(recommended)) == len(ids)


@pytest.mark.integration
def test_no_key_uses_score_picks_with_template_reasons(client, session):
    body = feed(client)      # conftest removes GEMINI_API_KEY, so the real model refuses

    reasons = reasons_by_title(body)
    assert reasons["AWS Security Workshop"].startswith("Matches your interest: ")
    assert len(body["recommended_ids"]) == 4


@pytest.mark.integration
def test_new_student_gets_soonest_events_without_calling_the_model(
    client, session, fake_model
):
    session.exec(StudentInterest.__table__.delete())
    session.commit()
    model = fake_model(reply_for())

    body = feed(client)

    soonest = session.exec(select(Event).order_by(Event.start_datetime)).first()
    assert body["recommended_ids"][0] == soonest.event_id
    assert reasons_by_title(body)[soonest.title] == ai.SOON_REASON
    assert model.prompts == []


@pytest.mark.integration
def test_picks_are_cached_and_a_save_forces_a_new_ai_call(client, session, fake_model):
    ids = event_ids(session)
    model = fake_model(reply_for((ids["AWS Security Workshop"], "Good fit")))

    feed(client)
    feed(client)
    assert len(model.prompts) == 1

    client.post(f"/api/students/{STUDENT}/saved-events/{ids['Basketball Tournament']}")
    feed(client)
    assert len(model.prompts) == 2


@pytest.mark.integration
def test_fallback_picks_are_kept_ten_minutes_then_the_model_is_retried(
    client, session, fake_model
):
    model = fake_model(None)
    feed(client)
    feed(client)
    assert len(model.prompts) == 1        # second load used the cached fallback

    rows = session.exec(select(Recommendation)).all()
    for row in rows:
        row.generated_at -= timedelta(minutes=ai.FALLBACK_TTL_MINUTES + 1)
        session.add(row)
    session.commit()

    feed(client)
    assert len(model.prompts) == 2


@pytest.mark.integration
def test_picks_for_an_rsvpd_event_are_dropped_and_replaced(client, session, fake_model):
    ids = event_ids(session)
    fake_model(reply_for((ids["AWS Security Workshop"], "Good fit")))
    feed(client)

    client.post(f"/api/students/{STUDENT}/rsvps/{ids['AWS Security Workshop']}")
    recommended = feed(client)["recommended_ids"]

    assert ids["AWS Security Workshop"] not in recommended


@pytest.mark.unit
def test_stored_times_without_a_zone_compare_with_aware_times():
    stored = datetime(2026, 11, 29, 12, 0)             # what the database hands back
    now = datetime(2026, 11, 29, 12, 5, tzinfo=timezone.utc)

    assert now - ai.as_utc(stored) == timedelta(minutes=5)
