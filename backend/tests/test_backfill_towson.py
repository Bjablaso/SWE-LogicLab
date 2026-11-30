"""Tests for the one-time Towson backfill (scripts/backfill_towson.py).

Uses a hand-made Towson event instead of calling Towson, and checks that the
published date is filled, type-based tags are added, unknown events are skipped
and a second run changes nothing.
"""
from datetime import datetime, timezone

import pytest
from sqlmodel import select

from app.models import Category, Event, EventInterest, Interest
from scripts.backfill_towson import backfill, stored_event_id

TOWSON_ID = 4242


def towson_event(towson_id: int = TOWSON_ID) -> dict:
    return {
        "id": towson_id,
        "created_at": "2026-11-20T09:30:00-05:00",
        "filters": {"event_types": [{"name": "Men's Basketball"}]},
    }


def stored_event(session) -> Event:
    category = session.exec(select(Category).where(Category.category_name == "Academic")).one()
    event = Event(
        event_id=stored_event_id(TOWSON_ID),
        category_id=category.category_id,
        title="Tigers home game",
        description="Come cheer",
        start_datetime=datetime(2026, 12, 5, 19, 0, tzinfo=timezone.utc),
        status="active",
        source="Towson University",
    )
    session.add(event)
    session.commit()
    return event


def tag_names(session, event_id: int) -> set[str]:
    statement = (
        select(Interest.interest_name)
        .join(EventInterest, EventInterest.interest_id == Interest.interest_id)
        .where(EventInterest.event_id == event_id)
    )
    return set(session.exec(statement).all())


@pytest.mark.integration
def test_backfill_fills_published_date_and_adds_type_tags(session):
    event = stored_event(session)

    counts = backfill(session, [towson_event()])

    session.refresh(event)
    assert event.published_at is not None
    assert counts["matched"] == 1
    assert counts["dates_filled"] == 1
    assert "Basketball" in tag_names(session, event.event_id)


@pytest.mark.integration
def test_backfill_skips_events_that_are_not_stored(session):
    counts = backfill(session, [towson_event(towson_id=999_999)])
    assert counts == {"matched": 0, "dates_filled": 0, "tags_added": 0}


@pytest.mark.integration
def test_backfill_twice_changes_nothing_the_second_time(session):
    stored_event(session)
    backfill(session, [towson_event()])

    counts = backfill(session, [towson_event()])

    assert counts["dates_filled"] == 0
    assert counts["tags_added"] == 0
