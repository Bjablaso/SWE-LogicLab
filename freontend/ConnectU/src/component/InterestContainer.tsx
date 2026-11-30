import { View, Text, Pressable } from "react-native";
import type { ComponentProps } from "react";
import { Ionicons } from "@expo/vector-icons";
import { DiscoverSectionHeader } from "./DiscoverSectionHeader";
import { useTheme } from "@/hooks/use-theme";
import type { InterestSetUp } from "@/services/api";

type IoniconName = ComponentProps<typeof Ionicons>["name"];

/* ---------- Icon map: one per backend category ---------- */
const DEFAULT_ICON: IoniconName = "pricetag-outline";
const iconMap: Record<string, IoniconName> = {
    Academic: "book-outline",
    Arts: "color-palette-outline",
    Career: "briefcase-outline",
    Sports: "trophy-outline",
    "Student Life": "people-outline",
    Technology: "laptop-outline",
    Wellness: "heart-outline",
};

const DESCRIPTION =
    "Tap an interest to add or remove it; it saves right away. Events you open, save or RSVP to " +
    "add their interests here too. We use these to recommend events to you.";

/* ---------- 1. InterestChip: one tappable pill ---------- */
interface InterestChipProps {
    label: string;
    selected: boolean;
    onPress: () => void;
}

const InterestChip = ({ label, selected, onPress }: InterestChipProps) => (
    <Pressable
        onPress={onPress}
        accessibilityRole="checkbox"
        accessibilityLabel={label}
        accessibilityState={{ checked: selected }}
        aria-checked={selected}
        className={`rounded-full px-4 py-2 border ${
            selected ? "bg-yellow-400 border-yellow-400" : "bg-transparent border-neutral-700"
        }`}
    >
        <Text className={`text-base font-bold ${selected ? "text-black" : "text-baseFont"}`}>
            {label}
        </Text>
    </Pressable>
);

/* ---------- 2. CategoryHeader: icon + category name ---------- */
const CategoryHeader = ({ name }: { name: string }) => {
    const { colors } = useTheme();
    return (
        <View className="flex-row items-center gap-2">
            <Ionicons name={iconMap[name] ?? DEFAULT_ICON} size={16} color={colors.baseFont} />
            <Text className="text-base font-bold text-baseFont">{name}</Text>
        </View>
    );
};

/* ---------- 3. CategorySection: divider, header, and chips ---------- */
interface CategorySectionProps {
    name: string;
    interests: InterestSetUp[];
    selectedIds: number[];
    onToggle: (interestId: number) => void;
}

const CategorySection = ({ name, interests, selectedIds, onToggle }: CategorySectionProps) => (
    <View className="py-4 mx-2 border-t border-neutral-800 gap-3">
        <CategoryHeader name={name} />

        <View className="flex-row flex-wrap gap-2">
            {interests.map((interest) => (
                <InterestChip
                    key={interest.interest_id}
                    label={interest.name}
                    selected={selectedIds.includes(interest.interest_id)}
                    onPress={() => onToggle(interest.interest_id)}
                />
            ))}
        </View>
    </View>
);

/* ---------- 4. InterestContainer: the card ---------- */
interface InterestContainerProps {
    interests: InterestSetUp[];
    selectedIds: number[];
    isSaving: boolean;
    onToggle: (interestId: number) => void;
}

export default function InterestContainer(
    { interests, selectedIds, isSaving, onToggle }: InterestContainerProps
) {
    const categoryNames = [...new Set(interests.map((interest) => interest.category))].sort();

    return (
        <View className="w-full rounded-3xl bg-surface py-2 px-4 my-2 ">
            {/* Title + description */}
            <View className="pb-4">
                <View className="flex-row items-center justify-between">
                    <DiscoverSectionHeader text="Interests" textSize="xxl" />
                    <Text className="text-sm text-muted mx-2">
                        {isSaving ? "Saving..." : `${selectedIds.length} selected`}
                    </Text>
                </View>
                <Text className="text-sm text-muted mx-2">{DESCRIPTION}</Text>
            </View>

            {/* Categories */}
            {categoryNames.map((name) => (
                <CategorySection
                    key={name}
                    name={name}
                    interests={interests.filter((interest) => interest.category === name)}
                    selectedIds={selectedIds}
                    onToggle={onToggle}
                />
            ))}
        </View>
    );
}
