import requests
import datetime
import logging
import time
from tzlocal import get_localzone
from apscheduler.schedulers.background import BackgroundScheduler

from app.models import Event
from app.services.schedulerService import (
    event_exists, insert_event, get_event_category_id, is_staff_only, tag_upcoming_events,
)
from app.api_event import EVENTS_URL, EVERY_SEVEN_DAYS, EVERY_THIRTY_DAYS


localTimeZone = get_localzone()

logger = logging.getLogger(__name__)


def locationString(*part: str | None, sept: str = ", ") -> str | None:
    returnString = ""
    for item in part:
        if not item:              # skips None and ""
            continue
        if returnString:          # only add separator if something is already there
            returnString += sept
        returnString += item.strip()

    return returnString or None


def background_task_daily(days: int = EVERY_SEVEN_DAYS):
    page_num = 1
    while page_num is not None:
        response = requests.get(
            EVENTS_URL,
            params={"days": days, "page": page_num},
            timeout=30,
        )

        if not response.ok:
            print(f"The request failed with status {response.status_code}")
            break

        data = response.json()

        page = data["page"]
        print(
            f"[{days} days] Page {page['current']} of {page['total']}  -> {len(data['events'])} events  (next_page = {page['next_page']})")

        for item in data["events"]:
            event = item["event"]  # object

            id = 1_000_000_000 + (event["id"] % 1_147_483_647)

            if event_exists(id):
                logger.info("Event exist in database, skipping event.....")
                continue

            if is_staff_only(event["filters"].get("event_types", [])):
                logger.info("Staff-only event, skipping: %s", event.get("title"))
                continue

            try:
                title = event["title"]
                event_type = event["experience"]
                description = event["description_text"] or " "

                geoEvent = event["geo"]
                location = locationString(geoEvent["street"], event["room_number"],
                                          geoEvent["city"], geoEvent["state"], geoEvent["country"],
                                          geoEvent["zip"])

                instances = event["event_instances"]
                eventStart = datetime.datetime.fromisoformat(instances[0]["event_instance"]["start"]) if instances else None
                eventEnd = datetime.datetime.fromisoformat(instances[0]["event_instance"]["end"]) if instances and instances[0]["event_instance"]["end"] else None
                if eventStart is None:
                    logger.warning("No start time for event %s, skipping", title)
                    continue

                photoUrl = event["photo_url"] or " "
                created_at = event.get("created_at")    # when Towson published it
                type_names = [t["name"] for t in event["filters"].get("event_types", [])]

                newEvent = Event(
                    event_id=id,
                    organizer_id=None,
                    category_id=get_event_category_id(event["filters"].get("event_types", [])),
                    title=title,
                    description=description,
                    start_datetime=eventStart,
                    end_datetime=eventEnd,
                    location=location,
                    capacity=None,
                    status="active",
                    photo_url=photoUrl,
                    source="Towson University",
                    published_at=datetime.datetime.fromisoformat(created_at) if created_at else None,
                )

                logger.info("Loading new event into the database...")
                insert_event(newEvent, type_names)
                print(location)
            except Exception:
                logger.exception("Failed to load event %s, skipping", event.get("title"))
                continue

        page_num = page["next_page"]
        time.sleep(1)

    # New interests reach events imported earlier
    logger.info("Added %s interest tags to upcoming events", tag_upcoming_events())


def background_task_every_thirty_day():
    print("Background task Running Every 30 Day...")
    background_task_daily(EVERY_THIRTY_DAYS)


scheduler = BackgroundScheduler(
    timezone=localTimeZone
)

scheduler.add_job(
    background_task_daily,
    trigger="cron",
    hour="*",
   # hour="0,12",
    minute=0,
    id="event_background_task",
    replace_existing=True,
    max_instances=1,
    #next_run_time=datetime.datetime.now(localTimeZone),

)

scheduler.add_job(
    background_task_every_thirty_day,
    trigger="interval",
    days=EVERY_THIRTY_DAYS,
    id="event_background_task_thirty_days",
    replace_existing=True,
    max_instances=1,
    #next_run_time=datetime.datetime.now(localTimeZone),
)


scheduler.start()