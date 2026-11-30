from typing import List

from sqlmodel import Session, select

from app.models import Category, Interest, StudentInterest
from app.schemas.onboarding import UserInterestIn

STARTING_SCORE = 1.0


def get_or_create_category(session: Session, category_name: str) -> int:
    """Step 3: find the category_id by name, insert it if missing."""
    category = session.exec(
        select(Category).where(Category.category_name == category_name)
    ).first()
    if category:
        return category.category_id

    category = Category(category_name=category_name)
    session.add(category)
    session.flush()               # gets the new id without committing
    return category.category_id


def get_or_create_interest(session: Session, category_id: int, interest_name: str) -> int:
    """Step 4: find the interest_id by category_id + name, insert it if missing."""
    interest = session.exec(
        select(Interest).where(
            Interest.category_id == category_id,
            Interest.interest_name == interest_name,
        )
    ).first()
    if interest:
        return interest.interest_id

    interest = Interest(category_id=category_id, interest_name=interest_name)
    session.add(interest)
    session.flush()
    return interest.interest_id


def student_has_interest(session: Session, student_id: int, interest_id: int) -> bool:
    """Step 5 check: is (student_id, interest_id) already in student_interests?"""
    existing = session.exec(
        select(StudentInterest).where(
            StudentInterest.student_id == student_id,
            StudentInterest.interest_id == interest_id,
        )
    ).first()
    return existing is not None


def save_student_interests(session: Session, student_id: int, picks: List[UserInterestIn]) -> List[int]:
    """Steps 3–7: walk every category and interest, add what's new, commit once."""
    added: List[int] = []

    try:
        for pick in picks:
            category_name = pick.category.strip()
            if not category_name:
                continue

            category_id = get_or_create_category(session, category_name)

            for name in pick.interests:
                interest_name = name.strip()
                if not interest_name:
                    continue

                interest_id = get_or_create_interest(session, category_id, interest_name)

                if interest_id in added or student_has_interest(session, student_id, interest_id):
                    continue      # already saved, skip

                session.add(StudentInterest(
                    student_id=student_id,
                    interest_id=interest_id,
                    score=STARTING_SCORE,
                ))
                added.append(interest_id)

        session.commit()          # step 6: one commit for everything
        return added              # step 7
    except Exception:
        session.rollback()        # nothing half-saved
        raise

def get_student_interests(session: Session, student_id: int) -> List[dict]:
    """Every interest the student has, grouped by category: [{category, interests: [...]}]"""
    rows = session.exec(
        select(Category.category_name, Interest.interest_name)
        .select_from(StudentInterest)
        .join(Interest, Interest.interest_id == StudentInterest.interest_id)
        .join(Category, Category.category_id == Interest.category_id)
        .where(StudentInterest.student_id == student_id)
    ).all()

    grouped: dict[str, List[str]] = {}
    for category_name, interest_name in rows:
        grouped.setdefault(category_name, []).append(interest_name)

    return [{"category": c, "interests": names} for c, names in grouped.items()]