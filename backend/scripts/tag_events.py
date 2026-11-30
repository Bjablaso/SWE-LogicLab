"""One-time backfill: add interest tags to events that are already in the database.

New Towson events are tagged when the importer inserts them; events imported
earlier have no tags. This script tags every event using the same rules
(app/services/event_tagging.py). It writes to whatever DATABASE_URL points at,
so run it on purpose, from backend/:  python -m scripts.tag_events
"""
from sqlmodel import Session, select

from app.database import engine
from app.models import Event
from app.services.event_tagging import tag_events


def main() -> None:
    with Session(engine) as session:
        events = list(session.exec(select(Event)).all())
        added = tag_events(session, events)
    print(f"Checked {len(events)} events, added {added} interest tags.")


if __name__ == "__main__":
    main()
