import {useEffect, useMemo, useRef, useState} from "react";
import {ActivityIndicator, Platform, Pressable, Text, View, ScrollView} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {Feather} from "@expo/vector-icons";
import {DiscoverSectionHeader} from "@/component/DiscoverSectionHeader";
import {Toggle} from "@/component/Toggle";
import {useLogInContext} from "@/context/useLogInContext";
import {useStudentProfile} from "@/hooks/useStudentProfile";
import {useTheme} from "@/hooks/use-theme";
import {rem} from "@constants/rem";
import type {ProfileCreationResponse} from "@/services/api";
import {CATEGORIES} from "@/component/Onboarding";
import type {CategoryName} from "@/insterface/onboardingInterface";

interface TextOutlinerProps {
    titleSize: TextOutlinerSize
    bodySize: TextOutlinerSize
    titleColor: TextColor
    bodyColor: TextColor
    title: string
    body: string
    className?: string;
}
type TextOutlinerSize = "small" | "medium" | "large" | "xtraLarge" | "Bigger" | "Biggest"
type TextColor = "baseColor" | "grayScale"

const TextOutlinerMapper: Record<TextOutlinerSize, string>={
    small: "text-sm",    // 14px
    medium: "text-base",  // 16px
    large: "text-lg",    // 18px
    xtraLarge: "text-xl",    // 20px
    Bigger: "text-2xl", // 24px
    Biggest: "text-3xl", // 30px
}

const TextColorMapper: Record<TextColor, string> ={
    baseColor: "text-baseFont",
    grayScale: "text-muted",
}

interface ProfileField {
    title: string
    body: string
}

// Only what our database stores about the student
function profileFields(profile: ProfileCreationResponse): ProfileField[] {
    return [
        {title: "Name", body: profile.display_name},
        {title: "University Email", body: profile.email},
        {title: "Role", body: profile.role.charAt(0).toUpperCase() + profile.role.slice(1)},
        {title: "University", body: profile.university},
    ];
}
const TextOutliner = ({titleSize, bodySize,
                          titleColor, bodyColor, className = "",
                          title,body}:TextOutlinerProps) =>{

    return (
        <View className={`flex flex-col ${className}`}>
            <Text className={`${TextOutlinerMapper[titleSize]} ${TextColorMapper[titleColor]}`}> {title}</Text>
            <View className="pl-1">
                <Text className={`${TextOutlinerMapper[bodySize]} ${TextColorMapper[bodyColor]}`}>
                    {body}
                </Text>
            </View>
        </View>
    )
}
const ProfileCard = ({fields}: {fields: ProfileField[]}) =>{
    const {logout} = useLogInContext();

    return(
        <View className="flex w-full rounded-3xl bg-surface py-2 px-4">
            <View className="flex flex-row w-full justify-between mb-2">
                <DiscoverSectionHeader text="Profile" textSize="xl"/>
                <Pressable
                    onPress={() => logout().catch(err => console.log("Log out failed:", err))}
                    accessibilityRole="button"
                    className="self-center rounded-full border border-control px-4 py-2"
                >
                    <Text className="text-sm font-bold text-baseFont">Log out</Text>
                </Pressable>
            </View>

            <View className="flex-row flex-wrap items-start gap-0">
                {fields.map((field) => (
                    <TextOutliner
                        key={field.title}
                        title={field.title}
                        body={field.body}
                        titleSize="large"
                        bodySize="medium"
                        titleColor="baseColor"
                        bodyColor="grayScale"
                        className="w-full sm:w-1/2 mb-1 pr-3"
                    />
                ))}
            </View>
        </View>
    )
}


// ---------------------------------------------------------------- INTERESTS (from the reducer, loaded on login)

const normalize = (s: string) => s.trim().toLowerCase();

function InterestChip({label, selected, onPress}: {label: string; selected: boolean; onPress: () => void}) {
    const {colors} = useTheme();
    const onAccent = (colors as any).onAccent ?? "#111111";   // dark text on yellow

    return (
        <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{selected}}>
            {/* inline style, same as the onboarding tiles, so the yellow always applies */}
            <View
                style={{
                    borderRadius: 999,
                    borderWidth: 1.5,
                    paddingHorizontal: rem(1),
                    paddingVertical: rem(0.5),
                    backgroundColor: selected ? colors.accent : "transparent",
                    borderColor: selected ? colors.accent : colors.control,
                }}
            >
                <Text
                    className="text-body font-sans-semibold"
                    style={{color: selected ? onAccent : colors.baseFont}}
                >
                    {label}
                </Text>
            </View>
        </Pressable>
    );
}

const InterestCard = () => {
    const {colors} = useTheme();
    const {onboardingState, dispatch} = useLogInContext();
    const [error, setError] = useState<string | null>(null);

    console.log("onboardingState", JSON.stringify(onboardingState));

    // every interest the user picked, by name (category spelling can't break the highlight)
    const pickedNames = useMemo(
        () => new Set(onboardingState.interest.flatMap(c => c.interests.map(normalize))),
        [onboardingState],
    );

    const picksFor = (category: CategoryName) =>
        onboardingState.interest.find(i => i.category === category)?.interests ?? [];

    function toggle(category: CategoryName, interest: string) {
        const picks = picksFor(category);
        const payload = {category, interest};

        if (pickedNames.has(normalize(interest))) {
            if (picks.length === 1) {
                setError(`Keep at least one interest in ${category}.`);
                return;
            }
            dispatch({type: "REMOVE_INTEREST", payload});
        } else {
            dispatch({type: "ADD_INTEREST", payload});
        }
        setError(null);
    }

    return (
        <View className="w-full gap-4 rounded-3xl border border-border bg-surface p-6">
            <View className="gap-1">
                <DiscoverSectionHeader text="Interests" textSize="xl"/>
                <Text className="text-body font-sans text-muted">
                    Tap an interest to add or remove it. Keep at least one in each category.
                    We use these to recommend events to you.
                </Text>
            </View>

            {CATEGORIES.map(category => (
                <View key={category.name} className="gap-3 border-t border-border pt-4">
                    <View className="flex-row items-center gap-2">
                        <Feather name={category.icon} size={rem(1)} color={colors.baseFont}/>
                        <Text className="text-body font-sans-bold text-baseFont">{category.name}</Text>
                    </View>
                    <View className="flex-row flex-wrap gap-2">
                        {category.interests.map(i => (
                            <InterestChip
                                key={i.label}
                                label={i.label}
                                selected={pickedNames.has(normalize(i.label))}
                                onPress={() => toggle(category.name, i.label)}
                            />
                        ))}
                    </View>
                </View>
            ))}

            {error && <Text className="text-body font-sans-semibold text-red-400">{error}</Text>}
        </View>
    );
};


// ---------------------------------------------------------------- SAMPLE SECTIONS (not in requirements, sample data)

function SampleCard({title, action, children}: {title: string; action?: string; children: React.ReactNode}) {
    return (
        <View className="w-full gap-3 rounded-3xl border-2 border-red-500 bg-surface p-6">
            <View className="self-start rounded-full bg-red-50 px-3 py-1">
                <Text className="text-xs font-sans-bold text-red-700">Idea to explore – not in requirements</Text>
            </View>
            <View className="flex-row items-center justify-between">
                <DiscoverSectionHeader text={title} textSize="xl"/>
                {action && <OutlineButton label={action}/>}
            </View>
            {children}
        </View>
    );
}

function OutlineButton({label}: {label: string}) {
    return (
        <Pressable className="rounded-full border border-control px-5 py-2 hover:bg-control active:opacity-80">
            <Text className="text-body font-sans-semibold text-baseFont">{label}</Text>
        </Pressable>
    );
}

function AccentButton({label}: {label: string}) {
    return (
        <Pressable className="rounded-full bg-accent px-5 py-2 hover:opacity-90 active:opacity-80">
            <Text className="text-body font-sans-bold text-onAccent">{label}</Text>
        </Pressable>
    );
}

function SettingRow({title, subtitle, right}: {title: string; subtitle?: string; right: React.ReactNode}) {
    return (
        <View className="flex-row items-center gap-3 border-b border-border py-3">
            <View className="flex-1">
                <Text className="text-body font-sans-bold text-baseFont">{title}</Text>
                {subtitle && <Text className="text-sm font-sans text-muted">{subtitle}</Text>}
            </View>
            {right}
        </View>
    );
}

const toggleRow = (title: string, subtitle: string, on: boolean) => (
    <SettingRow
        key={title}
        title={title}
        subtitle={subtitle}
        right={<Toggle initialValue={on} onValueChange={() => {}}/>}
    />
);

const NotificationsCard = () => (
    <SampleCard title="Notifications">
        {toggleRow("Event reminders", "A reminder the day before events you're attending", true)}
        {toggleRow("New events for your interests", "When a new event matches your interests", true)}
        {toggleRow("Updates from organizers you follow", "When an organizer you follow publishes or changes an event", true)}
        {toggleRow("Email notifications", "Also send notifications to your secondary email", false)}
    </SampleCard>
);

const FollowingCard = () => (
    <SampleCard title="Organizers you follow">
        {["Cybersecurity Club", "Career Center"].map(name => (
            <SettingRow key={name} title={name} right={<OutlineButton label="Unfollow"/>}/>
        ))}
        <Text className="mt-2 text-xs font-sans-bold uppercase tracking-widest text-muted">Suggested</Text>
        {["Campus Life", "Counseling Center"].map(name => (
            <SettingRow key={name} title={name} right={<AccentButton label="Follow"/>}/>
        ))}
    </SampleCard>
);

const FriendsCard = () => (
    <SampleCard title="Friends" action="Add friend">
        {[
            {name: "Sam Patel", dept: "Mathematics"},
            {name: "Priya Shah", dept: "Biology"},
        ].map(f => (
            <SettingRow key={f.name} title={f.name} subtitle={f.dept} right={<OutlineButton label="Remove"/>}/>
        ))}
    </SampleCard>
);

const PrivacyCard = () => (
    <SampleCard title="Privacy">
        {toggleRow("Show friends what I'm attending", "Friends can see events you RSVP to", true)}
        {toggleRow("Personalize with my activity", "Use your views, saves, and RSVPs to improve recommendations", true)}
        {toggleRow("Let other students find me", "Your profile appears when students search for friends", false)}
    </SampleCard>
);

const CookiesCard = () => (
    <SampleCard title="Cookies">
        {toggleRow("Essential cookies", "Needed to keep you logged in. Always on.", true)}
        {toggleRow("Preference cookies", "Remember settings like sort order and pinned menu", true)}
        {toggleRow("Analytics cookies", "Help us understand how Campus Connect is used", false)}
    </SampleCard>
);


// ---------------------------------------------------------------- keyboard scrolling (web)

const ARROW_STEP = 80;     // px per Up/Down press
const PAGE_STEP = 500;     // px per PageUp/PageDown press

function useKeyboardScroll(scrollRef: React.RefObject<ScrollView | null>, offset: React.MutableRefObject<number>) {
    useEffect(() => {
        if (Platform.OS !== "web") return;

        const onKey = (e: KeyboardEvent) => {
            // don't hijack arrows while typing
            const tag = (e.target as HTMLElement | null)?.tagName;
            if (tag === "INPUT" || tag === "TEXTAREA") return;

            let delta = 0;
            if (e.key === "ArrowDown") delta = ARROW_STEP;
            else if (e.key === "ArrowUp") delta = -ARROW_STEP;
            else if (e.key === "PageDown") delta = PAGE_STEP;
            else if (e.key === "PageUp") delta = -PAGE_STEP;
            else return;

            e.preventDefault();
            const y = Math.max(0, offset.current + delta);
            scrollRef.current?.scrollTo({y, animated: true});
        };

        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [scrollRef, offset]);
}


// ---------------------------------------------------------------- screen

export default function Account() {
    const {colors} = useTheme();
    const {profile, error, reload} = useStudentProfile();

    const scrollRef = useRef<ScrollView>(null);
    const offset = useRef(0);
    useKeyboardScroll(scrollRef, offset);

    return (
        <SafeAreaView edges={["top"]} className="flex-1">
            <ScrollView
                ref={scrollRef}
                onScroll={e => { offset.current = e.nativeEvent.contentOffset.y; }}
                scrollEventThrottle={16}
                className="flex-1 w-[67%] px-8"
                contentContainerStyle={{ gap: 16, paddingBottom: 32 }}
                showsVerticalScrollIndicator={false}
                showsHorizontalScrollIndicator={false}
            >
                <DiscoverSectionHeader text="Account" textSize="xxxl" />
                {error && (
                    <Pressable onPress={reload} className="rounded-2xl bg-warningBg px-4 py-3">
                        <Text className="text-base text-warningText">{error} Tap to reload.</Text>
                    </Pressable>
                )}
                {!profile && !error && <ActivityIndicator color={colors.baseFont}/>}
                {profile && (
                    <>
                        <ProfileCard fields={profileFields(profile)}/>
                        <InterestCard/>
                    </>
                )}
                <NotificationsCard />
                <FollowingCard />
                <FriendsCard />
                <PrivacyCard />
                <CookiesCard />
            </ScrollView>
        </SafeAreaView>
    );
}


// import {useState} from "react";
// import {ActivityIndicator, Pressable, Text, View, ScrollView} from "react-native";
// import { SafeAreaView } from "react-native-safe-area-context";
// import {Feather} from "@expo/vector-icons";
// import {DiscoverSectionHeader} from "@/component/DiscoverSectionHeader";
// import {Toggle} from "@/component/Toggle";
// import {useLogInContext} from "@/context/useLogInContext";
// import {useStudentProfile} from "@/hooks/useStudentProfile";
// import {useTheme} from "@/hooks/use-theme";
// import {rem} from "@constants/rem";
// import type {ProfileCreationResponse} from "@/services/api";
// import {CATEGORIES} from "@/component/Onboarding";
// import type {CategoryName} from "@/insterface/onboardingInterface";
//
// interface TextOutlinerProps {
//     titleSize: TextOutlinerSize
//     bodySize: TextOutlinerSize
//     titleColor: TextColor
//     bodyColor: TextColor
//     title: string
//     body: string
//     className?: string;
// }
// type TextOutlinerSize = "small" | "medium" | "large" | "xtraLarge" | "Bigger" | "Biggest"
// type TextColor = "baseColor" | "grayScale"
//
// const TextOutlinerMapper: Record<TextOutlinerSize, string>={
//     small: "text-sm",    // 14px
//     medium: "text-base",  // 16px
//     large: "text-lg",    // 18px
//     xtraLarge: "text-xl",    // 20px
//     Bigger: "text-2xl", // 24px
//     Biggest: "text-3xl", // 30px
// }
//
// const TextColorMapper: Record<TextColor, string> ={
//     baseColor: "text-baseFont",
//     grayScale: "text-muted",
// }
//
// interface ProfileField {
//     title: string
//     body: string
// }
//
// // Only what our database stores about the student
// function profileFields(profile: ProfileCreationResponse): ProfileField[] {
//     return [
//         {title: "Name", body: profile.display_name},
//         {title: "University Email", body: profile.email},
//         {title: "Role", body: profile.role.charAt(0).toUpperCase() + profile.role.slice(1)},
//         {title: "University", body: profile.university},
//     ];
// }
// const TextOutliner = ({titleSize, bodySize,
//                           titleColor, bodyColor, className = "",
//                           title,body}:TextOutlinerProps) =>{
//
//     return (
//         <View className={`flex flex-col ${className}`}>
//             <Text className={`${TextOutlinerMapper[titleSize]} ${TextColorMapper[titleColor]}`}> {title}</Text>
//             <View className="pl-1">
//                 <Text className={`${TextOutlinerMapper[bodySize]} ${TextColorMapper[bodyColor]}`}>
//                     {body}
//                 </Text>
//             </View>
//         </View>
//     )
// }
// const ProfileCard = ({fields}: {fields: ProfileField[]}) =>{
//     const {logout} = useLogInContext();
//
//     return(
//         <View className="flex w-full rounded-3xl bg-surface py-2 px-4">
//             <View className="flex flex-row w-full justify-between mb-2">
//                 <DiscoverSectionHeader text="Profile" textSize="xl"/>
//                 <Pressable
//                     onPress={() => logout().catch(err => console.log("Log out failed:", err))}
//                     accessibilityRole="button"
//                     className="self-center rounded-full border border-control px-4 py-2"
//                 >
//                     <Text className="text-sm font-bold text-baseFont">Log out</Text>
//                 </Pressable>
//             </View>
//
//             <View className="flex-row flex-wrap items-start gap-0">
//                 {fields.map((field) => (
//                     <TextOutliner
//                         key={field.title}
//                         title={field.title}
//                         body={field.body}
//                         titleSize="large"
//                         bodySize="medium"
//                         titleColor="baseColor"
//                         bodyColor="grayScale"
//                         className="w-full sm:w-1/2 mb-1 pr-3"
//                     />
//                 ))}
//             </View>
//         </View>
//     )
// }
//
//
// // ---------------------------------------------------------------- INTERESTS (from the reducer, loaded on login)
//
// function InterestChip({label, selected, onPress}: {label: string; selected: boolean; onPress: () => void}) {
//     return (
//         <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{selected}}>
//             {/* look lives on the View (NativeWind ignores function styles on Pressable) */}
//             <View
//                 className={`rounded-full border px-4 py-2 ${
//                     selected ? "border-accent bg-accent" : "border-control"
//                 }`}
//             >
//                 <Text className={`text-body font-sans-semibold ${selected ? "text-onAccent" : "text-muted"}`}>
//                     {label}
//                 </Text>
//             </View>
//         </Pressable>
//     );
// }
//
// const InterestCard = () => {
//     const {colors} = useTheme();
//     const {onboardingState, dispatch} = useLogInContext();
//     const [error, setError] = useState<string | null>(null);
//
//     const picksFor = (category: CategoryName) =>
//         onboardingState.interest.find(i => i.category === category)?.interests ?? [];
//
//     function toggle(category: CategoryName, interest: string) {
//         const picks = picksFor(category);
//         const payload = {category, interest};
//
//         if (picks.includes(interest)) {
//             if (picks.length === 1) {
//                 setError(`Keep at least one interest in ${category}.`);
//                 return;
//             }
//             dispatch({type: "REMOVE_INTEREST", payload});
//         } else {
//             dispatch({type: "ADD_INTEREST", payload});
//         }
//         setError(null);
//     }
//
//     return (
//         <View className="w-full gap-4 rounded-3xl border border-border bg-surface p-6">
//             <View className="gap-1">
//                 <DiscoverSectionHeader text="Interests" textSize="xl"/>
//                 <Text className="text-body font-sans text-muted">
//                     Your interests are highlighted. Tap any interest to select or unselect it.
//                 </Text>
//             </View>
//
//             {CATEGORIES.map(category => {
//                 const picks = picksFor(category.name);
//                 return (
//                     <View key={category.name} className="gap-3 border-t border-border pt-4">
//                         <View className="flex-row items-center gap-2">
//                             <Feather name={category.icon} size={rem(1)} color={colors.baseFont}/>
//                             <Text className="text-body font-sans-bold text-baseFont">{category.name}</Text>
//                         </View>
//                         <View className="flex-row flex-wrap gap-2">
//                             {category.interests.map(i => (
//                                 <InterestChip
//                                     key={i.label}
//                                     label={i.label}
//                                     selected={picks.includes(i.label)}
//                                     onPress={() => toggle(category.name, i.label)}
//                                 />
//                             ))}
//                         </View>
//                     </View>
//                 );
//             })}
//
//             {error && <Text className="text-body font-sans-semibold text-red-400">{error}</Text>}
//         </View>
//     );
// };
//
//
// // ---------------------------------------------------------------- SAMPLE SECTIONS (not in requirements, sample data)
//
// function SampleCard({title, action, children}: {title: string; action?: string; children: React.ReactNode}) {
//     return (
//         <View className="w-full gap-3 rounded-3xl border-2 border-red-500 bg-surface p-6">
//             <View className="self-start rounded-full bg-red-50 px-3 py-1">
//                 <Text className="text-xs font-sans-bold text-red-700">Idea to explore – not in requirements</Text>
//             </View>
//             <View className="flex-row items-center justify-between">
//                 <DiscoverSectionHeader text={title} textSize="xl"/>
//                 {action && <OutlineButton label={action}/>}
//             </View>
//             {children}
//         </View>
//     );
// }
//
// function OutlineButton({label}: {label: string}) {
//     return (
//         <Pressable className="rounded-full border border-control px-5 py-2 hover:bg-control active:opacity-80">
//             <Text className="text-body font-sans-semibold text-baseFont">{label}</Text>
//         </Pressable>
//     );
// }
//
// function AccentButton({label}: {label: string}) {
//     return (
//         <Pressable className="rounded-full bg-accent px-5 py-2 hover:opacity-90 active:opacity-80">
//             <Text className="text-body font-sans-bold text-onAccent">{label}</Text>
//         </Pressable>
//     );
// }
//
// function SettingRow({title, subtitle, right}: {title: string; subtitle?: string; right: React.ReactNode}) {
//     return (
//         <View className="flex-row items-center gap-3 border-b border-border py-3">
//             <View className="flex-1">
//                 <Text className="text-body font-sans-bold text-baseFont">{title}</Text>
//                 {subtitle && <Text className="text-sm font-sans text-muted">{subtitle}</Text>}
//             </View>
//             {right}
//         </View>
//     );
// }
//
// const toggleRow = (title: string, subtitle: string, on: boolean) => (
//     <SettingRow
//         key={title}
//         title={title}
//         subtitle={subtitle}
//         right={<Toggle initialValue={on} onValueChange={() => {}}/>}
//     />
// );
//
// const NotificationsCard = () => (
//     <SampleCard title="Notifications">
//         {toggleRow("Event reminders", "A reminder the day before events you're attending", true)}
//         {toggleRow("New events for your interests", "When a new event matches your interests", true)}
//         {toggleRow("Updates from organizers you follow", "When an organizer you follow publishes or changes an event", true)}
//         {toggleRow("Email notifications", "Also send notifications to your secondary email", false)}
//     </SampleCard>
// );
//
// const FollowingCard = () => (
//     <SampleCard title="Organizers you follow">
//         {["Cybersecurity Club", "Career Center"].map(name => (
//             <SettingRow key={name} title={name} right={<OutlineButton label="Unfollow"/>}/>
//         ))}
//         <Text className="mt-2 text-xs font-sans-bold uppercase tracking-widest text-muted">Suggested</Text>
//         {["Campus Life", "Counseling Center"].map(name => (
//             <SettingRow key={name} title={name} right={<AccentButton label="Follow"/>}/>
//         ))}
//     </SampleCard>
// );
//
// const FriendsCard = () => (
//     <SampleCard title="Friends" action="Add friend">
//         {[
//             {name: "Sam Patel", dept: "Mathematics"},
//             {name: "Priya Shah", dept: "Biology"},
//         ].map(f => (
//             <SettingRow key={f.name} title={f.name} subtitle={f.dept} right={<OutlineButton label="Remove"/>}/>
//         ))}
//     </SampleCard>
// );
//
// const PrivacyCard = () => (
//     <SampleCard title="Privacy">
//         {toggleRow("Show friends what I'm attending", "Friends can see events you RSVP to", true)}
//         {toggleRow("Personalize with my activity", "Use your views, saves, and RSVPs to improve recommendations", true)}
//         {toggleRow("Let other students find me", "Your profile appears when students search for friends", false)}
//     </SampleCard>
// );
//
// const CookiesCard = () => (
//     <SampleCard title="Cookies">
//         {toggleRow("Essential cookies", "Needed to keep you logged in. Always on.", true)}
//         {toggleRow("Preference cookies", "Remember settings like sort order and pinned menu", true)}
//         {toggleRow("Analytics cookies", "Help us understand how Campus Connect is used", false)}
//     </SampleCard>
// );
//
//
// // ---------------------------------------------------------------- screen
//
// export default function Account() {
//     const {colors} = useTheme();
//     const {profile, error, reload} = useStudentProfile();
//
//     return (
//         <SafeAreaView edges={["top"]} className="flex-1">
//             <ScrollView
//                 className="flex-1 w-[67%] px-8"
//                 contentContainerStyle={{ gap: 16, paddingBottom: 32 }}
//                 showsVerticalScrollIndicator={false}
//                 showsHorizontalScrollIndicator={false}
//             >
//                 <DiscoverSectionHeader text="Account" textSize="xxxl" />
//                 {error && (
//                     <Pressable onPress={reload} className="rounded-2xl bg-warningBg px-4 py-3">
//                         <Text className="text-base text-warningText">{error} Tap to reload.</Text>
//                     </Pressable>
//                 )}
//                 {!profile && !error && <ActivityIndicator color={colors.baseFont}/>}
//                 {profile && (
//                     <>
//                         <ProfileCard fields={profileFields(profile)}/>
//                         <InterestCard/>
//                     </>
//                 )}
//                 <NotificationsCard />
//                 <FollowingCard />
//                 <FriendsCard />
//                 <PrivacyCard />
//                 <CookiesCard />
//             </ScrollView>
//         </SafeAreaView>
//     );
// }