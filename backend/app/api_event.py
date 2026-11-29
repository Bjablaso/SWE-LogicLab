"""
Towson (Localist) event API settings, loaded from .env.

Builds:  EVENT_API / API / TOWSONUMBER / ACTION
   ->    https://events.towson.edu/api/2/events
"""
import os

from dotenv import load_dotenv

load_dotenv()


def _require(name: str) -> str:
    value = os.getenv(name)
    if not value:
        raise RuntimeError(f"{name} is not configured in .env")
    return value.strip()


EVENT_API = _require("EVENT_API").rstrip("/")     # https://events.towson.edu
API = _require("API")                             # api
TOWSONUMBER = _require("TOWSONUMBER")             # 2  (Localist API version)
ACTION = _require("ACTION")                       # events
DIVIDER = os.getenv("DIVIDER", "/")               # /

EVERY_SEVEN_DAYS = int(_require("EVERY_SEVEN_DAYS"))     # 7
EVERY_THIRTY_DAYS = int(_require("EVERY_THIRTY_DAYS"))   # 30

# https://events.towson.edu/api/2/events
EVENTS_URL = DIVIDER.join([EVENT_API, API, TOWSONUMBER, ACTION])