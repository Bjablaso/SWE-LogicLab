// @ts-ignore
import {supabase} from "@/services/supabase";
import {SignUpAnswers, SignUpDetails} from "@/insterface/loginInterface";

const ALLOWED_DOMAINS = ["@students.towson.edu", "@towson.edu"];

// Basic shape check: something@something.something (any domain)
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function signUpWithSupabase(details: SignUpDetails, answers?: SignUpAnswers): Promise<void> {
    const email = details.email.trim().toLowerCase();
    const secondaryEmail = details.secondaryEmail.trim().toLowerCase();

    // University email: must be Towson
    if (!ALLOWED_DOMAINS.some(d => email.endsWith(d))) {
        throw new Error("Use your Towson University email");
    }

    // Secondary email: optional, any domain, but must look like a real email
    if (secondaryEmail) {
        if (!EMAIL_PATTERN.test(secondaryEmail)) {
            throw new Error("Secondary email doesn't look valid");
        }
        if (secondaryEmail === email) {
            throw new Error("Secondary email must be different from your university email");
        }
    }

    const {data, error} = await supabase.auth.signUp({
        email,
        password: details.password,
        options: {
            data: {
                first_name: details.firstName.trim(),
                last_name: details.lastName.trim(),
                secondary_email: secondaryEmail || null,
                student_id: details.studentId.trim() || null,
                wants_organizer: details.isOrganizer,
                organization: details.isOrganizer ? details.organization.trim() : null,
                // read by the backend when it creates the student (starting interests)
                onboarding: answers ? {
                    departments: answers.departments,
                    interests: answers.interests,
                    format: answers.format,
                    free_times: answers.freeTimes,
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