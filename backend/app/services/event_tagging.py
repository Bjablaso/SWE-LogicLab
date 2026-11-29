"""Interest tags for events, used by the Towson importer and the backfill script.

Towson sends no tags, so we tag each event two ways: every interest that belongs
to the event's category, and every interest whose name appears as a whole word in
the title or description. Tags feed the Interest filter, interest scores and AI
picks. The functions take a session so the importer, scripts and tests can share them.
"""
import re

from sqlalchemy.dialects.postgresql import insert
from sqlmodel import Session, select

from app.models import Event, EventInterest, Interest


def name_in_text(name: str, text: str) -> bool:
    # Whole word, any case; a plural "s" counts too ("Clouds" matches, "cloudy" does not)
    pattern = rf"\b{re.escape(name)}s?\b"
    return re.search(pattern, text, flags=re.IGNORECASE) is not None


def matching_interest_ids(interests: list[Interest], event: Event) -> set[int]:
    text = f"{event.title} {event.description or ''}"
    matches = set()
    for interest in interests:
        same_category = interest.category_id == event.category_id
        if same_category or name_in_text(interest.interest_name, text):
            matches.add(interest.interest_id)
    return matches


def tag_events(session: Session, events: list[Event]) -> int:
    """Add missing interest tags to the given events and return how many tags were added.

    Existing tags are kept, so running it twice adds nothing the second time.
    """
    interests = list(session.exec(select(Interest)).all())
    added = 0
    for event in events:
        for interest_id in matching_interest_ids(interests, event):
            statement = (
                insert(EventInterest)
                .values(event_id=event.event_id, interest_id=interest_id)
                .on_conflict_do_nothing(index_elements=["event_id", "interest_id"])
                .returning(EventInterest.interest_id)
            )
            # RETURNING gives a row only when the tag was new
            added += len(session.execute(statement).all())
    session.commit()
    return added
