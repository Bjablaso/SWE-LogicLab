import {useEffect, useState} from "react";
import {SafeAreaView} from "react-native-safe-area-context";
import {KeyboardTypeOptions, Modal, Pressable, Text, TextInput, View} from "react-native";
import {Feather} from "@expo/vector-icons";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import {useTheme} from "@/hooks/use-theme";
import {rem} from "@constants/rem";
import {DiscoverSectionHeader} from "@/component/DiscoverSectionHeader";
import {Toggle} from "@/component/Toggle";
import Onboarding, {OnboardingResult} from "@/component/Onboarding";
import {useLogInContext} from "@/context/useLogInContext";
import {router} from "expo-router";


// ---------------------------------------------------------------- roles

type Role = "student" | "organizer" | "administrator";

const ROLES: {key: Role; label: string; enabled: boolean}[] = [
    {key: "student", label: "Student", enabled: true},
    {key: "organizer", label: "Organizer", enabled: false},          // not built yet
    {key: "administrator", label: "Administrator", enabled: false},  // not built yet
];

const TOWSON = "@students.towson.edu";

// Basic shape check for the secondary email: something@something.something (any domain)
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;


// ---------------------------------------------------------------- sign-up form data

interface SignUpForm {
    role: Role;
    firstName: string;
    lastName: string;
    email: string;
    secondaryEmail: string;
    isOrganizer: boolean;
    organization: string;
    studentId: string;
    password: string;
}

const EMPTY_FORM: SignUpForm = {
    role: "student",
    firstName: "",
    lastName: "",
    email: "",
    secondaryEmail: "",
    isOrganizer: false,
    organization: "",
    studentId: "",
    password: "",
};

// update one field: update("firstName", "Brandon")
type UpdateForm = <K extends keyof SignUpForm>(key: K, value: SignUpForm[K]) => void;


// ---------------------------------------------------------------- role pill

interface RolePillProps {
    label: string;
    selected: boolean;
    enabled: boolean;
    onPress: () => void;
}

function RolePill({label, selected, enabled, onPress}: RolePillProps) {
    return (
        <Pressable
            onPress={onPress}
            disabled={!enabled}
            accessibilityRole="button"
            accessibilityState={{selected, disabled: !enabled}}
            className={`flex-1 items-center justify-center rounded-full border py-3 ${
                selected ? "border-accent bg-accent hover:opacity-90" : "border-control"
            } ${enabled ? "" : "opacity-40"}`}
        >
            <Text
                className={`text-button font-sans-semibold ${selected ? "text-onAccent" : "text-baseFont"}`}
                numberOfLines={1}
            >
                {label}
            </Text>
        </Pressable>
    );
}


// ---------------------------------------------------------------- labeled input

interface FieldProps {
    label: string;
    value: string;
    onChangeText: (v: string) => void;
    placeholder?: string;
    secure?: boolean;
    keyboardType?: KeyboardTypeOptions;
    autoCapitalize?: "none" | "words";
}

function Field({
                   label, value, onChangeText, placeholder, secure,
                   keyboardType = "default", autoCapitalize = "none",
               }: FieldProps) {
    const {colors} = useTheme();
    const [focused, setFocused] = useState(false);

    return (
        <View className="gap-2">
            <Text className="text-body font-sans-bold text-baseFont">{label}</Text>
            <TextInput
                value={value}
                onChangeText={onChangeText}
                placeholder={placeholder}
                placeholderTextColor={colors.baseFont + "80"}   // 50% of the text color
                secureTextEntry={secure}
                autoCapitalize={autoCapitalize}
                autoCorrect={false}
                keyboardType={keyboardType}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                className={`rounded-2xl border bg-input px-4 py-3 text-body font-sans text-baseFont ${
                    focused ? "border-accent" : "border-control"
                }`}
            />
        </View>
    );
}


// ---------------------------------------------------------------- card (shared shell)

function Card({children}: {children: React.ReactNode}) {
    return (
        <View
            className="w-full max-w-md gap-6 rounded-3xl border border-border bg-surface p-8"
            style={{
                shadowColor: "#000",
                shadowOpacity: 0.4,
                shadowRadius: rem(2),
                shadowOffset: {width: 0, height: rem(1)},
                elevation: 12,
            }}
        >
            {children}
        </View>
    );
}


// ---------------------------------------------------------------- back arrow (top-right)

function BackButton({onPress, label}: {onPress: () => void; label: string}) {
    const {colors} = useTheme();
    const [hovered, setHovered] = useState(false);

    return (
        <Pressable
            className="absolute right-2 top-2 rounded-lg px-3"
            accessibilityRole="button"
            accessibilityLabel={label}
            onPress={onPress}
            onHoverIn={() => setHovered(true)}
            onHoverOut={() => setHovered(false)}
            style={{backgroundColor: hovered ? "rgba(255, 199, 0, 0.2)" : "transparent"}}
        >
            <MaterialCommunityIcons name="keyboard-backspace" size={rem(1.5)} color={colors.baseFont}/>
        </Pressable>
    );
}


// ---------------------------------------------------------------- step indicator

function StepIndicator({step, total}: {step: number; total: number}) {
    return (
        <View className="gap-2">
            <Text className="text-body font-sans-semibold text-baseFont opacity-70">
                Step {step} of {total}
            </Text>
            <View className="flex-row gap-2">
                {Array.from({length: total}, (_, i) => (
                    <View
                        key={i}
                        className={`h-1 flex-1 rounded-full ${i < step ? "bg-accent" : "bg-control"}`}
                    />
                ))}
            </View>
        </View>
    );
}


// ---------------------------------------------------------------- error line

function ErrorText({message}: {message: string | null}) {
    if (!message) return null;
    return <Text className="text-body font-sans-semibold text-red-400">{message}</Text>;
}


// ---------------------------------------------------------------- CREATE ACCOUNT: step 1 (about you)

interface StepOneProps {
    form: SignUpForm;
    update: UpdateForm;
    onNext: () => void;
    onBack: () => void;
}

function CreateAccountStepOne({form, update, onNext, onBack}: StepOneProps) {
    const [error, setError] = useState<string | null>(null);

    const next = () => {
        if (!form.firstName.trim() || !form.lastName.trim()) {
            setError("Enter your first and last name");
            return;
        }
        if (!form.email.trim().toLowerCase().endsWith(TOWSON)) {
            setError("Use your @students.towson.edu email");
            return;
        }
        const secondary = form.secondaryEmail.trim().toLowerCase();
        if (secondary && !EMAIL_PATTERN.test(secondary)) {
            setError("Secondary email doesn't look valid");
            return;
        }
        if (secondary && secondary === form.email.trim().toLowerCase()) {
            setError("Secondary email must be different from your university email");
            return;
        }
        setError(null);
        onNext();
    };

    return (
        <Card>
            <BackButton onPress={onBack} label="Back to login"/>

            <DiscoverSectionHeader text="Create an account" textSize="xxl"/>
            <StepIndicator step={1} total={2}/>

            <Text className="text-body font-sans text-baseFont opacity-70">
                Use your university email. Your role decides what you can do.
            </Text>

            {/* Role */}
            <View className="gap-3">
                <Text className="text-body font-sans-bold text-baseFont">Role</Text>
                <View className="flex-row gap-3">
                    {ROLES.map(r => (
                        <RolePill
                            key={r.key}
                            label={r.label}
                            selected={form.role === r.key}
                            enabled={r.enabled}
                            onPress={() => update("role", r.key)}
                        />
                    ))}
                </View>
            </View>

            {/* Name */}
            <View className="w-full flex-row gap-3">
                <View className="min-w-0 flex-1">
                    <Field
                        label="First name"
                        value={form.firstName}
                        onChangeText={v => update("firstName", v)}
                        placeholder="First name"
                        autoCapitalize="words"
                    />
                </View>
                <View className="min-w-0 flex-1">
                    <Field
                        label="Last name"
                        value={form.lastName}
                        onChangeText={v => update("lastName", v)}
                        placeholder="Last name"
                        autoCapitalize="words"
                    />
                </View>
            </View>

            <Field
                label="University email"
                value={form.email}
                onChangeText={v => update("email", v)}
                placeholder="name@students.towson.edu"
                keyboardType="email-address"
            />
            <Field
                label="Secondary email (optional)"
                value={form.secondaryEmail}
                onChangeText={v => update("secondaryEmail", v)}
                placeholder="firstname.lastname@gmail.com"
                keyboardType="email-address"
            />

            <ErrorText message={error}/>

            <Pressable
                onPress={next}
                accessibilityRole="button"
                className="items-center justify-center rounded-full bg-accent py-4 hover:opacity-90 active:opacity-80"
            >
                <Text className="text-button font-sans-bold text-onAccent">Next</Text>
            </Pressable>
        </Card>
    );
}


// ---------------------------------------------------------------- CREATE ACCOUNT: step 2 (account)

interface StepTwoProps {
    form: SignUpForm;
    update: UpdateForm;
    onBack: () => void;
    onNext: () => void;          // goes to onboarding (no Supabase call yet)
}

function CreateAccountStepTwo({form, update, onBack, onNext}: StepTwoProps) {
    const [error, setError] = useState<string | null>(null);

    const next = () => {
        if (form.isOrganizer && !form.organization.trim()) {
            setError("Enter your student organization");
            return;
        }
        if (form.password.length < 6) {
            setError("Password must be at least 6 characters");
            return;
        }
        setError(null);
        onNext();
    };

    return (
        <Card>
            <BackButton onPress={onBack} label="Back to step 1"/>

            <DiscoverSectionHeader text="Create an account" textSize="xxl"/>
            <StepIndicator step={2} total={2}/>

            <Text className="text-body font-sans text-baseFont opacity-70">
                Signing up as {form.firstName} {form.lastName} · {form.email}
            </Text>

            {/* Organizer toggle */}
            <View className="flex-row items-center gap-3">
                <View className="flex-1">
                    <Text className="text-body font-sans-bold text-baseFont">I also organize events</Text>
                    <Text className="text-body font-sans text-baseFont opacity-70">
                        For a student organization. Adds the Organizer role to your account.
                    </Text>
                </View>
                <Toggle
                    initialValue={form.isOrganizer}
                    onValueChange={v => update("isOrganizer", v)}
                />
            </View>

            {form.isOrganizer && (
                <Field
                    label="Student organization"
                    value={form.organization}
                    onChangeText={v => update("organization", v)}
                    placeholder="e.g., CyberSecurity Club"
                    autoCapitalize="words"
                />
            )}

            <Field
                label="Student ID (optional)"
                value={form.studentId}
                onChangeText={v => update("studentId", v)}
                placeholder="1145L893"
            />

            <Field
                label="Password"
                value={form.password}
                onChangeText={v => update("password", v)}
                placeholder="at least 6 characters"
                secure
            />

            <ErrorText message={error}/>

            <View className="flex-row gap-3">
                <Pressable
                    onPress={onBack}
                    accessibilityRole="button"
                    className="flex-1 items-center justify-center rounded-full border border-control py-4 hover:bg-control active:opacity-80"
                >
                    <Text className="text-button font-sans-semibold text-baseFont">Back</Text>
                </Pressable>
                <Pressable
                    onPress={next}
                    accessibilityRole="button"
                    className="flex-1 items-center justify-center rounded-full bg-accent py-4 hover:opacity-90 active:opacity-80"
                >
                    <Text className="text-button font-sans-bold text-onAccent">Continue</Text>
                </Pressable>
            </View>
        </Card>
    );
}


// ---------------------------------------------------------------- CONFIRM EMAIL (after onboarding)

// ---------------------------------------------------------------- CONFIRM EMAIL pop-up (after onboarding)

interface ConfirmEmailModalProps {
    visible: boolean;
    email: string;
    onConfirm: () => Promise<void>;     // logs in; throws if email isn't confirmed yet
}

function ConfirmEmailModal({visible, email, onConfirm}: ConfirmEmailModalProps) {
    const {colors} = useTheme();
    const [error, setError] = useState<string | null>(null);
    const [checking, setChecking] = useState(false);

    const ok = async () => {
        if (checking) return;
        setError(null);
        setChecking(true);
        try {
            await onConfirm();          // success → isAuthenticated → /discover
        } catch (e) {
            setError(e instanceof Error ? e.message : "Your account isn't confirmed yet");
        } finally {
            setChecking(false);
        }
    };

    return (
        <Modal visible={visible} transparent animationType="fade" onRequestClose={() => {}}>
            <View
                className="flex-1 items-center justify-center px-6"
                style={{backgroundColor: "rgba(0,0,0,0.6)"}}
            >
                <View style={{width: "100%", maxWidth: rem(28), backgroundColor: colors.surface, borderRadius: rem(1.5)}}>
                    <Card>
                        <Feather name="mail" size={rem(2.5)} color={colors.accent}/>
                        <DiscoverSectionHeader text="Check your email" textSize="xxl"/>

                        <Text className="text-body font-sans text-baseFont">
                            We sent a confirmation link to{" "}
                            <Text className="font-sans-bold">{email}</Text>.
                            Confirm it to set up your account, then tap OK.
                        </Text>
                        <Text className="text-body font-sans text-baseFont opacity-70">
                            Don't see it? Check your spam or junk folder.
                        </Text>

                        <ErrorText message={error}/>

                        <Pressable
                            onPress={ok}
                            disabled={checking}
                            accessibilityRole="button"
                            className={`items-center justify-center rounded-full bg-accent py-4 hover:opacity-90 active:opacity-80 ${
                                checking ? "opacity-60" : ""
                            }`}
                        >
                            <Text className="text-button font-sans-bold text-onAccent">
                                {checking ? "Checking..." : "OK"}
                            </Text>
                        </Pressable>
                    </Card>
                </View>
            </View>
        </Modal>
    );
}


// ---------------------------------------------------------------- LOGIN panel

interface LoginPanelProps {
    email: string;
    setEmail: (v: string) => void;
    password: string;
    setPassword: (v: string) => void;
    onLogin: () => void;
    onCreateAccount: () => void;
    notice?: string | null;     // e.g. "We sent a confirmation link..."
    error?: string | null;      // e.g. "Invalid email or password"
    loggingIn?: boolean;
}

function LoginPanel({
                        email, setEmail, password, setPassword,
                        onLogin, onCreateAccount, notice, error, loggingIn = false,
                    }: LoginPanelProps) {
    const {colors, isDark, setScheme} = useTheme();

    return (
        <Card>
            {/* Theme toggle */}
            <Pressable
                onPress={() => setScheme(isDark ? "light" : "dark")}
                accessibilityRole="button"
                className="flex-row items-center gap-2 self-end rounded-full border border-control px-4 py-2 hover:bg-control"
            >
                <Feather name={isDark ? "sun" : "moon"} size={rem(1)} color={colors.baseFont}/>
                <Text className="text-body font-sans-semibold text-baseFont">
                    {isDark ? "Light mode" : "Dark mode"}
                </Text>
            </Pressable>

            {/* Title + underline + subtitle */}
            <View className="gap-3">
                <View className="self-start">
                    <Text className="text-title font-display text-baseFont">Campus Connect</Text>
                    <View className="mt-2 h-1 rounded-full bg-accent"/>
                </View>
                <Text className="text-body font-sans text-baseFont opacity-70">
                    Log in to discover campus events picked for you.
                </Text>
            </View>

            {notice && (
                <Text className="text-body font-sans-semibold text-accent">{notice}</Text>
            )}

            {/* Inputs */}
            <Field
                label="University email"
                value={email}
                onChangeText={setEmail}
                placeholder="name@students.towson.edu"
                keyboardType="email-address"
            />
            <Field
                label="Password"
                value={password}
                onChangeText={setPassword}
                secure
            />

            <ErrorText message={error ?? null}/>

            {/* Actions */}
            <View className="gap-4">
                <Pressable
                    onPress={onLogin}
                    disabled={loggingIn}
                    accessibilityRole="button"
                    className={`items-center justify-center rounded-full bg-accent py-4 hover:opacity-90 active:opacity-80 ${
                        loggingIn ? "opacity-60" : ""
                    }`}
                >
                    <Text className="text-button font-sans-bold text-onAccent">
                        {loggingIn ? "Logging in..." : "Log in"}
                    </Text>
                </Pressable>

                <Pressable
                    accessibilityRole="button"
                    className="items-center justify-center rounded-full border border-control py-4 hover:bg-control active:opacity-80"
                >
                    <Text className="text-button font-sans-semibold text-baseFont">
                        Sign in with university SSO
                    </Text>
                </Pressable>
            </View>

            {/* Footer link */}
            <Text className="text-body font-sans text-baseFont">
                New here?{" "}
                <Text
                    onPress={onCreateAccount}
                    className="font-sans-bold text-accent underline hover:opacity-70"
                >
                    Create an account
                </Text>
            </Text>
        </Card>
    );
}


// ---------------------------------------------------------------- screen

type Screen = "login" | "signup-1" | "signup-2" | "onboarding";

export default function Login() {
    const {colors} = useTheme();

    const [screen, setScreen] = useState<Screen>("login");
    const {login, signUp, isAuthenticated} = useLogInContext();

    // login
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [loginError, setLoginError] = useState<string | null>(null);
    const [loggingIn, setLoggingIn ] = useState(false);
    const [notice, setNotice] = useState<string | null>(null);

    // sign-up: one object for both steps, so nothing is lost moving between them
    const [form, setForm] = useState<SignUpForm>(EMPTY_FORM);
    const update: UpdateForm = (key, value) => setForm(f => ({...f, [key]: value}));

    // onboarding answers: kept here, sent to the backend once the account is confirmed (next step)
    const [showConfirm, setShowConfirm] = useState(false);

    useEffect(() => {
        if (isAuthenticated) {
            router.replace("/discover");
        }
    }, [isAuthenticated]);

    const onLogin = async () => {
        if (loggingIn) return;
        if (!email.trim() || !password) {
            setLoginError("Enter your email and password");
            return;
        }
        setLoginError(null);
        setNotice(null);
        setLoggingIn(true);
        try {
            // Supabase sign-in; on success the context's session updates and
            // isAuthenticated becomes true, so the app switches away from this screen
            await login(email, password);
        } catch (e) {
            setLoginError(e instanceof Error ? e.message : "Could not log in");
        } finally {
            setLoggingIn(false);
        }
    };

    // Last onboarding step → create the Supabase account. Throws → Onboarding shows the error.
    // Last onboarding step → create the Supabase account, then show the pop-up
    const onFinishOnboarding = async (_result: OnboardingResult) => {
        await signUp(form);          // throws → Onboarding shows the error
        setShowConfirm(true);
    };

    // "Go to Discover" on the confirm screen → log in with what they just typed.
    // Not confirmed yet → throws "Confirm your email first…", shown on that screen.
    const onConfirmedContinue = async () => {
        await login(form.email.trim().toLowerCase(), form.password);
    };

    const backToLogin = () => {
        const universityEmail = form.email.trim().toLowerCase();
        setNotice(`Confirm the link we sent to ${universityEmail}, then log in.`);
        setEmail(universityEmail);   // prefill the login email
        setPassword("");
        setLoginError(null);
        setForm(EMPTY_FORM);
        setScreen("login");
    };

    // Onboarding is full-screen (it has its own centered card + scroll)
    if (screen === "onboarding") {
        return (
            <SafeAreaView edges={["top", "bottom"]} className="flex-1" style={{backgroundColor: colors.background}}>
                <Onboarding
                    firstName={form.firstName.trim()}
                    onFinish={onFinishOnboarding}
                    onExit={() => setScreen("signup-2")}
                />
                <ConfirmEmailModal
                    visible={showConfirm}
                    email={form.email.trim().toLowerCase()}
                    onConfirm={onConfirmedContinue}
                />
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView
            edges={["top", "bottom"]}
            className="flex-1 flex-col justify-center"
            style={{backgroundColor: colors.background}}
        >
            {/* Background: solid yellow circle, bottom-left, partly off-screen */}
            <View
                pointerEvents="none"
                className="absolute rounded-full bg-accent"
                style={{width: rem(32), height: rem(32), left: -rem(6), bottom: -rem(10), opacity: 0.9}}
            />

            {/* Background: yellow circle outline, top-right, partly off-screen */}
            <View
                pointerEvents="none"
                className="absolute rounded-full border-2 border-accent"
                style={{width: rem(30), height: rem(30), right: -rem(8), top: -rem(12), opacity: 0.5}}
            />

            <View className="flex-grow items-center justify-center px-6 py-10">
                {screen === "login" && (
                    <LoginPanel
                        email={email}
                        setEmail={setEmail}
                        password={password}
                        setPassword={setPassword}
                        onLogin={onLogin}
                        onCreateAccount={() => {
                            setNotice(null);
                            setLoginError(null);
                            setScreen("signup-1");
                        }}
                        notice={notice}
                        error={loginError}
                        loggingIn={loggingIn}
                    />
                )}

                {screen === "signup-1" && (
                    <CreateAccountStepOne
                        form={form}
                        update={update}
                        onNext={() => setScreen("signup-2")}
                        onBack={() => setScreen("login")}
                    />
                )}

                {screen === "signup-2" && (
                    <CreateAccountStepTwo
                        form={form}
                        update={update}
                        onBack={() => setScreen("signup-1")}
                        onNext={() => setScreen("onboarding")}
                    />
                )}
            </View>
        </SafeAreaView>
    );
}


// import {useContext, useState} from "react";
// import {SafeAreaView} from "react-native-safe-area-context";
// import {KeyboardTypeOptions, Pressable, Text, TextInput, View} from "react-native";
// import {Feather} from "@expo/vector-icons";
// import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
// import {useTheme} from "@/hooks/use-theme";
// import {rem} from "@constants/rem";
// import {DiscoverSectionHeader} from "@/component/DiscoverSectionHeader";
// import {Toggle} from "@/component/Toggle";
// import {useLogInContext} from "@/context/useLogInContext";
//
//
// // ---------------------------------------------------------------- roles
//
// type Role = "student" | "organizer" | "administrator";
//
// const ROLES: {key: Role; label: string; enabled: boolean}[] = [
//     {key: "student", label: "Student", enabled: true},
//     {key: "organizer", label: "Organizer", enabled: false},          // not built yet
//     {key: "administrator", label: "Administrator", enabled: false},  // not built yet
// ];
//
// const TOWSON = "@students.towson.edu";
//
//
// // ---------------------------------------------------------------- sign-up form data
//
// interface SignUpForm {
//     role: Role;
//     firstName: string;
//     lastName: string;
//     email: string;
//     secondaryEmail: string;
//     isOrganizer: boolean;
//     organization: string;
//     studentId: string;
//     password: string;
// }
//
// const EMPTY_FORM: SignUpForm = {
//     role: "student",
//     firstName: "",
//     lastName: "",
//     email: "",
//     secondaryEmail: "",
//     isOrganizer: false,
//     organization: "",
//     studentId: "",
//     password: "",
// };
//
// // update one field: update("firstName", "Brandon")
// type UpdateForm = <K extends keyof SignUpForm>(key: K, value: SignUpForm[K]) => void;
//
//
// // ---------------------------------------------------------------- role pill
//
// interface RolePillProps {
//     label: string;
//     selected: boolean;
//     enabled: boolean;
//     onPress: () => void;
// }
//
// function RolePill({label, selected, enabled, onPress}: RolePillProps) {
//     return (
//         <Pressable
//             onPress={onPress}
//             disabled={!enabled}
//             accessibilityRole="button"
//             accessibilityState={{selected, disabled: !enabled}}
//             className={`flex-1 items-center justify-center rounded-full border py-3 ${
//                 selected ? "border-accent bg-accent hover:opacity-90" : "border-control"
//             } ${enabled ? "" : "opacity-40"}`}
//         >
//             <Text
//                 className={`text-button font-sans-semibold ${selected ? "text-onAccent" : "text-baseFont"}`}
//                 numberOfLines={1}
//             >
//                 {label}
//             </Text>
//         </Pressable>
//     );
// }
//
//
// // ---------------------------------------------------------------- labeled input
//
// interface FieldProps {
//     label: string;
//     value: string;
//     onChangeText: (v: string) => void;
//     placeholder?: string;
//     secure?: boolean;
//     keyboardType?: KeyboardTypeOptions;
//     autoCapitalize?: "none" | "words";
// }
//
// function Field({
//                    label, value, onChangeText, placeholder, secure,
//                    keyboardType = "default", autoCapitalize = "none",
//                }: FieldProps) {
//     const {colors} = useTheme();
//     const [focused, setFocused] = useState(false);
//
//     return (
//         <View className="gap-2">
//             <Text className="text-body font-sans-bold text-baseFont">{label}</Text>
//             <TextInput
//                 value={value}
//                 onChangeText={onChangeText}
//                 placeholder={placeholder}
//                 placeholderTextColor={colors.baseFont + "80"}   // 50% of the text color
//                 secureTextEntry={secure}
//                 autoCapitalize={autoCapitalize}
//                 autoCorrect={false}
//                 keyboardType={keyboardType}
//                 onFocus={() => setFocused(true)}
//                 onBlur={() => setFocused(false)}
//                 className={`rounded-2xl border bg-input px-4 py-3 text-body font-sans text-baseFont ${
//                     focused ? "border-accent" : "border-control"
//                 }`}
//             />
//         </View>
//     );
// }
//
//
// // ---------------------------------------------------------------- card (shared shell)
//
// function Card({children}: {children: React.ReactNode}) {
//     return (
//         <View
//             className="w-full max-w-md gap-6 rounded-3xl border border-border bg-surface p-8"
//             style={{
//                 shadowColor: "#000",
//                 shadowOpacity: 0.4,
//                 shadowRadius: rem(2),
//                 shadowOffset: {width: 0, height: rem(1)},
//                 elevation: 12,
//             }}
//         >
//             {children}
//         </View>
//     );
// }
//
//
// // ---------------------------------------------------------------- back arrow (top-right)
//
// function BackButton({onPress, label}: {onPress: () => void; label: string}) {
//     const {colors} = useTheme();
//     const [hovered, setHovered] = useState(false);
//
//     return (
//         <Pressable
//             className="absolute right-2 top-2 rounded-lg px-3"
//             accessibilityRole="button"
//             accessibilityLabel={label}
//             onPress={onPress}
//             onHoverIn={() => setHovered(true)}
//             onHoverOut={() => setHovered(false)}
//             style={{backgroundColor: hovered ? "rgba(255, 199, 0, 0.2)" : "transparent"}}
//         >
//             <MaterialCommunityIcons name="keyboard-backspace" size={rem(1.5)} color={colors.baseFont}/>
//         </Pressable>
//     );
// }
//
//
// // ---------------------------------------------------------------- step indicator
//
// function StepIndicator({step, total}: {step: number; total: number}) {
//     return (
//         <View className="gap-2">
//             <Text className="text-body font-sans-semibold text-baseFont opacity-70">
//                 Step {step} of {total}
//             </Text>
//             <View className="flex-row gap-2">
//                 {Array.from({length: total}, (_, i) => (
//                     <View
//                         key={i}
//                         className={`h-1 flex-1 rounded-full ${i < step ? "bg-accent" : "bg-control"}`}
//                     />
//                 ))}
//             </View>
//         </View>
//     );
// }
//
//
// // ---------------------------------------------------------------- error line
//
// function ErrorText({message}: {message: string | null}) {
//     if (!message) return null;
//     return <Text className="text-body font-sans-semibold text-red-400">{message}</Text>;
// }
//
//
// // ---------------------------------------------------------------- CREATE ACCOUNT: step 1 (about you)
//
// interface StepOneProps {
//     form: SignUpForm;
//     update: UpdateForm;
//     onNext: () => void;
//     onBack: () => void;
// }
//
// function CreateAccountStepOne({form, update, onNext, onBack}: StepOneProps) {
//     const [error, setError] = useState<string | null>(null);
//
//     const next = () => {
//         if (!form.firstName.trim() || !form.lastName.trim()) {
//             setError("Enter your first and last name");
//             return;
//         }
//         if (!form.email.trim().toLowerCase().endsWith(TOWSON)) {
//             setError("Use your @students.towson.edu email");
//             return;
//         }
//         setError(null);
//         onNext();
//     };
//
//     return (
//         <Card>
//             <BackButton onPress={onBack} label="Back to login"/>
//
//             <DiscoverSectionHeader text="Create an account" textSize="xxl"/>
//             <StepIndicator step={1} total={2}/>
//
//             <Text className="text-body font-sans text-baseFont opacity-70">
//                 Use your university email. Your role decides what you can do.
//             </Text>
//
//             {/* Role */}
//             <View className="gap-3">
//                 <Text className="text-body font-sans-bold text-baseFont">Role</Text>
//                 <View className="flex-row gap-3">
//                     {ROLES.map(r => (
//                         <RolePill
//                             key={r.key}
//                             label={r.label}
//                             selected={form.role === r.key}
//                             enabled={r.enabled}
//                             onPress={() => update("role", r.key)}
//                         />
//                     ))}
//                 </View>
//             </View>
//
//             {/* Name */}
//             <View className="w-full flex-row gap-3">
//                 <View className="min-w-0 flex-1">
//                     <Field
//                         label="First name"
//                         value={form.firstName}
//                         onChangeText={v => update("firstName", v)}
//                         placeholder="First name"
//                         autoCapitalize="words"
//                     />
//                 </View>
//                 <View className="min-w-0 flex-1">
//                     <Field
//                         label="Last name"
//                         value={form.lastName}
//                         onChangeText={v => update("lastName", v)}
//                         placeholder="Last name"
//                         autoCapitalize="words"
//                     />
//                 </View>
//             </View>
//
//             <Field
//                 label="University email"
//                 value={form.email}
//                 onChangeText={v => update("email", v)}
//                 placeholder="name@students.towson.edu"
//                 keyboardType="email-address"
//             />
//             <Field
//                 label="Secondary email (optional)"
//                 value={form.secondaryEmail}
//                 onChangeText={v => update("secondaryEmail", v)}
//                 placeholder="firstname.lastname@gmail.com"
//                 keyboardType="email-address"
//             />
//
//             <ErrorText message={error}/>
//
//             <Pressable
//                 onPress={next}
//                 accessibilityRole="button"
//                 className="items-center justify-center rounded-full bg-accent py-4 hover:opacity-90 active:opacity-80"
//             >
//                 <Text className="text-button font-sans-bold text-onAccent">Next</Text>
//             </Pressable>
//         </Card>
//     );
// }
//
//
// // ---------------------------------------------------------------- CREATE ACCOUNT: step 2 (account)
//
// interface StepTwoProps {
//     form: SignUpForm;
//     update: UpdateForm;
//     onBack: () => void;
//     onSubmit: () => void;
// }
//
// function CreateAccountStepTwo({form, update, onBack, onSubmit}: StepTwoProps) {
//     const [error, setError] = useState<string | null>(null);
//
//     const submit = () => {
//         if (form.isOrganizer && !form.organization.trim()) {
//             setError("Enter your student organization");
//             return;
//         }
//         if (form.password.length < 6) {
//             setError("Password must be at least 6 characters");
//             return;
//         }
//         setError(null);
//         onSubmit();
//     };
//
//     return (
//         <Card>
//             <BackButton onPress={onBack} label="Back to step 1"/>
//
//             <DiscoverSectionHeader text="Create an account" textSize="xxl"/>
//             <StepIndicator step={2} total={2}/>
//
//             <Text className="text-body font-sans text-baseFont opacity-70">
//                 Signing up as {form.firstName} {form.lastName} · {form.email}
//             </Text>
//
//             {/* Organizer toggle */}
//             <View className="flex-row items-center gap-3">
//                 <View className="flex-1">
//                     <Text className="text-body font-sans-bold text-baseFont">I also organize events</Text>
//                     <Text className="text-body font-sans text-baseFont opacity-70">
//                         For a student organization. Adds the Organizer role to your account.
//                     </Text>
//                 </View>
//                 <Toggle
//                     initialValue={form.isOrganizer}
//                     onValueChange={v => update("isOrganizer", v)}
//                 />
//             </View>
//
//             {form.isOrganizer && (
//                 <Field
//                     label="Student organization"
//                     value={form.organization}
//                     onChangeText={v => update("organization", v)}
//                     placeholder="e.g., CyberSecurity Club"
//                     autoCapitalize="words"
//                 />
//             )}
//
//             <Field
//                 label="Student ID (optional)"
//                 value={form.studentId}
//                 onChangeText={v => update("studentId", v)}
//                 placeholder="1145L893"
//             />
//
//             <Field
//                 label="Password"
//                 value={form.password}
//                 onChangeText={v => update("password", v)}
//                 placeholder="at least 6 characters"
//                 secure
//             />
//
//             <ErrorText message={error}/>
//
//             <View className="flex-row gap-3">
//                 <Pressable
//                     onPress={onBack}
//                     accessibilityRole="button"
//                     className="flex-1 items-center justify-center rounded-full border border-control py-4 hover:bg-control active:opacity-80"
//                 >
//                     <Text className="text-button font-sans-semibold text-baseFont">Back</Text>
//                 </Pressable>
//                 <Pressable
//                     onPress={submit}
//                     accessibilityRole="button"
//                     className="flex-1 items-center justify-center rounded-full bg-accent py-4 hover:opacity-90 active:opacity-80"
//                 >
//                     <Text className="text-button font-sans-bold text-onAccent">Create account</Text>
//                 </Pressable>
//             </View>
//         </Card>
//     );
// }
//
//
// // ---------------------------------------------------------------- LOGIN panel
//
// interface LoginPanelProps {
//     email: string;
//     setEmail: (v: string) => void;
//     password: string;
//     setPassword: (v: string) => void;
//     onLogin: () => void;
//     onCreateAccount: () => void;
// }
//
// function LoginPanel({email, setEmail, password, setPassword, onLogin, onCreateAccount}: LoginPanelProps) {
//     const {colors, isDark, setScheme} = useTheme();
//
//     return (
//         <Card>
//             {/* Theme toggle */}
//             <Pressable
//                 onPress={() => setScheme(isDark ? "light" : "dark")}
//                 accessibilityRole="button"
//                 className="flex-row items-center gap-2 self-end rounded-full border border-control px-4 py-2 hover:bg-control"
//             >
//                 <Feather name={isDark ? "sun" : "moon"} size={rem(1)} color={colors.baseFont}/>
//                 <Text className="text-body font-sans-semibold text-baseFont">
//                     {isDark ? "Light mode" : "Dark mode"}
//                 </Text>
//             </Pressable>
//
//             {/* Title + underline + subtitle */}
//             <View className="gap-3">
//                 <View className="self-start">
//                     <Text className="text-title font-display text-baseFont">Campus Connect</Text>
//                     <View className="mt-2 h-1 rounded-full bg-accent"/>
//                 </View>
//                 <Text className="text-body font-sans text-baseFont opacity-70">
//                     Log in to discover campus events picked for you.
//                 </Text>
//             </View>
//
//             {/* Inputs */}
//             <Field
//                 label="University email"
//                 value={email}
//                 onChangeText={setEmail}
//                 placeholder="name@students.towson.edu"
//                 keyboardType="email-address"
//             />
//             <Field
//                 label="Password"
//                 value={password}
//                 onChangeText={setPassword}
//                 secure
//             />
//
//             {/* Actions */}
//             <View className="gap-4">
//                 <Pressable
//                     onPress={onLogin}
//                     accessibilityRole="button"
//                     className="items-center justify-center rounded-full bg-accent py-4 hover:opacity-90 active:opacity-80"
//                 >
//                     <Text className="text-button font-sans-bold text-onAccent">Log in</Text>
//                 </Pressable>
//
//                 <Pressable
//                     accessibilityRole="button"
//                     className="items-center justify-center rounded-full border border-control py-4 hover:bg-control active:opacity-80"
//                 >
//                     <Text className="text-button font-sans-semibold text-baseFont">
//                         Sign in with university SSO
//                     </Text>
//                 </Pressable>
//             </View>
//
//             {/* Footer link */}
//             <Text className="text-body font-sans text-baseFont">
//                 New here?{" "}
//                 <Text
//                     onPress={onCreateAccount}
//                     className="font-sans-bold text-accent underline hover:opacity-70"
//                 >
//                     Create an account
//                 </Text>
//             </Text>
//         </Card>
//     );
// }
//
//
// // ---------------------------------------------------------------- screen
//
// type Screen = "login" | "signup-1" | "signup-2";
//
// export default function Login() {
//     const {colors} = useTheme();
//
//     const [screen, setScreen] = useState<Screen>("login");
//     const{login} = useLogInContext()
//
//     // login
//     const [email, setEmail] = useState("");
//     const [password, setPassword] = useState("");
//
//     // sign-up: one object for both steps, so nothing is lost moving between them
//     const [form, setForm] = useState<SignUpForm>(EMPTY_FORM);
//     const update: UpdateForm = (key, value) => setForm(f => ({...f, [key]: value}));
//
//     const onLogin = () => {
//         // TODO: supabase.auth.signInWithPassword({email, password}), then store the student id
//         login()
//     };
//
//     const onCreateAccount = () => {
//         // TODO: supabase.auth.signUp(...) then registerStudent(form)
//         setEmail(form.email);        // prefill the login email
//         setForm(EMPTY_FORM);
//         setScreen("login");
//     };
//
//     return (
//         <SafeAreaView
//             edges={["top", "bottom"]}
//             className="flex-1 flex-col justify-center"
//             style={{backgroundColor: colors.background}}
//         >
//             {/* Background: solid yellow circle, bottom-left, partly off-screen */}
//             <View
//                 pointerEvents="none"
//                 className="absolute rounded-full bg-accent"
//                 style={{width: rem(32), height: rem(32), left: -rem(6), bottom: -rem(10), opacity: 0.9}}
//             />
//
//             {/* Background: yellow circle outline, top-right, partly off-screen */}
//             <View
//                 pointerEvents="none"
//                 className="absolute rounded-full border-2 border-accent"
//                 style={{width: rem(30), height: rem(30), right: -rem(8), top: -rem(12), opacity: 0.5}}
//             />
//
//             <View className="flex-grow items-center justify-center px-6 py-10">
//                 {screen === "login" && (
//                     <LoginPanel
//                         email={email}
//                         setEmail={setEmail}
//                         password={password}
//                         setPassword={setPassword}
//                         onLogin={onLogin}
//                         onCreateAccount={() => setScreen("signup-1")}
//                     />
//                 )}
//
//                 {screen === "signup-1" && (
//                     <CreateAccountStepOne
//                         form={form}
//                         update={update}
//                         onNext={() => setScreen("signup-2")}
//                         onBack={() => setScreen("login")}
//                     />
//                 )}
//
//                 {screen === "signup-2" && (
//                     <CreateAccountStepTwo
//                         form={form}
//                         update={update}
//                         onBack={() => setScreen("signup-1")}
//                         onSubmit={onCreateAccount}
//                     />
//                 )}
//             </View>
//         </SafeAreaView>
//     );
// }