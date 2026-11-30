import AsyncStorage from "@react-native-async-storage/async-storage";
import {UserPicked} from "@/insterface/onboardingInterface";

const ONBOARDING_KEY = "onboarding:picked"

// Save what the user picked (survives closing the app)
export async function saveOnboarding(picked: UserPicked): Promise<void> {
    await AsyncStorage.setItem(ONBOARDING_KEY, JSON.stringify(picked));
}

// Get it back (null if nothing saved)
export async function loadOnboarding(): Promise<UserPicked | null> {
    const raw = await AsyncStorage.getItem(ONBOARDING_KEY);
    return raw ? (JSON.parse(raw) as UserPicked) : null;
}

// Remove it (after it's been sent to the backend)
export async function clearOnboarding(): Promise<void> {
    await AsyncStorage.removeItem(ONBOARDING_KEY);
}
