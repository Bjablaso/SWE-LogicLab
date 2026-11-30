"""Student interest scores: the one place scores are written and combined.

A student's score for an interest (0 to 100) rises when they save, RSVP to or open an
event with that interest and falls when they undo it. Routes call apply_event_action;
nothing else writes scores, so changes such as fading old scores plug in here. Any
score change also deletes the student's cached picks so the next feed rebuilds them.
"""
from sqlmodel import Session, col, delete, select

from app.models import EventInterest, Recommendation, StudentInterest

MIN_SCORE = 0.0
MAX_SCORE = 100.0
STARTING_SCORE = 10.0         # interests picked on the profile begin here
EXTRA_MATCH_SHARE = 0.25      # share of each further matching interest added to an event

# How much each student action moves the scores of the event's interests
ACTION_DELTAS = {
    "save": 3.0,
    "unsave": -3.0,
    "rsvp": 5.0,
    "cancel": -5.0,
    "view": 1.0,
}


def clamp(score: float) -> float:
    return max(MIN_SCORE, min(MAX_SCORE, score))


def combine_scores(scores: list[float]) -> float:
    """Highest score plus a share of each other one, so more matches rank higher."""
    ranked = sorted(scores, reverse=True)
    return clamp(ranked[0] + EXTRA_MATCH_SHARE * sum(ranked[1:]))


def clear_picks(session: Session, student_id: int) -> None:
    session.exec(delete(Recommendation).where(Recommendation.student_id == student_id))


def apply_event_action(
    session: Session, student_id: int, event_id: int, action: str
) -> None:
    """Move the student's scores for the event's interests; the caller commits.

    A positive action adds an interest the student didn't have yet. A negative
    one only lowers interests the student already has.
    """
    if action not in ACTION_DELTAS:
        raise ValueError(f"Unknown action '{action}'; use one of {list(ACTION_DELTAS)}")
    delta = ACTION_DELTAS[action]

    interest_ids = session.exec(
        select(EventInterest.interest_id).where(EventInterest.event_id == event_id)
    ).all()
    rows = session.exec(
        select(StudentInterest).where(
            StudentInterest.student_id == student_id,
            col(StudentInterest.interest_id).in_(interest_ids),
        )
    ).all()
    rows_by_interest = {row.interest_id: row for row in rows}

    for interest_id in interest_ids:
        row = rows_by_interest.get(interest_id)
        if row is not None:
            row.score = clamp(row.score + delta)
            session.add(row)
        elif delta > 0:
            session.add(StudentInterest(
                student_id=student_id, interest_id=interest_id, score=clamp(delta)
            ))

    clear_picks(session, student_id)
