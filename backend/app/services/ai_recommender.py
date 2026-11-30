"""AI picks: choose a student's top events and say why, with a score-based fallback.

pick_events is the one public function. It serves cached picks while they are fresh,
otherwise builds up to CANDIDATE_LIMIT candidates (interest scores plus a Postgres
text match against the student's interest names), asks the model to choose and explain
PICK_COUNT of them, and saves the result. If the model is missing, slow or answers
badly, the best-scoring candidates are used instead and cached for a short time.
The prompt holds interest names and event text only, never student names or emails.
"""
import json
import logging
import os
from datetime import datetime, timedelta, timezone
from typing import Optional

from dotenv import load_dotenv
from google import genai
from google.genai import types
from sqlalchemy import func
from sqlmodel import Session, col, delete, select

from app.models import Event, EventInterest, Interest, Recommendation, StudentInterest

load_dotenv()

logger = logging.getLogger(__name__)

PICK_COUNT = 5
CANDIDATE_LIMIT = 20
PICKS_TTL_HOURS = int(os.getenv("PICKS_TTL_HOURS", "24"))
FALLBACK_TTL_MINUTES = 10         # minutes fallback picks last before the AI is retried
MIN_AI_TIMEOUT_SECONDS = 10.0     # the Gemini API rejects shorter deadlines
AI_TIMEOUT_SECONDS = max(
    MIN_AI_TIMEOUT_SECONDS, float(os.getenv("AI_TIMEOUT_SECONDS", "10"))
)
AI_MODEL = os.getenv("AI_MODEL", "gemini-3.1-flash-lite")
DESCRIPTION_CHARS = 300           # event text sent to the model, to keep replies fast
REASON_CHARS = 120
TEXT_MATCH_BONUS = 10.0           # added when the event text names one of the interests
SOON_REASON = "Coming up soon"


# ---------------------------------------------------------------- small helpers

def as_utc(moment: datetime) -> datetime:
    """The database returns naive datetimes; they are stored as UTC."""
    if moment.tzinfo is None:
        return moment.replace(tzinfo=timezone.utc)
    return moment


def student_interest_scores(session: Session, student_id: int) -> dict[str, float]:
    rows = session.exec(
        select(Interest.interest_name, StudentInterest.score)
        .join(StudentInterest, StudentInterest.interest_id == Interest.interest_id)
        .where(StudentInterest.student_id == student_id)
    ).all()
    return {name: score for name, score in rows}


def text_match_ids(
    session: Session, interest_names: list[str], event_ids: list[int]
) -> set[int]:
    """Events whose title or description mention any interest (full-text search)."""
    if not interest_names or not event_ids:
        return set()
    terms = " or ".join(f'"{name.replace(chr(34), "")}"' for name in interest_names)
    text = func.concat(Event.title, " ", Event.description)
    document = func.to_tsvector("english", text)
    rows = session.exec(
        select(Event.event_id).where(
            col(Event.event_id).in_(event_ids),
            document.op("@@")(func.websearch_to_tsquery("english", terms)),
        )
    ).all()
    return set(rows)


def rank_candidates(
    events: list[Event], scores: dict[int, float], text_ids: set[int]
) -> list[Event]:
    """Best signal first; events with no signal come soonest-first after them."""
    def candidate_score(event: Event) -> float:
        bonus = TEXT_MATCH_BONUS if event.event_id in text_ids else 0.0
        return scores.get(event.event_id, 0.0) + bonus

    return sorted(events, key=lambda e: (-candidate_score(e), e.start_datetime))


def best_interest_names(
    session: Session, student_id: int, event_ids: list[int]
) -> dict[int, str]:
    """For each event, the student's highest-scoring interest it is tagged with."""
    rows = session.exec(
        select(EventInterest.event_id, Interest.interest_name, StudentInterest.score)
        .join(Interest, Interest.interest_id == EventInterest.interest_id)
        .join(StudentInterest, StudentInterest.interest_id == Interest.interest_id)
        .where(
            StudentInterest.student_id == student_id,
            col(EventInterest.event_id).in_(event_ids),
        )
        .order_by(StudentInterest.score)
    ).all()
    # Rows run lowest score first, so the highest-scoring interest overwrites the rest
    return {event_id: name for event_id, name, _ in rows}


def template_reason(interest_name: Optional[str]) -> str:
    if interest_name is None:
        return SOON_REASON
    return f"Matches your interest: {interest_name}"


# ---------------------------------------------------------------- the model

def build_prompt(
    interest_scores: dict[str, float],
    candidates: list[Event],
    category_names: dict[int, str],
) -> str:
    interests = ", ".join(
        f"{name} ({score:.0f})" for name, score in interest_scores.items()
    )
    events = [
        {
            "event_id": e.event_id,
            "title": e.title,
            "category": category_names.get(e.category_id, "Other"),
            "starts": e.start_datetime.strftime("%Y-%m-%d %H:%M"),
            "description": (e.description or "")[:DESCRIPTION_CHARS],
        }
        for e in candidates
    ]
    return (
        f"A student's interests with scores out of 100: {interests}.\n"
        f"Choose the {PICK_COUNT} campus events below that suit them best, best first. "
        "Make the last pick something new outside their usual interests.\n"
        "Give each pick a reason of at most 12 words, addressed to the student.\n"
        'Reply with JSON only: {"picks": [{"event_id": 1, "reason": "..."}]}\n'
        f"Events:\n{json.dumps(events)}"
    )


def ask_model(prompt: str) -> str:
    """Send the prompt to the model and return its text; raises if it can't answer."""
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise RuntimeError("GEMINI_API_KEY is not set")
    client = genai.Client(
        api_key=api_key,
        http_options=types.HttpOptions(timeout=int(AI_TIMEOUT_SECONDS * 1000)),
    )
    response = client.models.generate_content(model=AI_MODEL, contents=prompt)
    return response.text or ""


def parse_picks(reply: str) -> list[dict]:
    """Pull the picks list out of the reply, which may wrap the JSON in text or fences."""
    start, end = reply.find("{"), reply.rfind("}")
    if start == -1 or end <= start:
        raise ValueError("Model reply has no JSON object")
    picks = json.loads(reply[start:end + 1]).get("picks")
    if not isinstance(picks, list):
        raise ValueError("Model reply has no picks list")
    return picks


def clean_picks(raw_picks: list[dict], valid_ids: set[int]) -> list[dict]:
    """Keep known events once each, in the model's order, with a short text reason."""
    picks, seen = [], set()
    for raw in raw_picks:
        event_id = raw.get("event_id") if isinstance(raw, dict) else None
        if isinstance(event_id, str) and event_id.isdigit():
            event_id = int(event_id)      # models sometimes send ids as text
        if event_id not in valid_ids or event_id in seen:
            continue
        seen.add(event_id)
        reason = str(raw.get("reason") or "").strip()[:REASON_CHARS]
        picks.append({"event_id": event_id, "reason": reason or None})
    return picks[:PICK_COUNT]


# ---------------------------------------------------------------- cache

def load_cached_picks(
    session: Session, student_id: int, now: datetime
) -> Optional[list[dict]]:
    """The student's saved picks, best first; None when missing or older than the TTL."""
    rows = session.exec(
        select(Recommendation)
        .where(Recommendation.student_id == student_id)
        .order_by(col(Recommendation.relevance_score).desc())
    ).all()
    if not rows:
        return None
    if now - as_utc(rows[0].generated_at) > timedelta(hours=PICKS_TTL_HOURS):
        return None
    return [{"event_id": r.event_id, "reason": r.reason} for r in rows]


def save_picks(session: Session, student_id: int, picks: list[dict],
               now: datetime, is_fallback: bool) -> None:
    """Replace the student's saved picks.

    relevance_score holds each pick's rank (highest = first) so the order survives.
    Fallback picks are saved with an earlier time so they expire after
    FALLBACK_TTL_MINUTES instead of PICKS_TTL_HOURS, and the AI is retried soon.
    """
    generated_at = now
    if is_fallback:
        age = timedelta(hours=PICKS_TTL_HOURS, minutes=-FALLBACK_TTL_MINUTES)
        generated_at = now - age

    session.exec(delete(Recommendation).where(Recommendation.student_id == student_id))
    for position, pick in enumerate(picks):
        session.add(Recommendation(
            student_id=student_id,
            event_id=pick["event_id"],
            relevance_score=float(len(picks) - position),
            reason=pick["reason"],
            generated_at=generated_at,
        ))
    session.commit()


def score_ranked_picks(
    session: Session, student_id: int, ranked: list[Event]
) -> list[dict]:
    top = ranked[:PICK_COUNT]
    names = best_interest_names(session, student_id, [e.event_id for e in top])
    return [
        {"event_id": e.event_id, "reason": template_reason(names.get(e.event_id))}
        for e in top
    ]


def top_up(picks: list[dict], extra: list[dict]) -> list[dict]:
    """Fill picks to PICK_COUNT from extra, skipping events already picked."""
    chosen = {p["event_id"] for p in picks}
    filled = list(picks)
    for pick in extra:
        if len(filled) >= PICK_COUNT:
            break
        if pick["event_id"] not in chosen:
            filled.append(pick)
    return filled[:PICK_COUNT]


# ---------------------------------------------------------------- public

def pick_events(
    session: Session,
    student_id: int,
    open_events: list[Event],
    scores: dict[int, float],
    category_names: dict[int, str],
    now: datetime,
) -> list[dict]:
    """Up to PICK_COUNT picks as {"event_id", "reason"}, best first.

    open_events are the upcoming events the student can still join; scores maps
    event_id to the student's combined interest score for it.
    """
    open_ids = {e.event_id for e in open_events}
    interest_scores = student_interest_scores(session, student_id)
    text_ids = text_match_ids(session, list(interest_scores), list(open_ids))
    ranked = rank_candidates(open_events, scores, text_ids)
    score_picks = score_ranked_picks(session, student_id, ranked)

    cached = load_cached_picks(session, student_id, now)
    if cached is not None:
        still_open = [p for p in cached if p["event_id"] in open_ids]
        return top_up(still_open, score_picks)

    if not interest_scores or not open_events:
        # Nothing to personalize with yet: show what's soonest, and skip the model
        return score_picks

    candidates = ranked[:CANDIDATE_LIMIT]
    try:
        reply = ask_model(build_prompt(interest_scores, candidates, category_names))
        raw_picks = parse_picks(reply)
    except Exception as error:      # any model failure falls back to score picks
        logger.warning("AI picks unavailable, using score picks: %s", error)
        save_picks(session, student_id, score_picks, now, is_fallback=True)
        return score_picks

    picks = top_up(clean_picks(raw_picks, {e.event_id for e in candidates}), score_picks)
    save_picks(session, student_id, picks, now, is_fallback=False)
    return picks
