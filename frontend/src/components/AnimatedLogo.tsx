import React, { useEffect } from "react";
import { View, StyleSheet } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withSequence,
  Easing,
} from "react-native-reanimated";
import { COLORS } from "../theme";

export default function AnimatedLogo({ size = 110 }: { size?: number }) {
  const scale = useSharedValue(1);
  const wave = useSharedValue(0);

  useEffect(() => {
    scale.value = withRepeat(
      withSequence(
        withTiming(1.06, { duration: 1400, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      true,
    );
    wave.value = withRepeat(withTiming(1, { duration: 2400, easing: Easing.linear }), -1, false);
  }, [scale, wave]);

  const dropStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const waveStyle = useAnimatedStyle(() => ({
    opacity: 0.6 - wave.value * 0.6,
    transform: [{ scale: 1 + wave.value * 0.8 }],
  }));
  const wave2Style = useAnimatedStyle(() => ({
    opacity: 0.4 - Math.max(0, wave.value - 0.3) * 0.5,
    transform: [{ scale: 1 + Math.max(0, wave.value - 0.3) * 0.6 }],
  }));

  return (
    <View style={[styles.container, { width: size * 2, height: size * 2 }]}>
      <Animated.View
        style={[
          styles.ring,
          waveStyle,
          {
            width: size * 1.4,
            height: size * 1.4,
            borderRadius: size * 0.7,
            borderColor: COLORS.brand.cyan,
          },
        ]}
      />
      <Animated.View
        style={[
          styles.ring,
          wave2Style,
          {
            width: size * 1.7,
            height: size * 1.7,
            borderRadius: size * 0.85,
            borderColor: COLORS.brand.primary,
          },
        ]}
      />
      <Animated.View style={[dropStyle, { width: size, height: size * 1.2 }]}>
        <LinearGradient
          colors={[COLORS.brand.blue, COLORS.brand.cyan]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.drop, { width: size, height: size * 1.2 }]}
        />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
  },
  ring: {
    position: "absolute",
    borderWidth: 2,
  },
  drop: {
    borderTopLeftRadius: 999,
    borderTopRightRadius: 20,
    borderBottomLeftRadius: 999,
    borderBottomRightRadius: 999,
    transform: [{ rotate: "-45deg" }],
  },
});
