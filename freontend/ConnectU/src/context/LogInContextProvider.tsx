import {LoginContext} from "@/context/LogInContext";
import {useEffect, useReducer, useState} from "react";
import type {Session} from "@supabase/supabase-js";
import {SignUpDetails} from "@/insterface/loginInterface";
import {supabase} from "@/services/supabase";
import {
    signInWithSupabase,
    signOutWithSupabase,
    signUpWithSupabase,
} from "@/services/authService";
import {initialOnboarding, onboardingReducer} from "@/reducers/onboardingReducer";
import {getMe, getOnboarding, sendOnboarding} from "@/services/api";
import {clearOnboarding, loadOnboarding} from "@/services/InterestStore";

interface LogInContextProps {
    children?: React.ReactNode;
}

export const LoginContextProvider = ({children}: LogInContextProps) => {
    // The Supabase user session: null = logged out
    const [session, setSession] = useState<Session | null>(null);
    const [onboardingState, dispatch] = useReducer(onboardingReducer, initialOnboarding);

    // True until we know whether a saved session exists (avoids flashing the login screen)
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        // 1. On app start: restore a saved session, if any
        supabase.auth.getSession().then(({data}) => {
            setSession(data.session);
            setIsLoading(false);
        });

        // 2. Keep in sync: login, logout, token refresh, expired session
        const {data: listener} = supabase.auth.onAuthStateChange((_event, newSession) => {
            setSession(newSession);
        });

        return () => listener.subscription.unsubscribe();
    }, []);

    // After login: send any unsent picks from storage, then load the student's interests into the reducer
    useEffect(() => {
        if (!session) return;
        let cancelled = false;

        (async () => {
            try {
                const me = await getMe();
                if (cancelled) return;
                dispatch({type: "ADD_USER_ID", payload: {user_id: me.student_id}});

                // 1. Storage first: picks saved during onboarding that never reached the backend
                const saved = await loadOnboarding();
                if (saved && saved.interest.length > 0) {
                    try {
                        await sendOnboarding(me.student_id, {...saved, userID: me.student_id});
                        await clearOnboarding();
                    } catch (e) {
                        console.warn("Could not send onboarding, using stored picks:", e);
                        if (!cancelled) dispatch({type: "RETRIEVE_ONBOARDING", payload: saved});
                        return;
                    }
                }

                // 2. Backend: what's actually saved for this student
                const fromBackend = await getOnboarding(me.student_id);
                if (!cancelled) dispatch({type: "RETRIEVE_ONBOARDING", payload: fromBackend});
            } catch (e) {
                console.warn("Could not load interests:", e);
            }
        })();

        return () => {
            cancelled = true;
        };
    }, [session?.user.id]);

    async function signUpHandler(details: SignUpDetails) {
        // Creates the account in Supabase and sends the confirmation email.
        // No session yet: the user confirms the email, then logs in.
        await signUpWithSupabase(details);
    }

    async function loginHandler(email: string, password: string) {
        // On success, onAuthStateChange sets the session -> isAuthenticated becomes true
        await signInWithSupabase(email, password);
    }

    async function logoutHandler() {
        // Clears the saved session -> onAuthStateChange sets session to null
        await signOutWithSupabase();
        dispatch({type: "RETRIEVE_ONBOARDING", payload: initialOnboarding});   // clear the last user's picks
    }

    return (
        <LoginContext.Provider
            value={{
                isAuthenticated: session !== null,
                isLoading,
                session,
                login: loginHandler,
                logout: logoutHandler,
                signUp: signUpHandler,
                dispatch,
                onboardingState,
            }}
        >
            {children}
        </LoginContext.Provider>
    );
};