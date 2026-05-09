import React, { useEffect, useRef } from "react";
import { View, Text, StyleSheet, Pressable, Modal } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withRepeat,
  withSequence,
  withDelay,
  withSpring,
  Easing,
} from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { FONTS } from "../theme";
import type { Achievement } from "../types";
import { RARITY_COLORS } from "../types";
import { ShareCardRef, captureAndShare } from "./ShareCard";

const Particle = ({ delay, x, y }: { delay: number; x: number; y: number }) => {
  const scale = useSharedValue(0);
  const opacity = useSharedValue(0);

  useEffect(() => {
    scale.value = withDelay(delay, withRepeat(withTiming(1.5, { duration: 1200 }), -1, true));
    opacity.value = withDelay(
      delay,
      withRepeat(
        withSequence(withTiming(0.8, { duration: 600 }), withTiming(0, { duration: 600 })),
        -1,
        false,
      ),
    );
  }, [delay, scale, opacity]);

  const style = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  return <Animated.Text style={[{ position: "absolute", left: x, top: y, fontSize: 18 }, style]}>✨</Animated.Text>;
};

type Props = { achievement: Achievement | null; onClose: () => void };

export default function AchievementUnlockModal({ achievement, onClose }: Props) {
  const dropY = useSharedValue(-300);
  const glow = useSharedValue(0);
  const shotRef = useRef<any>(null);

  useEffect(() => {
    if (achievement) {
      dropY.value = withSpring(0, { damping: 12, stiffness: 90 });
      glow.value = withRepeat(
        withSequence(withTiming(1, { duration: 1000 }), withTiming(0.4, { duration: 1000 })),
        -1,
        true,
      );
    } else {
      dropY.value = -300;
    }
  }, [achievement, dropY, glow]);

  const cardStyle = useAnimatedStyle(() => ({ transform: [{ translateY: dropY.value }] }));
  const glowStyle = useAnimatedStyle(() => ({ opacity: glow.value }));

  if (!achievement) return null;
  const rarityColor = RARITY_COLORS[achievement.rarity] || "#F59E0B";

  return (
    <Modal visible={!!achievement} transparent animationType="fade">
      <View style={styles.backdrop}>
        {[...Array(12)].map((_, i) => (
          <Particle key={i} delay={i * 100} x={20 + (i * 30) % 360} y={50 + (i * 80) % 600} />
        ))}
        <Animated.View style={[styles.card, cardStyle]}>
          <Animated.View
            style={[
              styles.glow,
              glowStyle,
              { backgroundColor: rarityColor, shadowColor: rarityColor },
            ]}
          />
          <LinearGradient
            colors={[rarityColor, "#1E293B"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.inner}
          >
            <Text style={styles.unlocked}>CONQUISTA DESBLOQUEADA</Text>
            <View style={styles.iconWrap}>
              <Text style={styles.icon}>{achievement.icon}</Text>
            </View>
            <Text style={styles.title}>{achievement.title}</Text>
            <Text style={styles.desc}>{achievement.description}</Text>
            <View style={[styles.rarityPill, { backgroundColor: rarityColor }]}>
              <Text style={styles.rarityText}>{achievement.rarity.toUpperCase()}</Text>
            </View>
            <Text style={styles.xp}>+{achievement.xp_reward} XP ⭐</Text>
            <View style={{ flexDirection: "row", gap: 10, marginTop: 24 }}>
              <Pressable
                testID="achievement-share"
                style={[styles.btn, { backgroundColor: rarityColor }]}
                onPress={() => captureAndShare(shotRef, "hydroquest_ach.png")}
              >
                <Text style={[styles.btnText, { color: "#fff" }]}>📤 Compartilhar</Text>
              </Pressable>
              <Pressable testID="achievement-close" style={styles.btn} onPress={onClose}>
                <Text style={styles.btnText}>Incrível! 🎉</Text>
              </Pressable>
            </View>
          </LinearGradient>
        </Animated.View>
        <View style={{ position: "absolute", left: -1000, top: -1000 }}>
          <ShareCardRef
            ref={shotRef}
            type="achievement"
            title={achievement.title}
            subtitle={achievement.description}
            bigText={`+${achievement.xp_reward} XP`}
            bigEmoji={achievement.icon}
            colors={[rarityColor, "#1E293B"]}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.85)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  card: {
    width: "100%",
    maxWidth: 360,
    borderRadius: 24,
    overflow: "hidden",
  },
  glow: {
    position: "absolute",
    inset: 0,
    borderRadius: 24,
    opacity: 0.4,
    shadowOpacity: 0.8,
    shadowRadius: 40,
  },
  inner: {
    padding: 32,
    alignItems: "center",
    borderRadius: 24,
  },
  unlocked: {
    color: "rgba(255,255,255,0.85)",
    fontFamily: FONTS.bold,
    fontSize: 11,
    letterSpacing: 2,
  },
  iconWrap: {
    marginTop: 16,
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: "rgba(255,255,255,0.15)",
    alignItems: "center",
    justifyContent: "center",
  },
  icon: { fontSize: 56 },
  title: { color: "#fff", fontFamily: FONTS.black, fontSize: 26, marginTop: 16, textAlign: "center" },
  desc: { color: "rgba(255,255,255,0.85)", fontFamily: FONTS.regular, fontSize: 14, marginTop: 6, textAlign: "center", paddingHorizontal: 12 },
  rarityPill: { marginTop: 16, paddingHorizontal: 16, paddingVertical: 6, borderRadius: 999 },
  rarityText: { color: "#fff", fontFamily: FONTS.black, fontSize: 11, letterSpacing: 1.5 },
  xp: { color: "#F59E0B", fontFamily: FONTS.black, fontSize: 22, marginTop: 16 },
  btn: {
    backgroundColor: "rgba(255,255,255,0.95)",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 999,
  },
  btnText: { color: "#0F172A", fontFamily: FONTS.black, fontSize: 14 },
});
