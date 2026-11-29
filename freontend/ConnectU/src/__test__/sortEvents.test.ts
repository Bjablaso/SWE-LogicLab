import {sortEvents} from "@/hooks/useEventFilters";
import {Event} from "@/insterface/eventInterface";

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
    expect(ids(sortEvents(events, "Recently viewed", true))).toEqual([1, 2, 3]);
});
