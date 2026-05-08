import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../src/ThemeContext";
import { FONTS } from "../../src/theme";

export default function Missions() {
  const { c } = useTheme();
  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: c.bg }]} testID="missions-screen">
      <View style={styles.container}>
        <Ionicons name="flag" size={56} color={c.brand.gold} />
        <Text style={[styles.title, { color: c.text }]}>Missões</Text>
        <Text style={[styles.subtitle, { color: c.textMuted }]}>
          Em breve: missões diárias e semanais para você ganhar XP extra.
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  title: { fontSize: 28, fontFamily: FONTS.black, marginTop: 16 },
  subtitle: { fontSize: 15, fontFamily: FONTS.regular, textAlign: "center", marginTop: 8, lineHeight: 22 },
});
