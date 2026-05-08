import React, { useEffect } from "react";
import { StyleSheet, Text } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSequence,
  Easing,
  runOnJS,
} from "react-native-reanimated";
import { COLORS, FONTS } from "../theme";

type Props = { value: string; onDone?: () => void };

export default function FloatingXP({ value, onDone }: Props) {
  const y = useSharedValue(0);
  const opacity = useSharedValue(0);

  useEffect(() => {
    opacity.value = withSequence(
      withTiming(1, { duration: 200 }),
      withTiming(1, { duration: 800 }),
      withTiming(0, { duration: 400 }, (finished) => {
        if (finished && onDone) runOnJS(onDone)();
      }),
    );
    y.value = withTiming(-120, { duration: 1400, easing: Easing.out(Easing.cubic) });
  }, [opacity, y, onDone]);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: y.value }],
    opacity: opacity.value,
  }));

  return (
    <Animated.View pointerEvents="none" style={[styles.wrap, style]}>
      <Text style={styles.text}>{value}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    top: "45%",
    alignSelf: "center",
    backgroundColor: COLORS.brand.gold,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
    shadowColor: COLORS.brand.gold,
    shadowOpacity: 0.5,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    zIndex: 100,
  },
  text: {
    color: "#FFFFFF",
    fontFamily: FONTS.black,
    fontSize: 22,
    letterSpacing: 0.5,
  },
});
