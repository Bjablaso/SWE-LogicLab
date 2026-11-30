import {useCallback, useRef, useState} from "react";
import {useFocusEffect} from "expo-router";
import {useEventContext} from "@/context/useEventContext";
import {
    getAllInterests,
    getMe,
    getStudentProfile,
    updateStudentProfile,
    type InterestSetUp,
    type ProfileCreationResponse,
} from "@/services/api";

function errorText(err: unknown, fallback: string): string {
    return err instanceof Error ? err.message : fallback;
}

// The Account page's data: the logged-in student's profile, every interest,
// and which interests are selected
export function useStudentProfile() {
    const {refreshFeed} = useEventContext();

    const [profile, setProfile] = useState<ProfileCreationResponse | null>(null);
    const [interests, setInterests] = useState<InterestSetUp[]>([]);
    const [selectedIds, setSelectedIds] = useState<number[]>([]);
    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const profileRef = useRef<ProfileCreationResponse | null>(null);
    const selectedRef = useRef<number[]>([]);          // what the screen shows
    const savedRef = useRef<number[]>([]);             // what the backend last confirmed
    const pendingSaveRef = useRef<Promise<void>>(Promise.resolve());  // one save at a time
    const pendingCountRef = useRef(0);
    const changedRef = useRef(false);     // refresh Recommended when leaving the page

    function showSelected(ids: number[]) {
        selectedRef.current = ids;
        setSelectedIds(ids);
    }

    const load = useCallback(async () => {
        setError(null);
        try {
            await pendingSaveRef.current;              // a save in flight would be overwritten
            const me = await getMe();
            const [loaded, all] = await Promise.all([
                getStudentProfile(me.student_id),
                getAllInterests(),
            ]);
            if (pendingCountRef.current > 0) return;   // a chip was tapped meanwhile; keep the tap
            profileRef.current = loaded;
            savedRef.current = loaded.interests.map(interest => interest.interest_id);
            setProfile(loaded);
            setInterests(all);
            showSelected(savedRef.current);
        } catch (err) {
            setError(errorText(err, "Couldn't load your profile."));
        }
    }, []);

    const refreshFeedRef = useRef(refreshFeed);
    refreshFeedRef.current = refreshFeed;

    // Reload every time the tab opens (saves and RSVPs add interests too); on the way
    // out, rebuild Recommended once if any chip changed
    useFocusEffect(
        useCallback(() => {
            load();
            return () => {
                if (!changedRef.current) return;
                changedRef.current = false;
                pendingSaveRef.current.then(() => refreshFeedRef.current());
            };
        }, [load])
    );

    async function saveSelected() {
        const student = profileRef.current;
        const wanted = selectedRef.current;
        if (!student || wanted === savedRef.current) return;     // an earlier save already sent it

        try {
            await updateStudentProfile(student.student_id, student.display_name, wanted);
            savedRef.current = wanted;
        } catch (err) {
            showSelected(savedRef.current);                      // undo what didn't save
            setError(errorText(err, "Couldn't save your interests."));
        }
    }

    function toggleInterest(interestId: number) {
        const current = selectedRef.current;
        showSelected(
            current.includes(interestId)
                ? current.filter(id => id !== interestId)
                : [...current, interestId]
        );
        setError(null);
        changedRef.current = true;

        pendingCountRef.current += 1;
        setIsSaving(true);
        pendingSaveRef.current = pendingSaveRef.current.then(saveSelected).then(() => {
            pendingCountRef.current -= 1;
            if (pendingCountRef.current === 0) setIsSaving(false);
        });
    }

    return {profile, interests, selectedIds, isSaving, error, toggleInterest, reload: load};
}
