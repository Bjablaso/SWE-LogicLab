import {Link, Redirect, usePathname, type Href} from "expo-router";
import {Text, View} from "react-native";

export default function NotFound() {
    const pathname = usePathname();
    const lower = pathname.toLowerCase();

    // /Discover, /Saved, ... → /discover, /saved, ...
    if (lower !== pathname) {
        return <Redirect href={lower as Href}/>;
    }

    return (
        <View className="flex-1 items-center justify-center gap-4 bg-background">
            <Text className="text-title font-display text-baseFont">Page not found</Text>
            <Link href="/" className="text-body font-sans-bold text-accent underline">
                Go home
            </Link>
        </View>
    );
}