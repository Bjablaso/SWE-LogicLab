/**
 * First-login setup: department → 7 interest categories → attend format → free times → all set.
 * 11 steps, one card at a time, centered. Responsive: 2 tiles per row on phones, up to 4 on wide screens.
 */
import {useEffect, useMemo, useRef, useState} from "react";
import {
    Animated, Easing, LayoutChangeEvent, Platform, Pressable,
    ScrollView, Text, useWindowDimensions, View,
} from "react-native";
import {Feather} from "@expo/vector-icons";
import {useTheme} from "@/hooks/use-theme";
import {rem} from "@constants/rem";
import {useLogInContext} from "@/context/useLogInContext";
import {CategoryName} from "@/insterface/onboardingInterface";

// ---------------------------------------------------------------- data (same as the mockup)

type FeatherName = React.ComponentProps<typeof Feather>["name"];

interface Option {
    label: string;
    icon: FeatherName;
}

export interface Category {
    name: CategoryName;
    icon: FeatherName;
    interests: Option[];
}

const DEPARTMENTS: Option[] = [
    "Art & Design",
    "Biology",
    "Business Administration",
    "Computer & Information Sciences",
    "Kinesiology",
    "Mass Communication",
    "Mathematics",
    "Nursing",
    "Psychology",
    "Undeclared",
].map(label => ({label, icon: "home" as FeatherName}));

export const CATEGORIES: Category[] = [
    {
        name: "Academics", icon: "book",
        interests: [
            {label: "Research Skills", icon: "search"},
            {label: "Tutoring", icon: "edit-2"},
            {label: "Study Abroad", icon: "globe"},
        ],
    },
    {
        name: "Arts & Culture", icon: "pen-tool",
        interests: [
            {label: "Art Exhibits", icon: "image"},
            {label: "Music & Performance", icon: "music"},
            {label: "Film Screenings", icon: "film"},
        ],
    },
    {
        name: "Career/Professional Development", icon: "briefcase",
        interests: [
            {label: "Networking", icon: "share-2"},
            {label: "Entrepreneurship", icon: "zap"},
            {label: "Resumes & Interviews", icon: "file-text"},
        ],
    },
    {
        name: "Leadership & Civic Engagement", icon: "flag",
        interests: [
            {label: "Volunteering", icon: "gift"},
            {label: "Student Government", icon: "columns"},
            {label: "Advocacy", icon: "volume-2"},
        ],
    },
    {
        name: "Student Life", icon: "users",
        interests: [
            {label: "Trivia & Games", icon: "grid"},
            {label: "School Pride", icon: "star"},
            {label: "Clubs & Socials", icon: "smile"},
        ],
    },
    {
        name: "Wellbeing", icon: "heart",
        interests: [
            {label: "Mental Health", icon: "life-buoy"},
            {label: "Fitness & Nutrition", icon: "activity"},
            {label: "Mindfulness", icon: "feather"},
        ],
    },
    {
        name: "Athletics & Recreation", icon: "award",
        interests: [
            {label: "Intramural Sports", icon: "dribbble"},
            {label: "Tiger Athletics", icon: "award"},
            {label: "Outdoor Adventures", icon: "compass"},
        ],
    },
];

type Format = "In person" | "Online" | "Both";

const FORMATS: {value: Format; label: string; icon: FeatherName}[] = [
    {value: "In person", label: "In person", icon: "map-pin"},
    {value: "Online", label: "Online", icon: "monitor"},
    {value: "Both", label: "Either", icon: "repeat"},
];

const FREE_TIMES: Option[] = [
    {label: "Weekday mornings", icon: "sunrise"},
    {label: "Weekday afternoons", icon: "sun"},
    {label: "Weekday evenings", icon: "moon"},
    {label: "Weekends", icon: "calendar"},
];

// 1 department + 7 categories + format + time + done = 11
type StepKind = "dept" | "cat" | "format" | "time" | "done";
const STEPS: StepKind[] = ["dept", ...CATEGORIES.map(() => "cat" as const), "format", "time", "done"];

const PHONE_MAX_WIDTH = 600;     // below this we use the phone layout
const GRID_GAP = rem(0.75);


// ---------------------------------------------------------------- result

export interface OnboardingResult {
    departments: string[];
    interests: string[];               // every picked interest, across all categories
    interestsByCategory: Record<string, string[]>;
    format: Format;
    freeTimes: string[];
}

interface OnboardingProps {
    firstName?: string;
    onFinish: (result: OnboardingResult) => void | Promise<void>;
    onExit?: () => void;        // Back on step 1 (e.g. return to sign-up)
}


// ---------------------------------------------------------------- helpers

const toggle = (list: string[], value: string) =>
    list.includes(value) ? list.filter(v => v !== value) : [...list, value];

function useIsPhone() {
    const {width} = useWindowDimensions();
    return width < PHONE_MAX_WIDTH;
}


// ---------------------------------------------------------------- tile

interface TileProps {
    label: string;
    icon: FeatherName;
    selected: boolean;
    onPress: () => void;
    width: number;
}

function Tile({label, icon, selected, onPress, width}: TileProps) {
    const {colors} = useTheme();
    const isPhone = useIsPhone();
    const c = colors as any;
    const tileBg = c.input ?? colors.control ?? colors.background;   // unselected tile
    const onAccent = c.onAccent ?? "#111111";                         // text/icon on yellow

    const [hovered, setHovered] = useState(false);
    const [pressed, setPressed] = useState(false);

    return (
        <Pressable
            onPress={onPress}
            onPressIn={() => setPressed(true)}
            onPressOut={() => setPressed(false)}
            onHoverIn={() => setHovered(true)}
            onHoverOut={() => setHovered(false)}
            accessibilityRole="button"
            accessibilityState={{selected}}
            accessibilityLabel={label}
            style={{width}}
        >
            {/* the look lives on this View (NativeWind ignores function styles on Pressable) */}
            <View
                style={{
                    width: "100%",
                    minHeight: isPhone ? rem(6.25) : rem(7.25),
                    paddingVertical: isPhone ? rem(0.875) : rem(1),
                    paddingHorizontal: rem(0.5),
                    borderRadius: isPhone ? rem(1) : rem(1.25),
                    borderWidth: 1.5,
                    alignItems: "center",
                    justifyContent: "center",
                    gap: rem(0.5),
                    backgroundColor: selected ? colors.accent : tileBg,
                    borderColor: selected || hovered ? colors.accent : colors.border,
                    transform: [
                        {translateY: hovered && !selected ? -2 : 0},
                        {scale: pressed ? 0.96 : 1},
                    ],
                    shadowColor: colors.accent,
                    shadowOpacity: selected ? 0.35 : 0,
                    shadowRadius: 14,
                    shadowOffset: {width: 0, height: 6},
                    elevation: selected ? 6 : 0,
                }}
            >
                <Feather
                    name={icon}
                    size={isPhone ? rem(1.5) : rem(1.75)}
                    color={selected ? onAccent : colors.baseFont}
                />
                <Text
                    className="text-center font-sans-semibold text-body"
                    style={{color: selected ? onAccent : colors.baseFont}}
                    numberOfLines={2}
                >
                    {label}
                </Text>
            </View>
        </Pressable>
    );
}

/** Measures its own width, then gives every tile the same width (2 cols on phone, up to 4 otherwise). */
function TileGrid<T>({items, render}: {
    items: T[];
    render: (item: T, width: number) => React.ReactNode;
}) {
    const isPhone = useIsPhone();
    const [gridWidth, setGridWidth] = useState(0);

    const columns = isPhone ? 2 : Math.min(4, items.length);
    const tileWidth = gridWidth > 0
        ? Math.floor((gridWidth - GRID_GAP * (columns - 1)) / columns)
        : 0;

    const onLayout = (e: LayoutChangeEvent) => {
        const w = e.nativeEvent.layout.width;
        if (Math.abs(w - gridWidth) > 1) setGridWidth(w);
    };

    return (
        <View onLayout={onLayout} style={{flexDirection: "row", flexWrap: "wrap", gap: GRID_GAP}}>
            {tileWidth > 0 && items.map(item => render(item, tileWidth))}
        </View>
    );
}


// ---------------------------------------------------------------- buttons + heading

function PrimaryButton({label, onPress, grow}: {label: string; onPress: () => void; grow?: boolean}) {
    return (
        <Pressable
            onPress={onPress}
            accessibilityRole="button"
            className="items-center justify-center rounded-full bg-accent px-6 py-3 hover:opacity-90 active:opacity-80"
            style={grow ? {flex: 1} : undefined}
        >
            <Text className="text-button font-sans-bold text-onAccent" numberOfLines={1}>{label}</Text>
        </Pressable>
    );
}

function SecondaryButton({label, onPress, grow}: {label: string; onPress: () => void; grow?: boolean}) {
    return (
        <Pressable
            onPress={onPress}
            accessibilityRole="button"
            className="items-center justify-center rounded-full border border-control px-6 py-3 hover:bg-control active:opacity-80"
            style={grow ? {flex: 1} : undefined}
        >
            <Text className="text-button font-sans-semibold text-baseFont" numberOfLines={1}>{label}</Text>
        </Pressable>
    );
}

/** Buttons row: stretched side by side on phones, natural width on wide screens. */
function ButtonRow({children}: {children: React.ReactNode}) {
    return <View style={{flexDirection: "row", gap: rem(0.75), flexWrap: "nowrap"}}>{children}</View>;
}

function Heading({title, subtitle, kicker, icon}: {
    title: string;
    subtitle: string;
    kicker?: string;
    icon?: FeatherName;
}) {
    const {colors} = useTheme();
    const isPhone = useIsPhone();
    return (
        <View style={{gap: rem(0.5)}}>
            {kicker && (
                <Text className="text-body font-sans-bold uppercase tracking-widest text-accent">{kicker}</Text>
            )}
            <View style={{flexDirection: "row", alignItems: "center", gap: rem(0.75)}}>
                {icon && <Feather name={icon} size={isPhone ? rem(1.4) : rem(1.6)} color={colors.baseFont}/>}
                <Text className="flex-1 text-title font-display text-baseFont">{title}</Text>
            </View>
            <Text className="text-body font-sans text-baseFont opacity-70">{subtitle}</Text>
        </View>
    );
}


// ---------------------------------------------------------------- the flow

export default function Onboarding({firstName, onFinish, onExit}: OnboardingProps) {
    const {colors} = useTheme();
    const isPhone = useIsPhone();

    const [step, setStep] = useState(1);                       // 1..11
    const [departments, setDepartments] = useState<string[]>([]);
    //const [picked, setPicked] = useState<Record<string, string[]>>({});
    const {onboardingState, dispatch} = useLogInContext();
    const [format, setFormat] = useState<Format>("Both");
    const [freeTimes, setFreeTimes] = useState<string[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [finishing, setFinishing] = useState(false);

    const kind = STEPS[step - 1];
    const category = kind === "cat" ? CATEGORIES[step - 2] : null;
    //const categoryPicks = category ? picked[category.name] ?? [] : [];
    const categoryPicks = category
        ? onboardingState.interest.find(i => i.category === category.name)?.interests ?? []
        : [];

    // ---- card pops in on every step change
    const appear = useRef(new Animated.Value(0)).current;
    useEffect(() => {
        appear.setValue(0);
        Animated.timing(appear, {
            toValue: 1,
            duration: 260,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: Platform.OS !== "web",
        }).start();
    }, [step, appear]);

    // ---- progress bar grows smoothly
    const progress = useRef(new Animated.Value(1 / STEPS.length)).current;
    useEffect(() => {
        Animated.timing(progress, {
            toValue: step / STEPS.length,
            duration: 300,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: false,
        }).start();
    }, [step, progress]);

    // const allInterests = useMemo(
    //     () => CATEGORIES.flatMap(c => picked[c.name] ?? []),
    //     [picked],
    // );
    const allInterests = useMemo(
        () => onboardingState.interest.flatMap(i => i.interests),
        [onboardingState],
    );

    function goNext() {
        if (kind === "cat" && category && categoryPicks.length === 0) {
            setError(`Pick at least one interest in ${category.name}.`);
            return;
        }
        setError(null);
        setStep(s => Math.min(STEPS.length, s + 1));
    }

    function skip() {
        setError(null);
        setStep(s => Math.min(STEPS.length, s + 1));
    }

    function goBack() {
        setError(null);
        setStep(s => Math.max(1, s - 1));
    }

    function toggleInterest(label: string) {
        // @ts-ignore
        const payload = {category: category.name, interest: label};
        dispatch(
            categoryPicks.includes(label)
                ? {type: "REMOVE_INTEREST", payload}
                : {type: "ADD_INTEREST", payload},
        );
        // if (!category) return;
        // setError(null);
        // setPicked(p => ({...p, [category.name]: toggle(p[category.name] ?? [], label)}));
    }

    async function finish() {
        if (finishing) return;
        setError(null);
        setFinishing(true);
        try {
            dispatch({type: "STORE_ONBOARDING"});

            await onFinish({
                departments,
                interests: allInterests,
                interestsByCategory: Object.fromEntries(onboardingState.interest.map(i => [i.category, i.interests])),
                format,
                freeTimes,
            });
        } catch (e) {
            setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
        } finally {
            setFinishing(false);
        }
    }

    const barWidth = progress.interpolate({inputRange: [0, 1], outputRange: ["0%", "100%"]});
    const cardStyle = {
        opacity: appear,
        transform: [
            {translateY: appear.interpolate({inputRange: [0, 1], outputRange: [16, 0]})},
            {scale: appear.interpolate({inputRange: [0, 1], outputRange: [0.98, 1]})},
        ],
    };

    const grow = isPhone;   // buttons stretch on phones

    return (
        <ScrollView
            style={{flex: 1, backgroundColor: colors.background}}
            contentContainerStyle={{
                flexGrow: 1,
                alignItems: "center",
                justifyContent: "center",
                paddingHorizontal: isPhone ? rem(1) : rem(1.5),
                paddingVertical: isPhone ? rem(3) : rem(1.5),
            }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
        >
            <View style={{width: "100%", maxWidth: rem(47.5), gap: rem(0.875)}}>
                {/* Step + progress */}
                <Text className="text-body font-sans-bold uppercase tracking-widest text-baseFont opacity-70">
                    Step {step} of {STEPS.length}
                </Text>
                <View style={{height: 6, borderRadius: 999, backgroundColor: colors.control, overflow: "hidden"}}>
                    <Animated.View style={{height: "100%", width: barWidth, borderRadius: 999, backgroundColor: colors.accent}}/>
                </View>

                {/* Card */}
                <Animated.View
                    style={[
                        {
                            padding: isPhone ? rem(1.25) : rem(2),
                            gap: isPhone ? rem(1) : rem(1.25),
                            borderRadius: isPhone ? rem(1.25) : rem(1.75),
                            borderWidth: 1,
                            borderColor: colors.border,
                            backgroundColor: colors.surface,
                            shadowColor: "#000",
                            shadowOpacity: 0.4,
                            shadowRadius: rem(2),
                            shadowOffset: {width: 0, height: rem(1)},
                            elevation: 12,
                        },
                        cardStyle,
                    ]}
                >
                    {/* ---------- 1. Department ---------- */}
                    {kind === "dept" && (
                        <>
                            <Heading
                                title="Which department are you in?"
                                subtitle="Optional. Pick any that apply, or skip if you haven’t declared yet."
                            />
                            <TileGrid
                                items={DEPARTMENTS}
                                render={(d, w) => (
                                    <Tile
                                        key={d.label}
                                        width={w}
                                        label={d.label}
                                        icon={d.icon}
                                        selected={departments.includes(d.label)}
                                        onPress={() => setDepartments(list => toggle(list, d.label))}
                                    />
                                )}
                            />
                            <ButtonRow>
                                {onExit && <SecondaryButton label="Back" onPress={onExit} grow={grow}/>}
                                <SecondaryButton label="Skip" onPress={skip} grow={grow}/>
                                <PrimaryButton label="Continue" onPress={goNext} grow={grow}/>
                            </ButtonRow>
                        </>
                    )}

                    {/* ---------- 2–8. Interest categories ---------- */}
                    {kind === "cat" && category && (
                        <>
                            <Heading
                                kicker={`Interests · Category ${step - 1} of ${CATEGORIES.length}`}
                                icon={category.icon}
                                title={category.name}
                                subtitle="Pick at least one interest. You can change these anytime in your account."
                            />
                            <TileGrid
                                items={category.interests}
                                render={(i, w) => (
                                    <Tile
                                        key={i.label}
                                        width={w}
                                        label={i.label}
                                        icon={i.icon}
                                        selected={categoryPicks.includes(i.label)}
                                        onPress={() => toggleInterest(i.label)}
                                    />
                                )}
                            />
                            {error && (
                                <Text className="text-body font-sans-semibold text-red-400">{error}</Text>
                            )}
                            <ButtonRow>
                                <SecondaryButton label="Back" onPress={goBack} grow={grow}/>
                                <PrimaryButton label="Continue" onPress={goNext} grow={grow}/>
                            </ButtonRow>
                        </>
                    )}

                    {/* ---------- 9. Format ---------- */}
                    {kind === "format" && (
                        <>
                            <Heading title="How do you like to attend?" subtitle="Pick one."/>
                            <TileGrid
                                items={FORMATS}
                                render={(f, w) => (
                                    <Tile
                                        key={f.value}
                                        width={w}
                                        label={f.label}
                                        icon={f.icon}
                                        selected={format === f.value}
                                        onPress={() => setFormat(f.value)}
                                    />
                                )}
                            />
                            <ButtonRow>
                                <SecondaryButton label="Back" onPress={goBack} grow={grow}/>
                                <SecondaryButton label="Skip" onPress={skip} grow={grow}/>
                                <PrimaryButton label="Continue" onPress={goNext} grow={grow}/>
                            </ButtonRow>
                        </>
                    )}

                    {/* ---------- 10. Free times ---------- */}
                    {kind === "time" && (
                        <>
                            <Heading title="When are you usually free?" subtitle="Pick any that apply."/>
                            <TileGrid
                                items={FREE_TIMES}
                                render={(t, w) => (
                                    <Tile
                                        key={t.label}
                                        width={w}
                                        label={t.label}
                                        icon={t.icon}
                                        selected={freeTimes.includes(t.label)}
                                        onPress={() => setFreeTimes(list => toggle(list, t.label))}
                                    />
                                )}
                            />
                            <ButtonRow>
                                <SecondaryButton label="Back" onPress={goBack} grow={grow}/>
                                <SecondaryButton label="Skip" onPress={skip} grow={grow}/>
                                <PrimaryButton label="Continue" onPress={goNext} grow={grow}/>
                            </ButtonRow>
                        </>
                    )}

                    {/* ---------- 11. All set ---------- */}
                    {kind === "done" && (
                        <>
                            <Heading
                                title={`You're all set${firstName ? `, ${firstName}` : ""}`}
                                subtitle="We'll pick events for you based on your interests and department."
                            />

                            <View style={{gap: rem(0.75)}}>
                                <Text className="text-body font-sans-bold uppercase tracking-widest text-baseFont opacity-70">
                                    Your interests
                                </Text>
                                <View style={{flexDirection: "row", flexWrap: "wrap", gap: rem(0.5)}}>
                                    {allInterests.map(i => (
                                        <View key={i} className="rounded-full bg-accent px-3 py-1">
                                            <Text className="text-body font-sans-semibold text-onAccent">{i}</Text>
                                        </View>
                                    ))}
                                </View>

                                {departments.length > 0 && (
                                    <>
                                        <Text className="mt-2 text-body font-sans-bold uppercase tracking-widest text-baseFont opacity-70">
                                            Departments
                                        </Text>
                                        <View style={{flexDirection: "row", flexWrap: "wrap", gap: rem(0.5)}}>
                                            {departments.map(d => (
                                                <View key={d} className="rounded-full border border-control px-3 py-1">
                                                    <Text className="text-body font-sans-semibold text-baseFont">{d}</Text>
                                                </View>
                                            ))}
                                        </View>
                                    </>
                                )}

                                <Text className="mt-2 text-body font-sans text-baseFont opacity-70">
                                    Attending: {FORMATS.find(f => f.value === format)?.label}
                                    {freeTimes.length > 0 ? `  ·  Free: ${freeTimes.join(", ")}` : ""}
                                </Text>
                            </View>

                            {error && (
                                <Text className="text-body font-sans-semibold text-red-400">{error}</Text>
                            )}

                            <ButtonRow>
                                <SecondaryButton label="Back" onPress={goBack} grow={grow}/>
                                <PrimaryButton
                                    label={finishing ? "Creating account..." : "Go to Discover"}
                                    onPress={finish}
                                    grow={grow}
                                />
                            </ButtonRow>
                        </>
                    )}
                </Animated.View>
            </View>
        </ScrollView>
    );
}