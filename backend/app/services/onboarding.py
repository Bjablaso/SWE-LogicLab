"""
Turns the sign-up questions into the student's starting interests.

The app sends the answers with the Supabase sign-up (user_metadata.onboarding),
so they arrive in the login token. When get_current_user creates a brand-new
student, it calls save_onboarding_interests once.

The questions use friendlier labels than our interests table, so each label
maps to one or more interest names. Labels or names that aren't found are
skipped, so a renamed option never blocks a sign-up.
"""
from typing import Any, Optional

from sqlmodel import Session, select

from app.models import Interest, StudentInterest
from app.services.scoring import STARTING_SCORE

# Interest options in component/Onboarding.tsx → interest names in schema.sql
LABEL_INTERESTS: dict[str, list[str]] = {
    # Academics
    "Research Skills": ["Research", "Lecture"],
    "Tutoring": ["Tutoring"],
    "Study Abroad": ["Study Abroad"],
    # Arts & Culture
    "Art Exhibits": ["Art"],
    "Music & Performance": ["Music", "Theatre", "Dance"],
    "Film Screenings": ["Film"],
    # Career/Professional Development
    "Networking": ["Networking", "Career"],
    "Entrepreneurship": ["Career", "Networking"],
    "Resumes & Interviews": ["Career", "Internship"],
    # Leadership & Civic Engagement
    "Volunteering": ["Volunteering"],
    "Student Government": ["Club"],
    "Advocacy": ["Volunteering", "Club"],
    # Student Life
    "Trivia & Games": ["Club"],
    "School Pride": ["Sports", "Club"],
    "Clubs & Socials": ["Club"],
    # Wellbeing
    "Mental Health": ["Mental Health"],
    "Fitness & Nutrition": ["Fitness"],
    "Mindfulness": ["Yoga", "Mental Health"],
    # Athletics & Recreation
    "Intramural Sports": ["Sports", "Basketball", "Soccer"],
    "Tiger Athletics": ["Sports", "Basketball", "Football"],
    "Outdoor Adventures": ["Fitness", "Sports"],
}

# Department options in Onboarding.tsx → related interests (a lighter nudge)
DEPARTMENT_INTERESTS: dict[str, list[str]] = {
    "Art & Design": ["Art"],
    "Biology": ["Research"],
    "Business Administration": ["Career", "Networking"],
    "Computer & Information Sciences": ["AI", "Programming", "Cybersecurity", "Cloud"],
    "Kinesiology": ["Fitness", "Sports"],
    "Mass Communication": ["Film"],
    "Mathematics": ["Research", "Tutoring"],
    "Nursing": ["Mental Health"],
    "Psychology": ["Mental Health", "Research"],
    "Undeclared": [],
}

# Interests that come only from the department start lower than picked ones
DEPARTMENT_SCORE = STARTING_SCORE / 2


def _strings(value: Any) -> list[str]:
    # The token is user-controlled JSON: keep only a list of strings
    if not isinstance(value, list):
        return []
    return [item for item in value if isinstance(item, str)]


def onboarding_scores(onboarding: Any) -> dict[str, float]:
    """Interest name → starting score for the sign-up answers."""
    if not isinstance(onboarding, dict):
        return {}

    scores: dict[str, float] = {}
    for department in _strings(onboarding.get("departments")):
        for name in DEPARTMENT_INTERESTS.get(department, []):
            scores[name] = DEPARTMENT_SCORE
    for label in _strings(onboarding.get("interests")):
        for name in LABEL_INTERESTS.get(label, []):
            scores[name] = STARTING_SCORE          # a picked interest beats a department guess
    return scores


def save_onboarding_interests(session: Session, student_id: int, onboarding: Optional[Any]) -> int:
    """Adds the student's starting interests. Returns how many were added. Doesn't commit."""
    scores = onboarding_scores(onboarding)
    if not scores:
        return 0

    interests = session.exec(
        select(Interest).where(Interest.interest_name.in_(list(scores)))
    ).all()
    for interest in interests:
        session.add(StudentInterest(
            student_id=student_id,
            interest_id=interest.interest_id,
            score=scores[interest.interest_name],
        ))
    return len(interests)
