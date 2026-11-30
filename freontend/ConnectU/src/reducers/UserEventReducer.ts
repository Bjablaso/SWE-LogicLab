import {Event, EventAction, EventStore} from "@/insterface/eventInterface";
import {DiscoverSectionHeader} from "@/component/DiscoverSectionHeader";


export const userEvent : EventStore = {

    events: [],
    orderIds: [],
    recommendedIds: [],

    savedEventIds: [],
    attendingEventIds: [],
    searchResultIds: null,
    recomendedTitle: "Recommended for you",
    uptodateTitle: "Recommended for you"
}

const addId = (ids: number[], id: number) => (ids.includes(id) ? ids : [...ids, id]);
const removeId = (ids: number[], id: number) => ids.filter(x => x !== id);


export function userEventReducer(
    state: EventStore,
    action: EventAction
): EventStore {
    switch (action.type) {

        case "SAVED": {
            const id = action.payload.eventId;
            const targetEvent = state.events.find(event => event.eventId === id);

            // Event doesn't exist, is already saved, or is RSVP'd (can't save an RSVP'd event)
            if (!targetEvent || targetEvent.isSaved || targetEvent.isRsvpd) {
                return state;
            }

            return {
                ...state,
                events: state.events.map(event =>
                    event.eventId === id ? { ...event, isSaved: true } : event
                ),
                savedEventIds: addId(state.savedEventIds, id),
            };
        }

        case "UNSAVED": {
            const id = action.payload.eventId;
            const targetEvent = state.events.find(event => event.eventId === id);

            // Event doesn't exist or isn't saved
            if (!targetEvent || !targetEvent.isSaved) {
                return state;
            }

            return {
                ...state,
                events: state.events.map(event =>
                    event.eventId === id ? { ...event, isSaved: false } : event
                ),
                savedEventIds: removeId(state.savedEventIds, id),
            };
        }

        case "ATTEND": {
            const id = action.payload.eventId;
            const targetEvent = state.events.find(event => event.eventId === id);

            // Event doesn't exist or user is already attending
            if (!targetEvent || targetEvent.isRsvpd) {
                return state;
            }

            // RSVP, and if the event was saved, unsave it
            return {
                ...state,
                events: state.events.map(event =>
                    event.eventId === id ? { ...event, isRsvpd: true, isSaved: false } : event
                ),
                attendingEventIds: addId(state.attendingEventIds, id),
                savedEventIds: removeId(state.savedEventIds, id),
            };
        }

        case "UNATTEND": {
            const id = action.payload.eventId;
            const targetEvent = state.events.find(event => event.eventId === id);

            // Event doesn't exist or user isn't attending
            if (!targetEvent || !targetEvent.isRsvpd) {
                return state;
            }

            return {
                ...state,
                events: state.events.map(event =>
                    event.eventId === id ? { ...event, isRsvpd: false } : event
                ),
                attendingEventIds: removeId(state.attendingEventIds, id),
            };
        }

        case "SYNC_FEED": {
            const p = action.payload;

            // 1. Start from nothing (full sync) or the current cache (delta)
            const byId = new Map<number, Event>(
                p.fullSync ? [] : state.events.map(e => [e.eventId, e])
            );

            // 2. Add or replace changed events; drop cancelled ones
            p.events.forEach(e => byId.set(e.eventId, e));
            p.removedIds.forEach(id => byId.delete(id));

            // 3. The backend's order decides what's shown. Anything not in
            //    orderIds has ended, so it's dropped.
            const position = new Map(p.orderIds.map((id, i) => [id, i]));
            const saved = new Set(p.savedIds);
            const rsvpd = new Set(p.rsvpIds);
            const recommended = new Set(p.recommendedIds);

            const events = [...byId.values()]
                .filter(e => position.has(e.eventId))
                .map(e => ({
                    ...e,
                    // the student's own state comes in full every time, so apply it to all
                    isRsvpd: rsvpd.has(e.eventId),
                    isSaved: saved.has(e.eventId) && !rsvpd.has(e.eventId),
                    isRecommended: recommended.has(e.eventId),
                }))
                .sort((a, b) => position.get(a.eventId)! - position.get(b.eventId)!);

            return {
                ...state,
                events,
                orderIds: p.orderIds,
                recommendedIds: p.recommendedIds,
                // the backend's lists are the truth; RSVP wins over saved
                savedEventIds: p.savedIds.filter(id => !rsvpd.has(id)),
                attendingEventIds: p.rsvpIds,
            };
        }

        case "SEARCH_RESULTS": {
            const incoming = action.payload.events;
            const byId = new Map<number, Event>(state.events.map(e => [e.eventId, e]));

            // Merge into the cache by ID. Search doesn't rank, so keep the
            // cached isRecommended (the feed's recommended_ids is the truth).
            incoming.forEach(e => {
                const cached = byId.get(e.eventId);
                byId.set(e.eventId, {
                    ...e,
                    isRecommended: cached?.isRecommended ?? false,
                    reason: e.reason ?? cached?.reason,          // only the feed sends the pick's reason
                });
            });

            // Keep the feed's order for the cache; anything new goes at the end
            const position = new Map((state.orderIds ?? []).map((id, i) => [id, i]));
            const events = [...byId.values()].sort(
                (a, b) => (position.get(a.eventId) ?? Infinity) - (position.get(b.eventId) ?? Infinity)
            );

            return {
                ...state,
                events,
                // results keep the order the backend sent (by date)
                searchResultIds: incoming.map(e => e.eventId),
            };
        }

        case "CLEAR_SEARCH": {
            return { ...state, searchResultIds: null };
        }

        case "UPSERT_EVENT": {
            const incoming = action.payload.event;
            const id = incoming.eventId;
            const exists = state.events.some(e => e.eventId === id);

            const events = exists
                // replace, but keep the cached isRecommended (only the feed ranks)
                ? state.events.map(e => (e.eventId === id ? {...incoming, isRecommended: e.isRecommended, reason: incoming.reason ?? e.reason} : e))
                : [...state.events, incoming];

            return {
                ...state,
                events,
                savedEventIds: incoming.isSaved ? addId(state.savedEventIds, id) : removeId(state.savedEventIds, id),
                attendingEventIds: incoming.isRsvpd ? addId(state.attendingEventIds, id) : removeId(state.attendingEventIds, id),
            };
        }

        default:
            return state;
    }
}
