import {sortEvents} from "@/hooks/useEventFilters";
import {Event} from "@/insterface/eventInterface";

// Sorting never talks to Supabase; skip creating the login client (it needs native storage)
jest.mock("@/services/supabase", () => ({supabase: {}}));

function makeEvent(eventId: number, title: string, eventDate: string, capacity: number, spotsLeft: number): Event {
    return {
        eventId, title, description: "", category: "Arts", eventDate, startTime: "10:00", endTime: "11:00",
        format: "in_person", location: "TBA", capacity, spotsLeft,
        isSaved: false, isRsvpd: false, isRecommended: false,
    };
}

const events = [
    makeEvent(1, "Yoga", "2026-12-03", 0, 0),        // open event, no limit
    makeEvent(2, "Art Show", "2026-12-01", 50, 40),
    makeEvent(3, "Mixer", "2026-12-02", 20, 2),
];

const ids = (list: Event[]) => list.map(e => e.eventId);

test("sorts by date, title and spots left, both ways", () => {
    expect(ids(sortEvents(events, "Event date", true))).toEqual([2, 3, 1]);
    expect(ids(sortEvents(events, "Title", true))).toEqual([2, 3, 1]);
    expect(ids(sortEvents(events, "Title", false))).toEqual([1, 3, 2]);
    expect(ids(sortEvents(events, "Availability", true))).toEqual([3, 2, 1]);
});

test("an unknown sort keeps the order", () => {
    expect(ids(sortEvents(events, "Venue", true))).toEqual([1, 2, 3]);
});

test("sorts by published and viewed times, events without a time last", () => {
    const timed = [
        {...events[0], publishedAt: "2026-11-20T10:00:00Z"},
        {...events[1]},                                         // never viewed, no published time
        {...events[2], publishedAt: "2026-11-25T10:00:00Z", lastViewedAt: "2026-11-28T09:00:00Z"},
    ];
    expect(ids(sortEvents(timed, "Published date", false))).toEqual([3, 1, 2]);
    expect(ids(sortEvents(timed, "Published date", true))).toEqual([1, 3, 2]);
    expect(ids(sortEvents(timed, "Recently viewed", false))).toEqual([3, 1, 2]);
});
