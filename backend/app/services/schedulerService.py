import logging
from sqlmodel import Session, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import SQLAlchemyError
from app.database import engine
from app.models import Event, Category

logger = logging.getLogger(__name__)

FALLBACK_CATEGORY = "Student Life"

def event_exists(event_id: int) -> bool:
    logger.info("Checking Supabase for event_id=%s", event_id)

    with Session(engine) as session:
        exists = session.get(Event, event_id) is not None

    logger.info("Supabase lookup: event_id=%s, exists=%s", event_id, exists)
    return exists

# app/services/schedulerService.py
# Uses the Session, engine, and Event imports you already have.
def insert_event(event: Event) -> int:
    with Session(engine) as session:
        session.add(event)
        session.commit()
        session.refresh(event)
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


def get_event_category_id(event_types: list[dict]) -> int:
    if not event_types:
        return ensure_category_exists(FALLBACK_CATEGORY, create=True)

    for event_type in event_types:
        category_id = ensure_category_exists(event_type["name"])
        if category_id is not None:
            return category_id

    return ensure_category_exists(event_types[0]["name"], create=True)

