"""One-time backfill: published dates and type-based tags for Towson events already stored.

Events imported before the published_at column existed have no published date, and
their Towson type labels (Basketball, Music, ...) were never saved, so they missed
the type-based interest tags. This script asks Towson for its upcoming events again,
matches them to stored events by id, fills published_at where it is empty and adds
any missing tags. It writes to whatever DATABASE_URL points at, so run it on purpose,
from backend/:  python -m scripts.backfill_towson [days]
"""
import sys
import time
from datetime import datetime

import requests
from sqlmodel import Session

from app.api_event import EVENTS_URL, EVERY_THIRTY_DAYS
from app.database import engine
from app.models import Event
from app.services.event_tagging import tag_events

REQUEST_TIMEOUT_SECONDS = 30
PAUSE_BETWEEN_PAGES_SECONDS = 1     # same pace as the hourly importer


def stored_event_id(towson_id: int) -> int:
    """Our event_id for a Towson event (same formula as the importer in app/scheduler.py)."""
    return 1_000_000_000 + (towson_id % 1_147_483_647)


def fetch_towson_events(days: int) -> list[dict]:
    """Every Towson event in the next `days` days, page by page."""
    events = []
    page_num = 1
    while page_num is not None:
        response = requests.get(
            EVENTS_URL, params={"days": days, "page": page_num}, timeout=REQUEST_TIMEOUT_SECONDS
        )
        response.raise_for_status()
        data = response.json()
        events.extend(item["event"] for item in data["events"])
        page_num = data["page"]["next_page"]
        time.sleep(PAUSE_BETWEEN_PAGES_SECONDS)
    return events


def backfill(session: Session, towson_events: list[dict]) -> dict:
    """Fill missing published dates and add type-based tags. Returns counts for the summary."""
    counts = {"matched": 0, "dates_filled": 0, "tags_added": 0}
    for towson_event in towson_events:
        event = session.get(Event, stored_event_id(towson_event["id"]))
        if event is None:
            continue                    # not imported (staff-only, or the importer hasn't run)
        counts["matched"] += 1

        created_at = towson_event.get("created_at")
        if event.published_at is None and created_at:
            event.published_at = datetime.fromisoformat(created_at)
            session.add(event)
            counts["dates_filled"] += 1

        event_types = (towson_event.get("filters") or {}).get("event_types", [])
        type_names = [event_type["name"] for event_type in event_types]
        counts["tags_added"] += tag_events(session, [event], type_names)   # also commits
    session.commit()
    return counts


def main() -> None:
    days = int(sys.argv[1]) if len(sys.argv) > 1 else EVERY_THIRTY_DAYS
    towson_events = fetch_towson_events(days)
    with Session(engine) as session:
        counts = backfill(session, towson_events)
    print(
        f"Towson sent {len(towson_events)} events; {counts['matched']} are stored here. "
        f"Filled {counts['dates_filled']} published dates, added {counts['tags_added']} tags."
    )


if __name__ == "__main__":
    main()
