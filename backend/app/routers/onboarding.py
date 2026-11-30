"""
Onboarding: save the interests a student picked.
POST /api/students/{student_id}/onboarding
"""
from fastapi import APIRouter, Depends
from sqlmodel import Session

from app.current_user import require_same_student
from app.database import get_session          # use the same import as in current_user.py
from app.schemas.onboarding import OnboardingIn, OnboardingOut
from app.services.onboardingService import save_student_interests

router = APIRouter(prefix="/api/students", tags=["User Onboarding"])


@router.post("/{student_id}/onboarding", response_model=OnboardingOut)
def save_onboarding(
    student_id: int,
    payload: OnboardingIn,
    _: int = Depends(require_same_student),     # step 2: token must match student_id
    session: Session = Depends(get_session),
):
    added = save_student_interests(session, student_id, payload.interest)
    return OnboardingOut(student_id=student_id, added_interest_ids=added)