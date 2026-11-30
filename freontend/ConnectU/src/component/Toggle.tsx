import {useEffect, useRef, useState} from "react";
import {Animated, Easing, Platform, Pressable} from "react-native";
import {rem} from "@constants/rem";

interface ToggleProps {
    initialValue?: boolean;
    onValueChange?: (value: boolean) => void;
    disabled?: boolean;
}

const TRACK_W = rem(3.5);
const TRACK_H = rem(2);
const KNOB = rem(1.5);
const PAD = (TRACK_H - KNOB) / 2;

export function Toggle({initialValue = false, onValueChange, disabled = false}: ToggleProps) {
    const [value, setValue] = useState<boolean>(initialValue);
    const progress = useRef(new Animated.Value(initialValue ? 1 : 0)).current;

    const toggle = () => {
        const next = !value;
        setValue(next);
        onValueChange?.(next);
    };

    useEffect(() => {
        const animation = Animated.timing(progress, {
            toValue: value ? 1 : 0,
            duration: 300,
            easing: Easing.inOut(Easing.cubic),
            useNativeDriver: Platform.OS !== "web",
        });

        animation.start();
        return () => animation.stop();
    }, [value, progress]);

    useEffect(() => {
        console.log("Toggle mounted");
        return () => console.log("Toggle unmounted");
    }, []);

    const translateX = progress.interpolate({
        inputRange: [0, 1],
        outputRange: [0, TRACK_W - KNOB - PAD * 2],
    });

    return (
        <Pressable
            onPress={toggle}
            disabled={disabled}
            accessibilityRole="switch"
            accessibilityState={{checked: value, disabled}}
            className={`justify-center rounded-full border ${
                value ? "border-accent bg-accent" : "border-control bg-input"
            } ${disabled ? "opacity-40" : ""}`}
            style={{width: TRACK_W, height: TRACK_H, paddingHorizontal: PAD}}
        >
            {/*<Animated.View*/}
            {/*    className={`rounded-full ${value ? "bg-baseFont" : "bg-baseFont opacity-80"}`}*/}
            {/*    style={{*/}
            {/*        width: KNOB,*/}
            {/*        height: KNOB,*/}
            {/*        transform: [{ translateX }],*/}
            {/*    }}*/}
            {/*/>*/}
            <Animated.View
                style={{
                    width: KNOB,
                    height: KNOB,
                    borderRadius: KNOB / 2,
                    backgroundColor: value ? "#2D2D2D" : "#FFFFFF",
                    opacity: value ? 1 : 0.8,
                    transform: [{ translateX }],
                }}
            />
        </Pressable>
    );
}