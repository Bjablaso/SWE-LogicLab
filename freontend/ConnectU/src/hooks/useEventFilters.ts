import {useEffect, useState, useSyncExternalStore} from "react";
import {useEventContext} from "@/context/useEventContext";
import {DEFAULT_FILTERS, FilterValues, OPTIONS} from "@/component/FilterPanel";
import {Event, EventSearchFilters} from "@/insterface/eventInterface";
import {getCategories, getInterests} from "@/services/api";

// Sorts the app does itself, using fields the backend sends with every event
const SORT_OPTIONS = ["Event date", "Title", "Published date", "Availability", "Recently viewed"];

// ---------------------------------------------------------------- one shared filter state
// The mobile panel, the web bar and the search box all read and change the same values

let current: FilterValues | null = null;    // filled on first read
const listeners = new Set<() => void>();

function readFilters(): FilterValues {
    return (current ??= {...DEFAULT_FILTERS});
}

function writeFilters(next: FilterValues) {
    current = next;
    listeners.forEach(listener => listener());
}

function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

// ---------------------------------------------------------------- dropdown lists from the backend

let loadedLists: Promise<{category: string[]; interest: string[]}> | null = null;

function loadLists() {
    loadedLists ??= Promise.all([getCategories(), getInterests()])
        .then(([categories, interests]) => ({
            category: ["All", ...categories],
            interest: ["All", ...interests],
        }))
        .catch(err => {
            console.log("Loading filter lists failed:", err);
            loadedLists = null;                 // try again next time a filter opens
            return {category: OPTIONS.category, interest: OPTIONS.interest};
        });
    return loadedLists;
}

// ---------------------------------------------------------------- sorting (done in the app)

function startKey(event: Event) {
    return `${event.eventDate} ${event.startTime}`;
}

function spotsKey(event: Event) {
    return event.capacity > 0 ? event.spotsLeft : Number.MAX_SAFE_INTEGER;   // open events last
}

// Events without the time (never viewed, or published before we stored it) always go last
function compareTimes(a: string | undefined, b: string | undefined, ascending: boolean) {
    if (!a || !b) return (a ? 0 : 1) - (b ? 0 : 1);
    return ascending ? a.localeCompare(b) : b.localeCompare(a);
}

export function sortEvents(events: Event[], sortBy: string, ascending: boolean): Event[] {
    const compare: Record<string, (a: Event, b: Event) => number> = {
        "Event date": (a, b) => startKey(a).localeCompare(startKey(b)),
        Title: (a, b) => a.title.localeCompare(b.title),
        Availability: (a, b) => spotsKey(a) - spotsKey(b),
    };
    if (sortBy === "Published date") {
        return [...events].sort((a, b) => compareTimes(a.publishedAt, b.publishedAt, ascending));
    }
    if (sortBy === "Recently viewed") {
        return [...events].sort((a, b) => compareTimes(a.lastViewedAt, b.lastViewedAt, ascending));
    }
    if (!compare[sortBy]) return events;
    const sorted = [...events].sort(compare[sortBy]);
    return ascending ? sorted : sorted.reverse();
}

// ---------------------------------------------------------------- the hook

export function useEventFilters() {
    const {searchEvents, clearSearch, lastSearch} = useEventContext();
    const filters = useSyncExternalStore(subscribe, readFilters, readFilters);
    const [lists, setLists] = useState({category: OPTIONS.category, interest: OPTIONS.interest});

    useEffect(() => {
        let active = true;
        loadLists().then(loaded => active && setLists(loaded));
        return () => {
            active = false;
        };
    }, []);

    const options = {...OPTIONS, ...lists, sortBy: SORT_OPTIONS};

    function setFilters(update: FilterValues | ((previous: FilterValues) => FilterValues)) {
        writeFilters(typeof update === "function" ? update(readFilters()) : update);
    }

    // Search the backend with the text and the chosen filters; nothing chosen = back to the feed
    function search(q: string | undefined, values: FilterValues = readFilters()) {
        const query: EventSearchFilters = {};
        if (q) query.q = q;
        if (values.category !== "All") query.category = values.category;
        if (values.interest !== "All") query.interest = values.interest;

        if (Object.keys(query).length === 0) {
            clearSearch();
        } else {
            searchEvents(query);
        }
    }

    // Keep the last search text and apply the filters on top of it
    function applyFilters(values: FilterValues = readFilters()) {
        search(lastSearch?.q, values);
    }

    function clearFilters() {
        writeFilters({...DEFAULT_FILTERS});
        search(lastSearch?.q, DEFAULT_FILTERS);
    }

    return {filters, setFilters, options, search, applyFilters, clearFilters};
}
