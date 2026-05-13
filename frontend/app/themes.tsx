import React, { useEffect, useState, useCallback } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme, ColorTheme } from "../src/ThemeContext";
import { useAuth } from "../src/AuthContext";
import { api } from "../src/api";
import { FONTS } from "../src/theme";

type ThemeRow = {
  id: ColorTheme;
  label: string;
  primary: string;
  description: string;
  unlock_type: string;
  unlock_value: any;
  unlocked: boolean;
  selected: boolean;
};

export default function ThemesScreen() {
  const { c, setColorTheme } = useTheme();
  const { refresh } = useAuth();
  const router = useRouter();
  const [items, setItems] = useState<ThemeRow[]>([]);

  const load = useCallback(async () => {
    try {
      const r = await api<{ themes: ThemeRow[] }>("/themes");
      setItems(r.themes);
    } catch {}
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const select = async (t: ThemeRow) => {
    if (!t.unlocked) {
      Alert.alert("Bloqueado \ud83d\udd12", t.description);
      return;
    }
    try {
      await api("/users/me/color-theme", { method: "PUT", body: { color_theme: t.id } });
      setColorTheme(t.id);
      await refresh();
      await load();
    } catch (e: any) {
      Alert.alert("Ops", e.message || "Erro");
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: c.bg }]} testID="themes-screen">
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} testID="back" style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color={c.text} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: c.text }]}>Tema de cor</Text>
      </View>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        <Text style={[styles.subtitle, { color: c.textMuted }]}>
          Escolha a cor principal do app. Desbloqueie temas conforme evolui!
        </Text>
        <View style={{ gap: 12 }}>
          {items.map((t) => (
            <TouchableOpacity
              key={t.id}
              testID={`theme-${t.id}`}
              onPress={() => select(t)}
              activeOpacity={0.85}
              style={[
                styles.card,
                {
                  backgroundColor: c.card,
                  borderColor: t.selected ? t.primary : c.border,
                  borderWidth: t.selected ? 2 : 1,
                  opacity: t.unlocked ? 1 : 0.55,
                },
              ]}
            >
              <View style={[styles.swatch, { backgroundColor: t.primary }]} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.label, { color: c.text }]}>{t.label}</Text>
                <Text style={[styles.desc, { color: c.textMuted }]}>{t.description}</Text>
              </View>
              {t.selected ? (
                <Ionicons name="checkmark-circle" size={28} color={t.primary} />
              ) : !t.unlocked ? (
                <Ionicons name="lock-closed" size={20} color={c.textMuted} />
              ) : null}
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 8 },
  backBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 22, fontFamily: FONTS.black },
  container: { padding: 16, paddingBottom: 64 },
  subtitle: { fontSize: 13, fontFamily: FONTS.semibold, marginBottom: 16, lineHeight: 18 },
  card: { flexDirection: "row", alignItems: "center", padding: 14, borderRadius: 14, gap: 12 },
  swatch: { width: 36, height: 36, borderRadius: 18 },
  label: { fontSize: 15, fontFamily: FONTS.black },
  desc: { fontSize: 12, fontFamily: FONTS.semibold, marginTop: 2 },
});
