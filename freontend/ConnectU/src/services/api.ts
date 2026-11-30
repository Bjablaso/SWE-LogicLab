import Constants from "expo-constants";
import {Event, EventSearchFilters} from "@/insterface/eventInterface";
import {supabase} from "@/services/supabase";
import {UserPicked} from "@/insterface/onboardingInterface";


export interface InterestSetUp {
    interest_id: number,
    name: string,
    category: string,        // e.g. "Technology"; the chips are grouped by it
}

// class InterestResponse(BaseModel):
// interest_id: int
// name: str
export interface ProfileCreationResponse {
    student_id: number,
    user_id: number, //need to be string
    email: string,
    display_name: string,
    role: string,
    university: string,
    interests: InterestSetUp[],
}

export interface LoginRequest {

}

// class LoginRequest(BaseModel):
// email: EmailStr
// password: str

// class StudentProfileResponse(BaseModel):
// student_id: int
// user_id: int
// email: str
// display_name: str
// university: str = "Towson University"
// interests: list[InterestResponse]


// ---------------------------------------------------------------- response types

// GET /api/auth/me: the logged-in user, as our backend knows them
export interface MeResponse {
    user_id: number;
    student_id: number;
    email: string;
    display_name: string;
    role: string;
}

// POST /api/students/{id}/onboarding
export interface OnboardingSaved {
    student_id: number;
    added_interest_ids: number[];
}

export interface EventResponseFront {
    event_id: number;
    title: string;
    description: string;
    category: string;
    start_datetime: string;          // ISO from the backend, e.g. "2026-11-20T22:00:00Z"
    end_datetime: string | null;
    location: string | null;
    capacity: number | null;
    spots_left: number | null;       // null = no capacity limit
    is_saved: boolean;
    is_rsvpd: boolean;
    is_recommended: boolean | null;  // null when not ranked (search / get_events)
    photo_url: string | null
    reason?: string | null;          // why an AI pick was chosen; only on recommended events
    published_at?: string | null;    // when the event was published, for the "Published date" sort
    last_viewed_at?: string | null;  // when this student last opened it, for "Recently viewed"
}

export interface StudentFeedSyncResponse {
    events: EventResponseFront[];    // full sync: everything; delta: only changed
    removed_ids: number[];
    order_ids: number[];
    recommended_ids: number[];
    saved_ids: number[];
    rsvp_ids: number[];
    sync_token: string;              // the cursor: send back as `since`
    full_sync: boolean;
}

export interface EventSearchResponse {
    events: EventResponseFront[];
    searched_at: string;          // freshness only, NOT a sync cursor
}

// EXPO_PUBLIC_API_URL=auto (or empty in development) means "the laptop running Expo, port 8000",
// so the address keeps working when the laptop's Wi-Fi IP changes
const DEV_BACKEND_PORT = 8000;

function devBackendUrl(): string | undefined {
    const expoHost = Constants.expoConfig?.hostUri?.split(":")[0];
    const webHost = typeof window !== "undefined" ? window.location?.hostname : undefined;
    const host = expoHost || webHost;
    return host ? `http://${host}:${DEV_BACKEND_PORT}` : undefined;
}

function resolveApiUrl(): string | undefined {
    const configured = process.env.EXPO_PUBLIC_API_URL?.trim();
    if (configured === "auto") {
        return devBackendUrl();
    }
    if (configured) {
        return configured.replace(/\/+$/, "");
    }
    return __DEV__ ? devBackendUrl() : undefined;   // release builds need a real URL
}

const API_URL = resolveApiUrl();

if (!API_URL) {
    throw new Error("EXPO_PUBLIC_API_URL is not configured");
}

// Every function below goes through this: it adds the logged-in user's token
async function request<T>(path: string, init?: RequestInit): Promise<T> {
    // The logged-in user's Supabase access token (Supabase refreshes it automatically)
    const {data} = await supabase.auth.getSession();
    const token = data.session?.access_token;

    const response = await fetch(`${API_URL}${path}`, {
        ...init,
        headers: {
            ...(init?.headers ?? {}),
            ...(token ? {Authorization: `Bearer ${token}`} : {}),
        },
    });

    if (!response.ok) {
        const body = await response.text();
        let detail: string | undefined;

        if (body) {
            try {
                const error = JSON.parse(body) as { detail?: unknown };
                if (typeof error.detail === "string") {
                    detail = error.detail;
                }
            } catch {
                detail = undefined;
            }
        }

        throw new Error(
            detail ?? `Request failed (${response.status} ${response.statusText})`,
        );
    }

    return (await response.json()) as T;
}


// ---------------------------------------------------------------- auth (bridge)

// GET /api/auth/me
// Called once after login: tells the app which student this token belongs to.
// The backend also creates the users/students rows on the very first call.
export async function getMe(): Promise<MeResponse> {
    return request<MeResponse>("/api/auth/me");
}


// ---------------------------------------------------------------- events

export async function getEvents(
    search?: string,
    categoryId?: number,
    studentId?: number,
): Promise<EventResponseFront[]> {
    const params = new URLSearchParams();

    if (search) {
        params.append("search", search);
    }

    if (categoryId !== undefined) {
        params.append("category_id", categoryId.toString());
    }

    if (studentId !== undefined) {
        params.append("student_id", studentId.toString());   // fills is_saved / is_rsvpd
    }

    const query = params.toString();
    return request<EventResponseFront[]>(`/api/events${query ? `?${query}` : ""}`);
}

// GET /api/events/{event_id}?student_id=...
// One event, wrapped (same shape as feed and search), with this student's saved/RSVP flags
export async function getEvent(
    studentId: number,
    eventId: number,
): Promise<EventResponseFront> {
    const params = new URLSearchParams();
    params.append("student_id", studentId.toString());   // fills is_saved / is_rsvpd

    return request<EventResponseFront>(`/api/events/${eventId}?${params.toString()}`);
}


// ---------------------------------------------------------------- student

// get student feed
export async function getStudentFeed(
    studentId: number,
    since?: string,
): Promise<StudentFeedSyncResponse> {
    const query = since ? `?since=${encodeURIComponent(since)}` : "";
    return request<StudentFeedSyncResponse>(`/api/students/${studentId}/feed${query}`);
}

// POST /api/students/{student_id}/events/{event_id}/view
// Records that the student opened this event and returns the latest version of it
export async function recordEventView(
    studentId: number,
    eventId: number,
): Promise<EventResponseFront> {
    return request<EventResponseFront>(
        `/api/students/${studentId}/events/${eventId}/view`,
        {method: "POST"},
    );
}

export async function saveEvent(studentId: number, eventId: number): Promise<EventResponseFront> {
    return request<EventResponseFront>(`/api/students/${studentId}/saved-events/${eventId}`, {method: "POST"});
}

export async function unsaveEvent(studentId: number, eventId: number): Promise<EventResponseFront> {
    return request<EventResponseFront>(`/api/students/${studentId}/saved-events/${eventId}`, {method: "DELETE"});
}

export async function getSavedEvents(studentId: number): Promise<EventResponseFront[]> {
    return request<EventResponseFront[]>(`/api/students/${studentId}/saved-events`);
}

export async function createRSVP(studentId: number, eventId: number): Promise<EventResponseFront> {
    return request<EventResponseFront>(`/api/students/${studentId}/rsvps/${eventId}`, {method: "POST"});
}

export async function cancelRSVP(studentId: number, eventId: number): Promise<EventResponseFront> {
    return request<EventResponseFront>(`/api/students/${studentId}/rsvps/${eventId}`, {method: "DELETE"});
}

export async function getRSVPs(studentId: number): Promise<EventResponseFront[]> {
    return request<EventResponseFront[]>(`/api/students/${studentId}/rsvps`);
}

export async function searchStudentEvents(
    studentId: number,
    filters: EventSearchFilters,
): Promise<EventSearchResponse> {
    const params = new URLSearchParams();
    if (filters.q) params.append("q", filters.q);
    if (filters.category) params.append("category", filters.category);
    if (filters.location) params.append("location", filters.location);
    if (filters.interest) params.append("interest", filters.interest);
    if (filters.startAfter) params.append("start_after", filters.startAfter.toISOString());
    if (filters.startBefore) params.append("start_before", filters.startBefore.toISOString());

    const query = params.toString();
    return request<EventSearchResponse>(
        `/api/students/${studentId}/events/search${query ? `?${query}` : ""}`,
    );
}

// Names for the filter dropdowns, so the app never hardcodes them
export async function getCategories(): Promise<string[]> {
    return request<string[]>("/api/students/categories/all");
}

export async function getInterests(): Promise<string[]> {
    const interests = await getAllInterests();
    return interests.map(interest => interest.name);
}

// ---------------------------------------------------------------- profile (Account page)

export async function getAllInterests(): Promise<InterestSetUp[]> {
    return request<InterestSetUp[]>("/api/students/interests/all");
}

export async function getStudentProfile(studentId: number): Promise<ProfileCreationResponse> {
    return request<ProfileCreationResponse>(`/api/students/${studentId}/profile`);
}

// Replaces the student's name and the whole list of interests
export async function updateStudentProfile(
    studentId: number,
    displayName: string,
    interestIds: number[],
): Promise<ProfileCreationResponse> {
    return request<ProfileCreationResponse>(`/api/students/${studentId}/profile`, {
        method: "PUT",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({display_name: displayName, interest_ids: interestIds}),
    });
}


// ---------------------------------------------------------------- onboarding

// POST /api/students/{id}/onboarding: save the picks from onboarding
export function sendOnboarding(studentId: number, picked: UserPicked) {
    return request<OnboardingSaved>(`/api/students/${studentId}/onboarding`, {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify(picked),
    });
}

// GET /api/students/{id}/onboarding: load the student's interests, grouped by category
export function getOnboarding(studentId: number) {
    return request<UserPicked>(`/api/students/${studentId}/onboarding`);
}