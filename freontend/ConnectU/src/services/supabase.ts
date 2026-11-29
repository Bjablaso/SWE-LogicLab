import "react-native-url-polyfill/auto";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {createClient} from "@supabase/supabase-js";
import {AppState, Platform} from "react-native";

const isServer = typeof window === "undefined";   // web pre-render: no window, no storage

export const supabase = createClient(
    process.env.EXPO_PUBLIC_SUPABASE_URL!,
    process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
        auth: {
            storage: isServer ? undefined : AsyncStorage,
            autoRefreshToken: !isServer,
            persistSession: !isServer,
            detectSessionInUrl: Platform.OS === "web",   // web: picks up the session from email links / OAuth redirects
        },
    },
);

if (Platform.OS !== "web") {
    AppState.addEventListener("change", state => {
        if (state === "active") supabase.auth.startAutoRefresh();
        else supabase.auth.stopAutoRefresh();
    });
}

// import { createServerClient } from "@supabase/ssr";
// import { cookies } from "next/headers";
//
// const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
// const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
//
// export const createClient = (cookieStore: Awaited<ReturnType<typeof cookies>>) => {
//     return createServerClient(
//         supabaseUrl!,
//         supabaseKey!,
//         {
//             cookies: {
//                 getAll() {
//                     return cookieStore.getAll()
//                 },
//                 setAll(cookiesToSet) {
//                     try {
//                         cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options))
//                     } catch {
//                         // The `setAll` method was called from a Server Component.
//                         // This can be ignored if you have middleware refreshing
//                         // user sessions.
//                     }
//                 },
//             },
//         },
//     );
// };

// import { createBrowserClient } from "@supabase/ssr";
//
// const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
// const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
//
// export const createClient = () =>
//     createBrowserClient(
//         supabaseUrl!,
//         supabaseKey!,
//     );