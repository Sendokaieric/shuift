import React, { useEffect } from "react";
import { View, Text, StyleSheet, Alert, Platform } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withDelay,
  withTiming,
  withSequence,
  withRepeat,
  Easing,
} from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme } from "../../src/ThemeContext";
import { useAuth } from "../../src/AuthContext";
import GradientButton from "../../src/components/GradientButton";
import { FONTS } from "../../src/theme";
import WaterDropAvatar from "../../src/components/WaterDropAvatar";

const Confetti = ({ delay, left, color, emoji }: { delay: number; left: number; color: string; emoji: string }) => {
  const y = useSharedValue(-50);
  const rotate = useSharedValue(0);
  const opacity = useSharedValue(0);

  useEffect(() => {
    opacity.value = withDelay(delay, withTiming(1, { duration: 200 }));
    y.value = withDelay(
      delay,
      withRepeat(withTiming(700, { duration: 3000, easing: Easing.in(Easing.cubic) }), -1, false),
    );
    rotate.value = withRepeat(withTiming(360, { duration: 1500, easing: Easing.linear }), -1, false);
  }, [delay, y, rotate, opacity]);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: y.value }, { rotate: `${rotate.value}deg` }],
    opacity: opacity.value,
  }));

  return (
    <Animated.Text
      style={[
        style,
        { position: "absolute", left, top: 0, fontSize: 22, color },
      ]}
      pointerEvents="none"
    >
      {emoji}
    </Animated.Text>
  );
};

export default function Ready() {
  const { c } = useTheme();
  const { user } = useAuth();
  const router = useRouter();

  const askNotificationPermission = () => {
    if (Platform.OS === "web") {
      router.replace("/(tabs)/home");
      return;
    }
    Alert.alert(
      "Permitir notificações?",
      "Posso te zoar quando você esquecer? 😏",
      [
        { text: "Agora não", style: "cancel", onPress: () => router.replace("/(tabs)/home") },
        { text: "Permitir", onPress: () => router.replace("/(tabs)/home") },
      ],
      { cancelable: false },
    );
  };

  const confettiItems = [
    { delay: 0, left: 30, color: "#F59E0B", emoji: "✨" },
    { delay: 200, left: 80, color: "#00C9B1", emoji: "💧" },
    { delay: 400, left: 130, color: "#7C3AED", emoji: "⭐" },
    { delay: 600, left: 180, color: "#F43F5E", emoji: "🎉" },
    { delay: 800, left: 230, color: "#1D9E75", emoji: "💧" },
    { delay: 100, left: 280, color: "#F59E0B", emoji: "✨" },
    { delay: 500, left: 320, color: "#00C9B1", emoji: "⭐" },
  ];

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: c.bg }]} testID="onboarding-ready">
      <View style={styles.confettiLayer} pointerEvents="none">
        {confettiItems.map((item, i) => (
          <Confetti key={i} {...item} />
        ))}
      </View>

      <View style={styles.content}>
        <View style={styles.avatarWrap}>
          <WaterDropAvatar size={140} percent={100} />
        </View>

        <Text style={[styles.title, { color: c.text }]}>Tudo pronto! 🎉</Text>
        <Text style={[styles.subtitle, { color: c.textMuted }]}>
          Você começou no Nível 1 — Semente. Beba água e evolua!
        </Text>

        <LinearGradient
          colors={[c.brand.primary, c.brand.cyan]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.summary}
        >
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>META DIÁRIA</Text>
            <Text style={styles.summaryValue}>
              {user?.daily_goal_ml ? `${user.daily_goal_ml}ml` : "—"}
            </Text>
          </View>
          <View style={[styles.summaryRow, { marginTop: 12 }]}>
            <Text style={styles.summaryLabel}>NÍVEL ATUAL</Text>
            <Text style={styles.summaryValue}>🌱 Semente</Text>
          </View>
        </LinearGradient>
      </View>

      <View style={styles.footer}>
        <GradientButton
          testID="ready-enter-btn"
          title="Entrar no jogo!  💧"
          onPress={askNotificationPermission}
        />
        <View style={styles.dots}>
          <View style={[styles.dot, { backgroundColor: c.border }]} />
          <View style={[styles.dot, { backgroundColor: c.border }]} />
          <View style={[styles.dot, styles.dotActive, { backgroundColor: c.brand.cyan }]} />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  confettiLayer: { position: "absolute", top: 0, left: 0, right: 0, height: 700, zIndex: 1 },
  content: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 24 },
  avatarWrap: { marginBottom: 32 },
  title: {
    fontSize: 32,
    fontFamily: FONTS.black,
    textAlign: "center",
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 16,
    fontFamily: FONTS.regular,
    textAlign: "center",
    marginTop: 12,
    marginBottom: 32,
    lineHeight: 24,
    paddingHorizontal: 16,
  },
  summary: {
    width: "100%",
    borderRadius: 20,
    padding: 24,
  },
  summaryRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  summaryLabel: {
    color: "rgba(255,255,255,0.85)",
    fontFamily: FONTS.bold,
    fontSize: 12,
    letterSpacing: 1,
  },
  summaryValue: { color: "#fff", fontFamily: FONTS.black, fontSize: 20 },
  footer: { paddingHorizontal: 24, paddingBottom: 32 },
  dots: { flexDirection: "row", justifyContent: "center", marginTop: 24, gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  dotActive: { width: 24 },
});
