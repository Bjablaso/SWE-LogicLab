import requests
import datetime
import os
from sqlalchemy.sql.coercions import expect
from tzlocal import get_localzone
from apscheduler.schedulers.background import BackgroundScheduler
from dotenv import load_dotenv

from app.models import Event
from app.services.schedulerService import event_exists, insert_event, get_event_category_id
import logging
import time



load_dotenv()
localTimeZone = get_localzone()

url= "https://events.towson.edu/api/2/events"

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


def background_task_daily():
    page_num = 1
    while page_num is not None:
        response = requests.get(
            url,
            params={"days": 7, "page": page_num},
            timeout=30,
        )

        if not response.ok:
            print(f"The request failed with status {response.status_code}")
            break

        data = response.json()

        page = data["page"]
        print(
            f"Page {page['current']} of {page['total']}  -> {len(data['events'])} events  (next_page = {page['next_page']})")

        for item in data["events"]:
            event = item["event"]  # object

            id = 1_000_000_000 + (event["id"] % 1_147_483_647)

            if event_exists(id):
                logger.info("Event exist in database, skipping event.....")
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
                )

                logger.info("Loading new event into the database...")
                insert_event(newEvent)
                print(location)
            except Exception:
                logger.exception("Failed to load event %s, skipping", event.get("title"))
                continue

        page_num = page["next_page"]
        time.sleep(1)



def background_task_every_thirty_day():
    print("Background task Running Every 30 Day...")





scheduler = BackgroundScheduler(
    timezone=localTimeZone
)

scheduler.add_job(
    background_task_daily,
    trigger="cron",
    hour="0,12",
    minute=0,
    id="event_background_task",
    replace_existing=True,
    max_instances=1,
    #next_run_time=datetime.datetime.now(localTimeZone),

)



scheduler.start()