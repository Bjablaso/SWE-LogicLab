import {LoginInterfaceProps} from "@/insterface/loginInterface";

export type CategoryName =
    | "Academics" | "Arts & Culture" | "Career/Professional Development"
    | "Leadership & Civic Engagement" | "Student Life" | "Wellbeing"
    | "Athletics & Recreation";

interface UserInterest {
    category: CategoryName;
    interests: string[];
}

export interface UserPicked {
    userID: number | null;      // null until the account is confirmed + logged in
    interest: UserInterest[] ;
}

// export interface OnboardingInterfaceProps {
//     userPiced: UserPicked;
//     send: () => Promise<void>;
//     dispatch: React.Dispatch<AccountInterestAction>
// }

export type OnboardingAction =
    | {type: "ADD_INTEREST"; payload: {category: CategoryName; interest: string; }}
    | {type: "REMOVE_INTEREST"; payload:  {category: CategoryName; interest: string;}}
    | {type: "ADD_USER_ID"; payload: { user_id: number }}
    | {type: "STORE_ONBOARDING"}
    | {type: "RETRIEVE_ONBOARDING"; payload: UserPicked}
    | {type: "LOAD_ONBOARDING"; payload: UserPicked}; //this function will load user information everytime we login

