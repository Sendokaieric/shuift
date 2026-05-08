import React, { useEffect } from "react";
import { View, StyleSheet } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withDelay,
  Easing,
} from "react-native-reanimated";
import { COLORS } from "../theme";

const Bubble = ({ size, left, delay, duration }: { size: number; left: number; delay: number; duration: number }) => {
  const y = useSharedValue(0);
  const opacity = useSharedValue(0);

  useEffect(() => {
    y.value = withDelay(
      delay,
      withRepeat(withTiming(-700, { duration, easing: Easing.linear }), -1, false),
    );
    opacity.value = withDelay(
      delay,
      withRepeat(
        withTiming(1, { duration: duration * 0.3, easing: Easing.out(Easing.cubic) }),
        -1,
        false,
      ),
    );
  }, [delay, duration, y, opacity]);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: y.value }],
    opacity: 0.4,
  }));

  return (
    <Animated.View
      style={[
        styles.bubble,
        style,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          left,
        },
      ]}
    />
  );
};

export default function BubblesBackground() {
  const bubbles = [
    { size: 12, left: 30, delay: 0, duration: 6000 },
    { size: 20, left: 100, delay: 1000, duration: 7500 },
    { size: 8, left: 180, delay: 2000, duration: 5500 },
    { size: 16, left: 240, delay: 500, duration: 8000 },
    { size: 24, left: 310, delay: 1500, duration: 6800 },
    { size: 10, left: 60, delay: 3000, duration: 7200 },
    { size: 18, left: 200, delay: 2500, duration: 6500 },
  ];
  return (
    <View pointerEvents="none" style={styles.container}>
      {bubbles.map((b, i) => (
        <Bubble key={i} {...b} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    overflow: "hidden",
  },
  bubble: {
    position: "absolute",
    bottom: -40,
    backgroundColor: COLORS.brand.cyan,
    opacity: 0.25,
  },
});
