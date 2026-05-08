import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../src/ThemeContext";
import { FONTS } from "../../src/theme";

export default function Friends() {
  const { c } = useTheme();
  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: c.bg }]} testID="friends-screen">
      <View style={styles.container}>
        <Ionicons name="people" size={56} color={c.brand.purple} />
        <Text style={[styles.title, { color: c.text }]}>Amigos</Text>
        <Text style={[styles.subtitle, { color: c.textMuted }]}>
          Em breve: ranking, duelos e desafios com seus amigos.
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
