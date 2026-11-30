"""Sign-up answers become a new student's starting interests (via /api/auth/me).

The login token is faked with monkeypatch; the rest is the real route and database.
"""
import re
import pathlib

from sqlmodel import select

from app import current_user
from app.models import Interest, StudentInterest, User
from app.services.onboarding import DEPARTMENT_INTERESTS, LABEL_INTERESTS, onboarding_scores
from app.services.scoring import STARTING_SCORE

ONBOARDING_TSX = (
    pathlib.Path(__file__).resolve().parents[2]
    / "freontend/ConnectU/src/component/Onboarding.tsx"
)


def fake_login(monkeypatch, onboarding, sub="auth-new-1", email="new1@students.towson.edu"):
    claims = {
        "sub": sub,
        "email": email,
        "user_metadata": {"first_name": "New", "last_name": "Student", "onboarding": onboarding},
    }
    monkeypatch.setattr(current_user, "verify_token", lambda token: claims)


def saved_scores(session, user_id):
    rows = session.exec(
        select(Interest.interest_name, StudentInterest.score)
        .join(StudentInterest, StudentInterest.interest_id == Interest.interest_id)
        .where(StudentInterest.student_id == user_id)
    ).all()
    return dict(rows)


def test_new_account_gets_interests_from_sign_up_answers(client, session, monkeypatch):
    fake_login(monkeypatch, {
        "departments": ["Computer & Information Sciences"],
        "interests": ["Music & Performance", "Research Skills"],
        "format": "Both",
        "freeTimes": ["Weekends"],
    })
    response = client.get("/api/auth/me", headers={"Authorization": "Bearer t"})
    assert response.status_code == 200

    scores = saved_scores(session, response.json()["user_id"])
    assert scores == {
        "Music": STARTING_SCORE, "Theatre": STARTING_SCORE, "Dance": STARTING_SCORE,
        "Research": STARTING_SCORE, "Lecture": STARTING_SCORE,
        "AI": STARTING_SCORE / 2, "Programming": STARTING_SCORE / 2,
        "Cybersecurity": STARTING_SCORE / 2, "Cloud": STARTING_SCORE / 2,
    }


def test_answers_are_saved_only_when_the_account_is_created(client, session, monkeypatch):
    fake_login(monkeypatch, {"interests": ["Tutoring"]})
    first = client.get("/api/auth/me", headers={"Authorization": "Bearer t"}).json()
    session.exec(
        StudentInterest.__table__.delete().where(StudentInterest.student_id == first["user_id"])
    )

    # Later logins don't re-add interests the student removed
    client.get("/api/auth/me", headers={"Authorization": "Bearer t"})
    assert saved_scores(session, first["user_id"]) == {}


def test_account_without_answers_still_works(client, session, monkeypatch):
    fake_login(monkeypatch, None, sub="auth-new-2", email="new2@students.towson.edu")
    response = client.get("/api/auth/me", headers={"Authorization": "Bearer t"})
    assert response.status_code == 200
    assert saved_scores(session, response.json()["user_id"]) == {}
    assert session.get(User, response.json()["user_id"]).display_name == "New Student"


def test_bad_or_unknown_answers_are_ignored():
    assert onboarding_scores("not a dict") == {}
    assert onboarding_scores({"interests": "Tutoring", "departments": [3, None]}) == {}
    assert onboarding_scores({"interests": ["Not an option"]}) == {}


def test_every_onboarding_option_is_mapped_to_real_interests(session):
    # Labels in the app's question screens
    source = ONBOARDING_TSX.read_text()
    labels = set(re.findall(r'\{label: "([^"]+)", icon:', source))
    departments_block = source.split("const DEPARTMENTS")[1].split("].map")[0]
    departments = set(re.findall(r'"([^"]+)"', departments_block))
    assert labels == set(LABEL_INTERESTS) | {
        "Weekday mornings", "Weekday afternoons", "Weekday evenings", "Weekends",
    }
    assert departments == set(DEPARTMENT_INTERESTS)

    # Every mapped name exists in the interests table
    known = set(session.exec(select(Interest.interest_name)).all())
    mapped = {n for names in [*LABEL_INTERESTS.values(), *DEPARTMENT_INTERESTS.values()] for n in names}
    assert mapped <= known, mapped - known
