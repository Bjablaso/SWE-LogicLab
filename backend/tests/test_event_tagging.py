"""Tests for interest tagging and category mapping of imported Towson events.

Covers the whole-word name match, tagging by category, and creating a mapped
category that is missing from the database.
"""
from datetime import datetime, timezone

import pytest
from sqlmodel import select

import app.services.schedulerService as scheduler_service
from app.models import Category, Event, EventInterest, Interest
from app.services.event_tagging import name_in_text, tag_events
from app.services.schedulerService import (
    get_event_category_id, is_staff_only, tag_upcoming_events,
)


def interest_id(session, name: str) -> int:
    statement = select(Interest.interest_id).where(Interest.interest_name == name)
    return session.exec(statement).one()


def category_id(session, name: str) -> int:
    statement = select(Category.category_id).where(Category.category_name == name)
    return session.exec(statement).one()


@pytest.mark.unit
def test_name_match_is_whole_word_so_cloudy_is_not_cloud():
    assert name_in_text("Cloud", "Intro to cloud computing")
    assert name_in_text("Cloud", "Clouds and storage")
    assert not name_in_text("Cloud", "A cloudy afternoon walk")


@pytest.mark.integration
def test_tagging_adds_category_interests_and_names_found_in_text(session):
    event = Event(
        category_id=category_id(session, "Arts"),
        title="Open Mic Night",
        description="Bring your music and meet the volunteering club.",
        start_datetime=datetime(2026, 12, 10, 19, tzinfo=timezone.utc),
    )
    session.add(event)
    session.commit()

    added = tag_events(session, [event])
    tags = set(session.exec(
        select(EventInterest.interest_id).where(EventInterest.event_id == event.event_id)
    ).all())

    expected_names = ["Music", "Theatre", "Dance", "Film", "Art", "Volunteering", "Club"]
    assert tags == {interest_id(session, name) for name in expected_names}
    assert added == len(expected_names)
    assert tag_events(session, [event]) == 0


@pytest.mark.integration
def test_mapped_category_is_created_when_missing(session, monkeypatch):
    # A Towson type that maps to a category the seed data doesn't have
    monkeypatch.setitem(scheduler_service.TOWSON_TO_CATEGORY, "Esports", "Gaming")
    # The importer opens its own sessions on the engine; use the test transaction instead
    monkeypatch.setattr(scheduler_service, "engine", session.connection())

    new_id = get_event_category_id([{"name": "Esports"}])

    assert session.get(Category, new_id).category_name == "Gaming"


@pytest.mark.unit
def test_events_typed_faculty_staff_are_staff_only():
    assert is_staff_only([{"name": "Faculty/Staff"}, {"name": "Presidential Event"}])
    assert not is_staff_only([{"name": "Student Life"}])
    assert not is_staff_only([])


@pytest.mark.integration
def test_upcoming_events_get_tags_for_interests_added_later(session, monkeypatch):
    # The importer opens its own sessions on the engine; use the test transaction instead
    monkeypatch.setattr(scheduler_service, "engine", session.connection())
    upcoming = Event(
        category_id=category_id(session, "Wellness"),
        title="Campus Yoga Hour",
        description="Stretch and relax.",
        start_datetime=datetime(2099, 1, 5, 17, tzinfo=timezone.utc),
    )
    past = Event(
        category_id=category_id(session, "Wellness"),
        title="Old Yoga Hour",
        description="Stretch and relax.",
        start_datetime=datetime(2020, 1, 5, 17, tzinfo=timezone.utc),
    )
    session.add_all([upcoming, past])
    session.commit()

    tag_upcoming_events()

    def tags_of(event: Event) -> set[int]:
        statement = select(EventInterest.interest_id).where(
            EventInterest.event_id == event.event_id
        )
        return set(session.exec(statement).all())

    assert interest_id(session, "Yoga") in tags_of(upcoming)
    assert tags_of(past) == set()


@pytest.mark.integration
def test_towson_event_types_add_their_interests(session):
    # Filed under Student Life, and the text never says "basketball"
    event = Event(
        category_id=category_id(session, "Student Life"),
        title="Tigers vs. Delaware watch party",
        description="Free pizza in the Union.",
        start_datetime=datetime(2026, 12, 12, 19, tzinfo=timezone.utc),
    )
    session.add(event)
    session.commit()

    tag_events(session, [event], ["Men's Basketball", "Baseball", "Students"])
    tags = set(session.exec(
        select(EventInterest.interest_id).where(EventInterest.event_id == event.event_id)
    ).all())

    # Basketball comes from the type label; Baseball and Students have no entry
    expected = {interest_id(session, name) for name in ["Volunteering", "Club", "Basketball"]}
    assert tags == expected
