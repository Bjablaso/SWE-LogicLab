"""
Onboarding: save and load the interests a student picked.
POST /api/students/{student_id}/onboarding   save picks
GET  /api/students/{student_id}/onboarding   load picks, grouped by category
"""
from fastapi import APIRouter, Depends
from sqlmodel import Session

from app.current_user import require_same_student
from app.database import get_session
from app.schemas.onboarding import OnboardingIn, OnboardingOut, OnboardingRead
from app.services.onboardingService import get_student_interests, save_student_interests

router = APIRouter(prefix="/api/students", tags=["User Onboarding"])


@router.post("/{student_id}/onboarding", response_model=OnboardingOut)
def save_onboarding(
    student_id: int,
    payload: OnboardingIn,
    _: int = Depends(require_same_student),     # token must match student_id
    session: Session = Depends(get_session),
):
    added = save_student_interests(session, student_id, payload.interest)
    return OnboardingOut(student_id=student_id, added_interest_ids=added)


@router.get("/{student_id}/onboarding", response_model=OnboardingRead)
def get_onboarding(
    student_id: int,
    _: int = Depends(require_same_student),
    session: Session = Depends(get_session),
):
    return OnboardingRead(userID=student_id, interest=get_student_interests(session, student_id))