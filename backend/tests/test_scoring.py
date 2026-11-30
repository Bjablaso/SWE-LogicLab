"""Tests for interest scores: how student actions move them and how events combine them.

Seed student 1 has Cybersecurity 90, Cloud 80, Career 70, Sports 20. The AWS Security
Workshop is tagged Cybersecurity, Cloud and Career; the Basketball Tournament is tagged
Sports only.
"""
import pytest
from sqlmodel import select

from app.models import Event, Interest, Recommendation, StudentInterest, User
from app.services.scoring import STARTING_SCORE, apply_event_action, combine_scores
from app.services.student_feed import _relevance_scores

STUDENT = 1


def event_id_for(session, title: str) -> int:
    return session.exec(select(Event.event_id).where(Event.title == title)).one()


def score_for(session, interest_name: str) -> float | None:
    session.expire_all()
    statement = (
        select(StudentInterest.score)
        .join(Interest, Interest.interest_id == StudentInterest.interest_id)
        .where(
            StudentInterest.student_id == STUDENT,
            Interest.interest_name == interest_name,
        )
    )
    return session.exec(statement).first()


@pytest.mark.unit
def test_combine_scores_adds_a_share_of_extra_matches_and_caps_at_100():
    assert combine_scores([80]) == 80
    assert combine_scores([10, 80]) == 82.5
    assert combine_scores([100, 100, 100]) == 100


@pytest.mark.integration
def test_save_and_unsave_move_scores_by_three(client, session):
    event_id = event_id_for(session, "Basketball Tournament")

    client.post(f"/api/students/{STUDENT}/saved-events/{event_id}")
    assert score_for(session, "Sports") == 23

    client.delete(f"/api/students/{STUDENT}/saved-events/{event_id}")
    assert score_for(session, "Sports") == 20


@pytest.mark.integration
def test_saving_twice_counts_once(client, session):
    event_id = event_id_for(session, "Basketball Tournament")
    client.post(f"/api/students/{STUDENT}/saved-events/{event_id}")
    client.post(f"/api/students/{STUDENT}/saved-events/{event_id}")
    assert score_for(session, "Sports") == 23


@pytest.mark.integration
def test_rsvp_adds_five_and_cancel_takes_it_back(client, session):
    event_id = event_id_for(session, "Basketball Tournament")

    client.post(f"/api/students/{STUDENT}/rsvps/{event_id}")
    assert score_for(session, "Sports") == 25

    client.delete(f"/api/students/{STUDENT}/rsvps/{event_id}")
    assert score_for(session, "Sports") == 20


@pytest.mark.integration
def test_only_the_first_view_adds_a_point(client, session):
    event_id = event_id_for(session, "Basketball Tournament")
    for _ in range(3):
        client.post(f"/api/students/{STUDENT}/events/{event_id}/view")
    assert score_for(session, "Sports") == 21


@pytest.mark.integration
def test_scores_stay_between_0_and_100(session):
    event_id = event_id_for(session, "Basketball Tournament")
    sports = session.exec(
        select(StudentInterest).join(Interest).where(Interest.interest_name == "Sports")
    ).one()

    sports.score = 99
    session.add(sports)
    apply_event_action(session, STUDENT, event_id, "rsvp")
    assert score_for(session, "Sports") == 100

    sports.score = 2
    session.add(sports)
    apply_event_action(session, STUDENT, event_id, "cancel")
    assert score_for(session, "Sports") == 0


@pytest.mark.integration
def test_saving_adds_an_interest_the_student_lacks_but_unsaving_does_not(client, session):
    event_id = event_id_for(session, "Basketball Tournament")
    # Start student 1 with no interests
    session.exec(StudentInterest.__table__.delete())

    apply_event_action(session, STUDENT, event_id, "unsave")
    assert score_for(session, "Sports") is None

    client.post(f"/api/students/{STUDENT}/saved-events/{event_id}")
    assert score_for(session, "Sports") == 3


@pytest.mark.integration
def test_a_score_change_deletes_cached_picks(client, session):
    event_id = event_id_for(session, "Basketball Tournament")
    session.add(Recommendation(student_id=STUDENT, event_id=event_id, relevance_score=1))
    session.commit()

    client.post(f"/api/students/{STUDENT}/saved-events/{event_id}")

    assert session.exec(select(Recommendation)).all() == []


@pytest.mark.integration
def test_interests_picked_on_the_profile_start_at_the_starting_score(client, session):
    user = session.get(User, STUDENT)
    user.email, user.display_name = "student@example.com", "Test Student"
    session.add(user)
    session.commit()
    music_id = session.exec(
        select(Interest.interest_id).where(Interest.interest_name == "Music")
    ).one()

    response = client.put(
        f"/api/students/{STUDENT}/profile",
        json={"display_name": "Test Student", "interest_ids": [music_id]},
    )

    assert response.status_code == 200
    assert score_for(session, "Music") == STARTING_SCORE
    assert score_for(session, "Cloud") is None     # dropped from the profile


@pytest.mark.integration
def test_event_with_more_matching_interests_gets_a_higher_score(session):
    low_scores = {"Cybersecurity": 40, "Cloud": 30, "Career": 20}
    for name, score in low_scores.items():
        row = session.exec(
            select(StudentInterest).join(Interest).where(Interest.interest_name == name)
        ).one()
        row.score = score
        session.add(row)
    aws = event_id_for(session, "AWS Security Workshop")        # all three interests
    club = event_id_for(session, "Cybersecurity Club Meeting")  # Cybersecurity + Career

    scores = _relevance_scores(session, STUDENT, [aws, club])

    assert scores[aws] == 52.5      # 40 + 25% of (30 + 20)
    assert scores[club] == 45       # 40 + 25% of 20
