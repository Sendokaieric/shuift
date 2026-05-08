import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, Pressable, Modal } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSequence,
  withRepeat,
  withDelay,
  Easing,
} from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { FONTS, COLORS } from "../theme";
import { levelName } from "../types";

const Confetti = ({ delay, left, color, emoji }: { delay: number; left: number; color: string; emoji: string }) => {
  const y = useSharedValue(-50);
  const rotate = useSharedValue(0);
  const opacity = useSharedValue(0);

  useEffect(() => {
    opacity.value = withDelay(delay, withTiming(1, { duration: 200 }));
    y.value = withDelay(delay, withTiming(900, { duration: 3500, easing: Easing.in(Easing.cubic) }));
    rotate.value = withRepeat(withTiming(360, { duration: 1200, easing: Easing.linear }), -1, false);
  }, [delay, y, rotate, opacity]);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: y.value }, { rotate: `${rotate.value}deg` }],
    opacity: opacity.value,
  }));

  return (
    <Animated.Text style={[{ position: "absolute", left, top: 0, fontSize: 24, color }, style]} pointerEvents="none">
      {emoji}
    </Animated.Text>
  );
};

type Props = { newLevel: number | null; onClose: () => void };

export default function LevelUpModal({ newLevel, onClose }: Props) {
  const [canClose, setCanClose] = useState(false);
  const scale = useSharedValue(0);

  useEffect(() => {
    if (newLevel) {
      setCanClose(false);
      scale.value = withSequence(
        withTiming(1.15, { duration: 400, easing: Easing.out(Easing.back(2)) }),
        withTiming(1, { duration: 200 }),
      );
      const t = setTimeout(() => setCanClose(true), 2000);
      return () => clearTimeout(t);
    }
  }, [newLevel, scale]);

  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  if (!newLevel) return null;
  const info = levelName(newLevel);

  const confettiItems = Array.from({ length: 16 }).map((_, i) => ({
    delay: i * 80,
    left: 10 + (i * 31) % 380,
    color: ["#F59E0B", "#00C9B1", "#7C3AED", "#F43F5E", "#1D9E75"][i % 5],
    emoji: ["✨", "💧", "⭐", "🎉", "🌊"][i % 5],
  }));

  return (
    <Modal visible={!!newLevel} transparent animationType="fade">
      <View style={styles.backdrop}>
        {confettiItems.map((c, i) => (
          <Confetti key={i} {...c} />
        ))}
        <Animated.View style={[styles.card, style]}>
          <LinearGradient
            colors={[COLORS.brand.primary, COLORS.brand.cyan]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.inner}
          >
            <Text style={styles.headline}>SUBIU DE NÍVEL!</Text>
            <Text style={styles.bigIcon}>{info.icon}</Text>
            <Text style={styles.levelText}>Nível {newLevel}</Text>
            <Text style={styles.nameText}>{info.name}</Text>
            <Text style={styles.subtitle}>Continue bebendo água para evoluir mais!</Text>
            <Pressable
              testID="levelup-close"
              style={[styles.btn, !canClose && { opacity: 0.5 }]}
              onPress={canClose ? onClose : undefined}
              disabled={!canClose}
            >
              <Text style={styles.btnText}>{canClose ? "Continuar 🚀" : "Aguarde..."}</Text>
            </Pressable>
          </LinearGradient>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.92)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  card: { width: "100%", maxWidth: 360, borderRadius: 28, overflow: "hidden" },
  inner: { padding: 32, alignItems: "center" },
  headline: { color: "#fff", fontFamily: FONTS.black, fontSize: 14, letterSpacing: 3 },
  bigIcon: { fontSize: 100, marginVertical: 16 },
  levelText: { color: "rgba(255,255,255,0.85)", fontFamily: FONTS.bold, fontSize: 18 },
  nameText: { color: "#fff", fontFamily: FONTS.black, fontSize: 36, marginTop: 4 },
  subtitle: {
    color: "rgba(255,255,255,0.85)",
    fontFamily: FONTS.regular,
    fontSize: 14,
    textAlign: "center",
    marginTop: 12,
    paddingHorizontal: 16,
  },
  btn: {
    marginTop: 24,
    backgroundColor: "#fff",
    paddingHorizontal: 40,
    paddingVertical: 14,
    borderRadius: 999,
  },
  btnText: { color: COLORS.brand.primary, fontFamily: FONTS.black, fontSize: 16 },
});
