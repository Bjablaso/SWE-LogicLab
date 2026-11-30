import logging
from datetime import datetime, timezone
from sqlmodel import Session, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import SQLAlchemyError
from app.database import engine
from app.models import Event, Category
from app.services.event_tagging import tag_events
from app.services.student_feed import _upcoming_clause

logger = logging.getLogger(__name__)

#FALLBACK_CATEGORY = "Student Life"
FALLBACK_CATEGORY = "Other"   # keeps unmapped events apart from Towson's own Student Life

# Towson types for events meant only for employees; the app is for students
STAFF_ONLY_TYPES = {"Faculty/Staff"}

# Towson event type name -> our category name
TOWSON_TO_CATEGORY = {
    "Athletics": "Sports",
    "Recreation": "Sports",
    "Arts & Culture": "Arts",
    "Academics": "Academic",
    "Research": "Academic",
    "Wellbeing": "Wellness",
    "Career/Professional Development": "Career",
    "Student Life": "Student Life",
}

def event_exists(event_id: int) -> bool:
    logger.info("Checking Supabase for event_id=%s", event_id)

    with Session(engine) as session:
        exists = session.get(Event, event_id) is not None

    logger.info("Supabase lookup: event_id=%s, exists=%s", event_id, exists)
    return exists

# app/services/schedulerService.py
# Uses the Session, engine, and Event imports you already have.
def insert_event(event: Event, type_names: list[str] = ()) -> int:
    with Session(engine) as session:
        session.add(event)
        session.commit()
        session.refresh(event)
        # Towson sends no tags, so add interest tags right after the insert
        tag_events(session, [event], type_names)
        return event.event_id

def ensure_category_exists(
    category_name: str, *, create: bool = False
) -> int | None:
    with Session(engine) as session:
        if create:
            statement = (
                insert(Category)
                .values(category_name=category_name)
                .on_conflict_do_nothing(index_elements=["category_name"])
            )
            session.execute(statement)
            session.commit()

        statement = select(Category.category_id).where(
            Category.category_name == category_name
        )
        return session.exec(statement).one_or_none()


def is_staff_only(event_types: list[dict]) -> bool:
    return any(event_type["name"] in STAFF_ONLY_TYPES for event_type in event_types)


def get_event_category_id(event_types: list[dict]) -> int:
    # Use the first Towson event type that maps to one of our categories
    for event_type in event_types:
        mapped = TOWSON_TO_CATEGORY.get(event_type["name"])
        if mapped:
            category_id = ensure_category_exists(mapped, create=True)
            if category_id is not None:
                return category_id

    # No event types, or none of them map -> fallback
    return ensure_category_exists(FALLBACK_CATEGORY, create=True)


def tag_upcoming_events() -> int:
    # Re-tag events that haven't ended, so interests added later reach them too
    with Session(engine) as session:
        events = session.exec(
            select(Event).where(
                Event.status == "active",
                _upcoming_clause(datetime.now(timezone.utc)),
            )
        ).all()
        return tag_events(session, list(events))
