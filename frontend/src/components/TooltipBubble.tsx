import React, { useEffect } from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Animated, { useSharedValue, useAnimatedStyle, withTiming, withDelay, withRepeat } from "react-native-reanimated";
import { useFirstTime } from "../firstTime";
import { useTheme } from "../ThemeContext";
import { FONTS } from "../theme";

type Props = {
  storageKey: string;
  title: string;
  message: string;
  position?: "top" | "bottom";
  arrowOffset?: number;
  delayMs?: number;
};

/**
 * Light-weight in-app coachmark.
 * Renders inline (no portal) so it works on web preview too.
 * Auto-dismisses on tap. Each storageKey appears only once per user.
 */
export default function TooltipBubble({
  storageKey,
  title,
  message,
  position = "bottom",
  arrowOffset = 24,
  delayMs = 600,
}: Props) {
  const { c } = useTheme();
  const [show, dismiss] = useFirstTime(storageKey);
  const opacity = useSharedValue(0);
  const scale = useSharedValue(0.95);
  const pulse = useSharedValue(1);

  useEffect(() => {
    if (show) {
      opacity.value = withDelay(delayMs, withTiming(1, { duration: 250 }));
      scale.value = withDelay(delayMs, withTiming(1, { duration: 250 }));
      pulse.value = withRepeat(withTiming(1.05, { duration: 700 }), -1, true);
    }
  }, [show, delayMs, opacity, scale, pulse]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value * pulse.value }],
  }));

  if (!show) return null;

  return (
    <Animated.View style={[styles.wrap, position === "top" ? styles.top : styles.bottom, animStyle]} pointerEvents="box-none">
      {position === "bottom" ? <View style={[styles.arrowDown, { borderBottomColor: c.brand.cyan, left: arrowOffset }]} /> : null}
      <TouchableOpacity
        testID={`tooltip-${storageKey}`}
        onPress={dismiss}
        activeOpacity={0.9}
        style={[styles.bubble, { backgroundColor: c.brand.cyan }]}
      >
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.msg}>{message}</Text>
        </View>
        <Ionicons name="close" size={16} color="#fff" />
      </TouchableOpacity>
      {position === "top" ? <View style={[styles.arrowUp, { borderTopColor: c.brand.cyan, left: arrowOffset }]} /> : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: "absolute", left: 16, right: 16, zIndex: 50 },
  top: { bottom: "100%", marginBottom: 4 },
  bottom: { top: "100%", marginTop: 4 },
  bubble: { flexDirection: "row", alignItems: "center", padding: 12, borderRadius: 12, gap: 10 },
  title: { color: "#fff", fontFamily: FONTS.black, fontSize: 13 },
  msg: { color: "#fff", fontFamily: FONTS.semibold, fontSize: 12, marginTop: 2, opacity: 0.95 },
  arrowDown: { position: "absolute", top: -8, width: 0, height: 0, borderLeftWidth: 8, borderRightWidth: 8, borderBottomWidth: 8, borderLeftColor: "transparent", borderRightColor: "transparent" },
  arrowUp: { position: "absolute", bottom: -8, width: 0, height: 0, borderLeftWidth: 8, borderRightWidth: 8, borderTopWidth: 8, borderLeftColor: "transparent", borderRightColor: "transparent" },
});
