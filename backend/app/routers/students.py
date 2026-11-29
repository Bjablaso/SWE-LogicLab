from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session

from app.database import get_session
from app.models import Event, EventView, Student
from app.schemas import EventViewResponse, RecommendationResponse, EventResponseFront
from app.services.recommendations import get_recommendations as calculate_recommendations
from app.schemas import StudentFeedSyncResponse, EventSearchResponse
from typing import Optional
from app.services.student_feed import sync_student_feed, wrap_single_event
from app.services.event_search import search_events
from app.services.scoring import apply_event_action

router = APIRouter(prefix="/api/students", tags=["Students"])


# ----------------------------------------------------------------------------
# ORIGINAL (kept for reference)
# Returned the EventView row (student_id, event_id, view_count, last_viewed_at).
# view_count is internal (feeds recommendations) and the app had no use for it.
#
# @router.post(
#     "/{student_id}/events/{event_id}/view",
#     response_model=EventViewResponse,
# )
# def record_event_view(...):
#     ...
#     return event_view
# ----------------------------------------------------------------------------


# ----------------------------------------------------------------------------
# NEW: records the view (same as before), then returns the wrapped event.
# Call it when the student opens an event's details: one request both logs the
# view and gives the app the latest version of the event.
# ----------------------------------------------------------------------------
@router.post(
    "/{student_id}/events/{event_id}/view",
    response_model=EventResponseFront,
)
def record_event_view(
    student_id: int,
    event_id: int,
    session: Session = Depends(get_session),
):
    if session.get(Student, student_id) is None:
        raise HTTPException(status_code=404, detail="Student not found")

    event = session.get(Event, event_id)
    if event is None or event.status != "active":
        raise HTTPException(status_code=404, detail="Event not found")

    # 1. Record the view (unchanged)
    event_view = session.get(EventView, (student_id, event_id))
    if event_view is None:
        event_view = EventView(student_id=student_id, event_id=event_id)
        # Only the first view counts, so reopening an event can't inflate scores
        apply_event_action(session, student_id, event_id, "view")
    else:
        event_view.view_count += 1
        event_view.last_viewed_at = datetime.now(timezone.utc)

    session.add(event_view)
    session.commit()

    # 2. Return the event in the student-facing shape (view_count stays internal)
    return wrap_single_event(session, event, student_id)


# ----------------------------------------------------------------------------
# REPLACED by the student feed: GET /api/students/{student_id}/feed
#
# The feed now handles recommendations:
#   - ranks events by the student's interest scores (same scoring)
#   - sends `recommended_ids` (ranked) + `is_recommended` on each event
#   - keeps relevance_score on the server (this route sent it to the app)
#   - caps recommendations so "Upcoming" is never empty
# See app/services/student_feed.py
#
# @router.get(
#     "/{student_id}/recommendations",
#     response_model=list[RecommendationResponse],
# )
# def get_recommendations(
#     student_id: int,
#     session: Session = Depends(get_session),
# ):
#     if session.get(Student, student_id) is None:
#         raise HTTPException(status_code=404, detail="Student not found")
#
#     return calculate_recommendations(student_id, session)
# ----------------------------------------------------------------------------

@router.get("/{student_id}/feed", response_model=StudentFeedSyncResponse)
def student_feed(
    student_id: int,
    since: Optional[datetime] = None,          # ?since=2026-11-10T20:14:00Z
    session: Session = Depends(get_session),
):
    if session.get(Student, student_id) is None:
        raise HTTPException(status_code=404, detail="Student not found")

    return sync_student_feed(session, student_id, since)


# Search with the filters the app sends; a keyword search is saved to searches.
@router.get("/{student_id}/events/search", response_model=EventSearchResponse)
def search_student_events(
    student_id: int,
    q: Optional[str] = None,
    category: Optional[str] = None,
    location: Optional[str] = None,
    start_after: Optional[datetime] = None,
    start_before: Optional[datetime] = None,
    interest: Optional[str] = None,
    session: Session = Depends(get_session),
):
    return search_events(
        session, student_id, q, category, location, start_after, start_before,
        interest=interest,
    )
