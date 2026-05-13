import React, { useEffect } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import Svg, { Path } from "react-native-svg";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  Easing,
} from "react-native-reanimated";
import { useTheme } from "../ThemeContext";

const AnimatedPath = Animated.createAnimatedComponent(Path);

/**
 * Subtle animated wave background for the Home screen.
 * Renders 2 layered SVG waves that translate horizontally.
 */
export default function WaveBackground() {
  const { c } = useTheme();
  const { width } = useWindowDimensions();
  const x1 = useSharedValue(0);
  const x2 = useSharedValue(0);

  useEffect(() => {
    x1.value = withRepeat(
      withTiming(-width, { duration: 18000, easing: Easing.linear }),
      -1,
      false
    );
    x2.value = withRepeat(
      withTiming(width, { duration: 24000, easing: Easing.linear }),
      -1,
      false
    );
  }, [width, x1, x2]);

  const style1 = useAnimatedStyle(() => ({
    transform: [{ translateX: x1.value }],
  }));
  const style2 = useAnimatedStyle(() => ({
    transform: [{ translateX: x2.value }],
  }));

  return (
    <View pointerEvents="none" style={styles.wrap} testID="wave-bg">
      <Animated.View style={[styles.layer, style1]}>
        <Svg width={width * 2} height={160} viewBox="0 0 800 160">
          <Path
            d="M0 80 Q 100 20 200 80 T 400 80 T 600 80 T 800 80 V160 H0 Z"
            fill={c.brand.cyan}
            opacity={0.06}
          />
        </Svg>
      </Animated.View>
      <Animated.View style={[styles.layer, style2, { top: 40 }]}>
        <Svg width={width * 2} height={140} viewBox="0 0 800 140">
          <Path
            d="M0 70 Q 100 130 200 70 T 400 70 T 600 70 T 800 70 V140 H0 Z"
            fill={c.brand.primary}
            opacity={0.05}
          />
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    overflow: "hidden",
  },
  layer: {
    position: "absolute",
    top: 0,
    left: 0,
    width: "100%",
  },
});
