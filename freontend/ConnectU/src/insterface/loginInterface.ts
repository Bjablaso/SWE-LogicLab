import type {Session} from "@supabase/supabase-js";

// Sign-up questions (Onboarding), saved with the account so the backend can set starting interests
export interface SignUpAnswers {
    departments: string[];
    interests: string[];
    format: string;
    freeTimes: string[];
}

// Everything the sign-up form collects (both steps)
export interface SignUpDetails {
    firstName: string;
    lastName: string;
    email: string;             // university email (must be Towson)
    secondaryEmail: string;    // optional, any domain ("" if empty)
    isOrganizer: boolean;
    organization: string;      // only used when isOrganizer is true
    studentId: string;         // optional ("" if empty)
    password: string;
}

// What LoginContext provides to the app
export interface LoginInterfaceProps {
    isAuthenticated: boolean;
    isLoading: boolean;                 // true while checking for a saved session
    session: Session | null;            // session.access_token is sent to the backend
    login: (email: string, password: string) => Promise<void>;
    logout: () => Promise<void>;
    signUp: (details: SignUpDetails, answers?: SignUpAnswers) => Promise<void>;
}