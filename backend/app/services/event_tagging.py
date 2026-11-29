"""Interest tags for events, used by the Towson importer and the backfill script.

Towson sends no tags, so we tag each event three ways: every interest that belongs
to the event's category, every interest whose name appears as a whole word in
the title or description, and interests named by its Towson event types (the
dictionary below). Tags feed the Interest filter, interest scores and AI
picks. The functions take a session so the importer, scripts and tests can share them.
"""
import re

from sqlalchemy.dialects.postgresql import insert
from sqlmodel import Session, select

from app.models import Event, EventInterest, Interest


# Towson event-type labels that name one of our interests. Athletics teams other
# than these three need no entry: their events already get "Sports" from the
# Sports category. Audience labels (Students, Virtual, ...) map to nothing.
SUBTYPE_TO_INTEREST = {
    "Men's Basketball": "Basketball",
    "Women's Basketball": "Basketball",
    "Football": "Football",
    "Men's Soccer": "Soccer",
    "Women's Soccer": "Soccer",
    "A&C-Art": "Art",
    "A&C-Asian Art": "Art",
    "Fine Art": "Art",
    "Exhibition": "Art",
    "A&C-Dance": "Dance",
    "Dance Concert": "Dance",
    "A&C-Films": "Film",
    "Film": "Film",
    "A&C-Music": "Music",
    "A&C-Theatre": "Theatre",
    "A&C-Lectures&Debates": "Lecture",
    "Lectures": "Lecture",
    "Debate": "Lecture",
    "Seminar": "Lecture",
    "Academic Seminar": "Lecture",
    "Study Abroad and Away": "Study Abroad",
    "Tutoring & Learning Center Workshop": "Tutoring",
    "Research": "Research",
    "Career/Professional Development": "Career",
    "Recreation": "Fitness",
}


def name_in_text(name: str, text: str) -> bool:
    # Whole word, any case; a plural "s" counts too ("Clouds" matches, "cloudy" does not)
    pattern = rf"\b{re.escape(name)}s?\b"
    return re.search(pattern, text, flags=re.IGNORECASE) is not None


def matching_interest_ids(
    interests: list[Interest], event: Event, type_names: list[str] = ()
) -> set[int]:
    text = f"{event.title} {event.description or ''}"
    from_types = {SUBTYPE_TO_INTEREST[name] for name in type_names if name in SUBTYPE_TO_INTEREST}
    matches = set()
    for interest in interests:
        same_category = interest.category_id == event.category_id
        if (
            same_category
            or interest.interest_name in from_types
            or name_in_text(interest.interest_name, text)
        ):
            matches.add(interest.interest_id)
    return matches


def tag_events(session: Session, events: list[Event], type_names: list[str] = ()) -> int:
    """Add missing interest tags to the given events and return how many tags were added.

    type_names are Towson event-type labels, used by the importer for one event at a
    time; they aren't stored, so later re-tagging uses category and text only.
    Existing tags are kept, so running it twice adds nothing the second time.
    """
    interests = list(session.exec(select(Interest)).all())
    added = 0
    for event in events:
        for interest_id in matching_interest_ids(interests, event, type_names):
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
