"""Student profile checks: what the Account page reads and what tapping a chip saves.

The page needs the student's name, email, role and interests, and every interest with
its category. Saving must keep the scores of interests that stay selected.
"""
import pytest
from sqlmodel import select

from app.models import StudentInterest, User
from app.services.scoring import STARTING_SCORE

STUDENT = 1


@pytest.fixture(autouse=True)
def student_with_account(session):
    """The seed student has no email or name; a signed-up student has both."""
    user = session.get(User, STUDENT)
    user.email = "pat@students.towson.edu"
    user.display_name = "Pat Tiger"
    session.add(user)
    session.commit()


def saved_scores(session):
    rows = session.exec(
        select(StudentInterest).where(StudentInterest.student_id == STUDENT)
    ).all()
    return {row.interest_id: row.score for row in rows}


def test_all_interests_come_with_their_category(client):
    interests = client.get("/api/students/interests/all").json()
    categories = {interest["name"]: interest["category"] for interest in interests}
    assert len(categories) == 25
    assert categories["AI"] == "Technology"
    assert categories["Music"] == "Arts"


def test_profile_returns_the_students_own_details(client):
    profile = client.get(f"/api/students/{STUDENT}/profile").json()
    assert profile["email"] == "pat@students.towson.edu"
    assert profile["display_name"] == "Pat Tiger"
    assert profile["role"] == "student"
    assert all(interest["category"] for interest in profile["interests"])


def test_tapping_a_chip_adds_it_and_keeps_the_other_scores(client, session):
    before = saved_scores(session)
    profile = client.get(f"/api/students/{STUDENT}/profile").json()
    all_ids = {i["interest_id"] for i in client.get("/api/students/interests/all").json()}
    new_id = min(all_ids - before.keys())

    response = client.put(
        f"/api/students/{STUDENT}/profile",
        json={
            "display_name": profile["display_name"],
            "interest_ids": [*before, new_id],
        },
    )

    assert response.status_code == 200
    session.expire_all()
    assert saved_scores(session) == {**before, new_id: STARTING_SCORE}


def test_tapping_a_selected_chip_removes_only_that_interest(client, session):
    before = saved_scores(session)
    removed_id = min(before)
    kept_ids = [interest_id for interest_id in before if interest_id != removed_id]
    profile = client.get(f"/api/students/{STUDENT}/profile").json()

    response = client.put(
        f"/api/students/{STUDENT}/profile",
        json={"display_name": profile["display_name"], "interest_ids": kept_ids},
    )

    assert response.status_code == 200
    session.expire_all()
    assert saved_scores(session).keys() == set(kept_ids)
