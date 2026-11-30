// @ts-ignore
import {supabase} from "@/services/supabase";
import {SignUpAnswers, SignUpDetails} from "@/insterface/loginInterface";

const ALLOWED_DOMAINS = ["@students.towson.edu", "@towson.edu"];

export async function signUpWithSupabase(details: SignUpDetails, answers?: SignUpAnswers): Promise<void> {
    const email = details.email.trim().toLowerCase();

    // University email: must be Towson
    if (!ALLOWED_DOMAINS.some(d => email.endsWith(d))) {
        throw new Error("Use your Towson University email");
    }

    const {data, error} = await supabase.auth.signUp({
        email,
        password: details.password,
        options: {
            data: {
                first_name: details.firstName.trim(),
                last_name: details.lastName.trim(),
                student_id: details.studentId.trim() || null,
                // read by the backend when it creates the student (starting interests)
                onboarding: answers ? {
                    departments: answers.departments,
                    interests: answers.interests,
                } : null,
            },
        },
    });

    if (error) {
        throw new Error(error.message);
    }

    if (data.user && data.user.identities?.length === 0) {
        throw new Error("An account with this email already exists. Try logging in.");
    }
}

export async function signInWithSupabase(email: string, password: string): Promise<void> {
    const {error} = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
    });

    if (error) {
        if (error.message.toLowerCase().includes("email not confirmed")) {
            throw new Error("Confirm your email first. Check your Towson inbox for the link.");
        }
        throw new Error("Invalid email or password");
    }
}

export async function signOutWithSupabase(): Promise<void> {
    const {error} = await supabase.auth.signOut();
    if (error) {
        throw new Error(error.message);
    }
}