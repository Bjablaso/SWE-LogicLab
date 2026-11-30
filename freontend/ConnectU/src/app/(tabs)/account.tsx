import {ActivityIndicator, Pressable, Text, View, ScrollView} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {DiscoverSectionHeader} from "@/component/DiscoverSectionHeader";
import InterestContainer from "@/component/InterestContainer";
import {useLogInContext} from "@/context/useLogInContext";
import {useStudentProfile} from "@/hooks/useStudentProfile";
import {useTheme} from "@/hooks/use-theme";
import type {ProfileCreationResponse} from "@/services/api";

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

// Our database has the name, email, role and university. The secondary email, student ID and
// department are kept with the Supabase account, so they show only when the sign-up has them.
function profileFields(profile: ProfileCreationResponse, signUp: Record<string, any>): ProfileField[] {
    const departments: unknown = signUp.onboarding?.departments;
    const fields = [
        {title: "Name", body: profile.display_name},
        {title: "University Email", body: profile.email},
        {title: "Role", body: profile.role.charAt(0).toUpperCase() + profile.role.slice(1)},
        {title: "University", body: profile.university},
        {title: "Department", body: Array.isArray(departments) ? departments.join(", ") : ""},
        {title: "Secondary Email", body: signUp.secondary_email},
        {title: "Student ID", body: signUp.student_id},
        {title: "Organization", body: signUp.organization},
    ];
    return fields.filter(field => Boolean(field.body));
}
const TextOutliner = ({titleSize, bodySize,
                          titleColor, bodyColor, className = "",
                          title,body}:TextOutlinerProps) =>{

    return (
        <View className={`flex flex-col  
        ${className}`}>
            <Text className={`${TextOutlinerMapper[titleSize]}  ${TextColorMapper[titleColor]}
             
             `}> {title}</Text>
            <View className="pl-1">
                <Text
                    className={`
                        ${TextOutlinerMapper[bodySize]}
                        ${TextColorMapper[bodyColor]}
                    `}
                >
                    {body}
                </Text>
            </View>

        </View>
    )
}
const ProfileCard = ({fields}: {fields: ProfileField[]}) =>{
    const {logout} = useLogInContext();

    return(
        <View className="flex w-full  rounded-3xl bg-surface py-2 px-4">
            <View className="flex flex-row w-full justify-between mb-2">
                <DiscoverSectionHeader
                    text="Profile"
                    textSize="xl"
                />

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
                        className="w-full sm:w-1/2 mb-1 pr-3 "
                    />
                ))}
            </View>




        </View>
    )
}
export default function Account() {
    const {colors} = useTheme();
    const {session} = useLogInContext();
    const {profile, interests, selectedIds, isSaving, error, toggleInterest, reload} = useStudentProfile();

    return (
        <SafeAreaView edges={["top"]} className="flex-1">
            {/*<View className="flex-1 p-4">*/}


                <ScrollView
                    className="flex-1 px-4"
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
                            <ProfileCard fields={profileFields(profile, session?.user.user_metadata ?? {})}/>
                            <InterestContainer
                                interests={interests}
                                selectedIds={selectedIds}
                                isSaving={isSaving}
                                onToggle={toggleInterest}
                            />
                        </>
                    )}
                </ScrollView>
            {/*</View>*/}
        </SafeAreaView>
    );
}
