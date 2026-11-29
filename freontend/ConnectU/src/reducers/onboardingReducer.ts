import {OnboardingAction, UserPicked} from "@/insterface/onboardingInterface";

export const initialOnboarding: UserPicked = {
    userID: null,
    interest: [],
};

export function onboardingReducer(state: UserPicked, action: OnboardingAction): UserPicked {
    switch (action.type) {
        case "ADD_INTEREST": {
            const {category, interest} = action.payload;

            const existing = state.interest.find(i => i.category === category);

            // category not there yet → add it with this one interest
            if (!existing) {
                return {...state, interest: [...state.interest, {category, interests: [interest]}]};
            }

            // already picked → nothing changes
            if (existing.interests.includes(interest)) return state;

            // add the interest to that category
            return {
                ...state,
                interest: state.interest.map(i =>
                    i.category === category ? {...i, interests: [...i.interests, interest]} : i,
                ),
            };
        }

        case "REMOVE_INTEREST": {
            const {category, interest} = action.payload;
            return {
                ...state,
                interest: state.interest
                    .map(i =>
                        i.category === category
                            ? {...i, interests: i.interests.filter(x => x !== interest)}
                            : i,
                    )
                    .filter(i => i.interests.length > 0),     // drop a category once it's empty
            };
        }

        case "ADD_USER_ID": {
            return {...state, userID: action.payload.user_id};
        }

        default:
            return state;
    }
}