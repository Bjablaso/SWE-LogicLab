import type { ReactNode } from "react";
import {View, Text, Pressable, StyleSheet, Platform} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter, usePathname, type Href } from "expo-router";
import AntDesign from "@expo/vector-icons/AntDesign";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import FontAwesome6 from "@expo/vector-icons/FontAwesome6";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useTheme } from '@/hooks/use-theme';

//import { cssInterop } from 'nativewind';

type Tab = {
    href: string;
    label: string;
    icon: (color: string) => ReactNode;
};

// cssInterop(AntDesign, {
//     className: { target: 'style', nativeStyleToProp: { fontSize: 'size', color: true } },
// });
// href must match your file names exactly (capital letters)
const TABS: Tab[] = [
    {
        href: "/discover",
        label: "Discover",
        icon: (c) => <AntDesign name="compass" size={24} color={c} />,
    },
    {
        href: "/saved",
        label: "Saved",
        icon: (c) => <MaterialIcons name="bookmark-outline" size={24} color={c} />,
    },
    {
        href: "/attending",
        label: "Attending",
        icon: (c) => <FontAwesome6 name="calendar-check" size={22} color={c} />,
    },
    {
        href: "/account",
        label: "Account",
        icon: (c) => <Ionicons name="person-outline" size={24} color={c} />,
    },
];

export function Navbar() {
    const insets = useSafeAreaInsets();
    const router = useRouter();
    const pathname = usePathname();
    const { colors } = useTheme();
    const fontColor = colors.baseFont
    // OK: this is inside the provider



    return (
        <View
            style={[
                styles.bar,
                { height: 74 + insets.bottom, paddingBottom: insets.bottom,
                backgroundColor: colors.background,
                    shadowColor: colors.baseGray100,
                    shadowOffset: {
                        width: 0,
                        height: -4, // negative = shadow goes UP
                    },
                    shadowOpacity: 0.2,
                    shadowRadius: 6,
                    elevation: 8, // Android

                },


            ]}
        >
            {TABS.map((tab) => {
                const path = "/" + tab.href.replace(/^\//, "").toLowerCase();   // always "/discover", "/saved", ...
                const focused = pathname.toLowerCase() === path;

                const color = focused
                    ? colors.accent
                    : colors.baseFont;

                return (
                    <Pressable
                        key={tab.href}
                        style={styles.item}
                        onPress={() => {
                            if (Platform.OS === "web") (document.activeElement as HTMLElement | null)?.blur();   // let go of focus before the screen hides
                            router.navigate(tab.href as Href);
                        }}
                        accessibilityRole="button"
                        accessibilityState={focused ? { selected: true } : {}}
                        accessibilityLabel={tab.label}
                    >
                        {tab.icon(color)}
                        <Text style={[styles.label, { color }]}>{tab.label}</Text>
                    </Pressable>
                );
            })}
        </View>
    );
}

const styles = StyleSheet.create({
    bar: {
        flexDirection: "row",
        alignItems: "center",
        //color: colors.baseFont
      //  borderTopWidth: 1,
       // borderColor: "#ddd",
       // backgroundColor: "green",
    },
    item: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        gap: 4,
    },
    label: { fontSize: 12 },

});