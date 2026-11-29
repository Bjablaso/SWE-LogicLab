

export interface LoginInterfaceProps {
    isAuthenticated: boolean;
    login: () => void;      // TODO: call after supabase.auth.signInWithPassword succeeds
    logout: () => void;
}