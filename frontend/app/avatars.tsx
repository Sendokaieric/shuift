import React, { useEffect, useState, useCallback } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../src/ThemeContext";
import { useAuth } from "../src/AuthContext";
import { api } from "../src/api";
import { FONTS } from "../src/theme";

type AvatarRow = {
  id: string;
  label: string;
  icon: string;
  description: string;
  unlock_type: string;
  unlock_value: any;
  unlocked: boolean;
  selected: boolean;
};

export default function AvatarsScreen() {
  const { c } = useTheme();
  const { refresh } = useAuth();
  const router = useRouter();
  const [items, setItems] = useState<AvatarRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const r = await api<{ avatars: AvatarRow[] }>("/avatars");
      setItems(r.avatars);
    } catch {}
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const select = async (a: AvatarRow) => {
    if (!a.unlocked) {
      Alert.alert("Bloqueado \ud83d\udd12", a.description);
      return;
    }
    try {
      await api("/users/me/avatar", { method: "PUT", body: { avatar_id: a.id } });
      await refresh();
      await load();
    } catch (e: any) {
      Alert.alert("Ops", e.message || "Erro");
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: c.bg }]} testID="avatars-screen">
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} testID="back" style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color={c.text} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: c.text }]}>Avatar</Text>
      </View>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        <Text style={[styles.subtitle, { color: c.textMuted }]}>
          Personalize seu personagem. Desbloqueie novos avatares conforme evolui!
        </Text>
        <View style={styles.grid}>
          {items.map((a) => (
            <TouchableOpacity
              key={a.id}
              testID={`avatar-${a.id}`}
              onPress={() => select(a)}
              activeOpacity={0.85}
              style={[
                styles.card,
                {
                  backgroundColor: c.card,
                  borderColor: a.selected ? c.brand.primary : c.border,
                  borderWidth: a.selected ? 2 : 1,
                  opacity: a.unlocked ? 1 : 0.55,
                },
              ]}
            >
              <Text style={styles.icon}>{a.icon}</Text>
              <Text style={[styles.label, { color: c.text }]}>{a.label}</Text>
              {a.unlocked ? (
                a.selected ? (
                  <View style={[styles.badge, { backgroundColor: c.brand.primary }]}>
                    <Text style={styles.badgeText}>SELECIONADO</Text>
                  </View>
                ) : (
                  <Text style={[styles.desc, { color: c.textMuted }]}>{a.description}</Text>
                )
              ) : (
                <View style={styles.lockRow}>
                  <Ionicons name="lock-closed" size={12} color={c.textMuted} />
                  <Text style={[styles.desc, { color: c.textMuted }]}>{a.description}</Text>
                </View>
              )}
            </TouchableOpacity>
          ))}
        </View>
        {loading ? <Text style={{ color: c.textMuted, textAlign: "center", marginTop: 24 }}>Carregando...</Text> : null}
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
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  card: {
    width: "47%",
    padding: 16,
    borderRadius: 16,
    alignItems: "center",
    minHeight: 140,
  },
  icon: { fontSize: 48 },
  label: { fontSize: 14, fontFamily: FONTS.black, marginTop: 8, textAlign: "center" },
  desc: { fontSize: 11, fontFamily: FONTS.semibold, marginTop: 6, textAlign: "center" },
  badge: { marginTop: 8, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  badgeText: { color: "#fff", fontFamily: FONTS.black, fontSize: 9, letterSpacing: 1 },
  lockRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 6 },
});
