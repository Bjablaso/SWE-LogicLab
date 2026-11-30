from typing import List, Optional
from pydantic import BaseModel


class UserInterestIn(BaseModel):
    category: str                 # "Academics"
    interests: List[str]          # ["Tutoring", "Study Abroad"]


class OnboardingIn(BaseModel):
    userID: Optional[int] = None  # frontend sends it; the path student_id is what's used
    interest: List[UserInterestIn]


class OnboardingOut(BaseModel):
    student_id: int
    added_interest_ids: List[int]


class OnboardingRead(BaseModel):
    userID: int
    interest: List[UserInterestIn]