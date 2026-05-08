import React, { useEffect } from "react";
import { View, Text, StyleSheet } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withSequence,
  Easing,
} from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { COLORS } from "../theme";

type Props = {
  size?: number;
  percent: number; // 0..100+
};

export default function WaterDropAvatar({ size = 140, percent }: Props) {
  const scale = useSharedValue(1);
  const opacity = useSharedValue(1);

  // hydration state
  let face = "🙂";
  let gradientColors: [string, string] = [COLORS.brand.blue, COLORS.brand.cyan];
  let glow = 0;

  if (percent < 31) {
    face = "🥺";
    gradientColors = ["#475569", "#64748B"];
    opacity.value = 0.7;
  } else if (percent < 70) {
    face = "🙂";
    gradientColors = [COLORS.brand.blue, COLORS.brand.cyan];
    opacity.value = 1;
  } else if (percent < 100) {
    face = "😊";
    gradientColors = [COLORS.brand.primary, COLORS.brand.cyan];
    glow = 0.6;
    opacity.value = 1;
  } else {
    face = "🤩";
    gradientColors = [COLORS.brand.gold, COLORS.brand.cyan];
    glow = 1;
    opacity.value = 1;
  }

  useEffect(() => {
    if (percent >= 100) {
      scale.value = withRepeat(
        withSequence(
          withTiming(1.08, { duration: 600, easing: Easing.inOut(Easing.ease) }),
          withTiming(1, { duration: 600, easing: Easing.inOut(Easing.ease) }),
        ),
        -1,
        true,
      );
    } else if (percent >= 70) {
      scale.value = withRepeat(
        withSequence(
          withTiming(1.04, { duration: 1200, easing: Easing.inOut(Easing.ease) }),
          withTiming(1, { duration: 1200, easing: Easing.inOut(Easing.ease) }),
        ),
        -1,
        true,
      );
    } else if (percent < 31) {
      scale.value = withRepeat(
        withSequence(
          withTiming(0.96, { duration: 1800, easing: Easing.inOut(Easing.ease) }),
          withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.ease) }),
        ),
        -1,
        true,
      );
    } else {
      scale.value = withRepeat(
        withSequence(
          withTiming(1.02, { duration: 1500, easing: Easing.inOut(Easing.ease) }),
          withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.ease) }),
        ),
        -1,
        true,
      );
    }
  }, [percent, scale]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={[
        animatedStyle,
        {
          width: size,
          height: size * 1.15,
          alignItems: "center",
          justifyContent: "center",
          shadowColor: COLORS.brand.cyan,
          shadowOpacity: glow,
          shadowRadius: 20,
          shadowOffset: { width: 0, height: 0 },
        },
      ]}
    >
      <View style={[styles.dropWrapper, { width: size, height: size * 1.15 }]}>
        <LinearGradient
          colors={gradientColors}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.drop, { width: size, height: size * 1.15 }]}
        />
        <View style={styles.faceWrap}>
          <Text style={[styles.face, { fontSize: size * 0.4 }]}>{face}</Text>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  dropWrapper: {
    alignItems: "center",
    justifyContent: "center",
  },
  drop: {
    borderTopLeftRadius: 999,
    borderTopRightRadius: 999,
    borderBottomLeftRadius: 999,
    borderBottomRightRadius: 999,
    borderTopRightRadius: 20,
    transform: [{ rotate: "-45deg" }],
    position: "absolute",
  },
  faceWrap: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
  face: {
    textAlign: "center",
  },
});
