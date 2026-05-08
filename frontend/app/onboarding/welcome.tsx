import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import AnimatedLogo from "../../src/components/AnimatedLogo";
import BubblesBackground from "../../src/components/BubblesBackground";
import GradientButton from "../../src/components/GradientButton";
import { useTheme } from "../../src/ThemeContext";
import { FONTS } from "../../src/theme";

export default function Welcome() {
  const { c } = useTheme();
  const router = useRouter();
  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: c.bg }]} testID="onboarding-welcome">
      <BubblesBackground />
      <View style={styles.content}>
        <View style={styles.logoWrap}>
          <AnimatedLogo size={120} />
        </View>
        <Text style={[styles.title, { color: c.text }]}>
          Sua jornada de hidratação{"\n"}começa aqui
        </Text>
        <Text style={[styles.subtitle, { color: c.textMuted }]}>
          Beba água. Suba de nível. Domine seus amigos.
        </Text>
      </View>
      <View style={styles.footer}>
        <GradientButton
          testID="welcome-start-btn"
          title="Começar aventura  →"
          onPress={() => router.push("/onboarding/profile")}
        />
        <View style={styles.dots}>
          <View style={[styles.dot, styles.dotActive, { backgroundColor: c.brand.cyan }]} />
          <View style={[styles.dot, { backgroundColor: c.border }]} />
          <View style={[styles.dot, { backgroundColor: c.border }]} />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 32 },
  logoWrap: { marginBottom: 48 },
  title: {
    fontSize: 32,
    fontFamily: FONTS.black,
    textAlign: "center",
    letterSpacing: -0.5,
    lineHeight: 40,
  },
  subtitle: {
    fontSize: 17,
    fontFamily: FONTS.regular,
    textAlign: "center",
    marginTop: 16,
    lineHeight: 26,
  },
  footer: { paddingHorizontal: 24, paddingBottom: 32 },
  dots: { flexDirection: "row", justifyContent: "center", marginTop: 24, gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  dotActive: { width: 24 },
});
