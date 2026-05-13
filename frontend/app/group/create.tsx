import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Alert, KeyboardAvoidingView, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../src/ThemeContext";
import { api } from "../../src/api";
import { FONTS } from "../../src/theme";

type Friend = { id: string; name: string; username: string; level: number; daily_goal_ml: number };

function avatarColor(seed: string) {
  const colors = ["#1D9E75", "#00C9B1", "#1A56DB", "#7C3AED", "#F59E0B", "#F43F5E"];
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
  return colors[Math.abs(h) % colors.length];
}

export default function CreateGroupScreen() {
  const { c } = useTheme();
  const router = useRouter();
  const [name, setName] = useState("");
  const [duration, setDuration] = useState<7 | 14 | 30>(7);
  const [friends, setFriends] = useState<Friend[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api<{ friends: Friend[] }>("/friends").then((r) => setFriends(r.friends)).catch(() => {});
  }, []);

  const toggle = (id: string) => {
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  };

  // Estimated goal: (creator + selected) * 2000 (default) * duration
  const estimatedGoal = (selected.length + 1) * 2000 * duration;

  const submit = async () => {
    if (!name.trim()) {
      Alert.alert("Ops", "Dê um nome ao seu desafio");
      return;
    }
    setSubmitting(true);
    try {
      const res = await api<{ id: string; invite_code: string }>("/groups/create", {
        method: "POST",
        body: { name: name.trim(), duration_days: duration, member_ids: selected },
      });
      Alert.alert("\ud83c\udf89 Grupo criado!", `Código de convite: ${res.invite_code}`);
      router.replace(`/group/${res.id}` as any);
    } catch (e: any) {
      Alert.alert("Ops", e.message || "Erro");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: c.bg }]} testID="create-group-screen">
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} testID="back" style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color={c.text} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: c.text }]}>Novo desafio</Text>
      </View>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <Text style={[styles.label, { color: c.textMuted }]}>NOME DO DESAFIO</Text>
          <TextInput
            testID="group-name"
            value={name}
            onChangeText={setName}
            placeholder="Ex: Equipe do Trabalho"
            placeholderTextColor={c.textMuted}
            maxLength={40}
            style={[styles.input, { backgroundColor: c.card, color: c.text, borderColor: c.border }]}
          />

          <Text style={[styles.label, { color: c.textMuted, marginTop: 16 }]}>DURAÇÃO</Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            {[7, 14, 30].map((d) => (
              <TouchableOpacity
                key={d}
                testID={`dur-${d}`}
                onPress={() => setDuration(d as any)}
                style={[
                  styles.chip,
                  { borderColor: c.border, backgroundColor: c.card },
                  duration === d && { backgroundColor: c.brand.primary, borderColor: c.brand.primary },
                ]}
              >
                <Text style={{ color: duration === d ? "#fff" : c.text, fontFamily: FONTS.bold }}>{d} dias</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={[styles.label, { color: c.textMuted, marginTop: 16 }]}>CONVIDAR AMIGOS ({selected.length})</Text>
          {friends.length === 0 ? (
            <View style={[styles.empty, { backgroundColor: c.card, borderColor: c.border }]}>
              <Text style={[styles.emptyText, { color: c.textMuted }]}>Você ainda não tem amigos. Você pode criar o desafio sozinho ou convidar depois pelo código.</Text>
            </View>
          ) : (
            friends.map((f) => {
              const sel = selected.includes(f.id);
              return (
                <TouchableOpacity
                  key={f.id}
                  testID={`friend-${f.id}`}
                  onPress={() => toggle(f.id)}
                  style={[
                    styles.row,
                    { backgroundColor: c.card, borderColor: sel ? c.brand.primary : c.border, borderWidth: sel ? 2 : 1 },
                  ]}
                >
                  <View style={[styles.avatar, { backgroundColor: avatarColor(f.id) }]}>
                    <Text style={styles.avatarText}>{f.name.charAt(0).toUpperCase()}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.rowName, { color: c.text }]}>{f.name}</Text>
                    <Text style={[styles.rowSub, { color: c.textMuted }]}>@{f.username} · Lv {f.level}</Text>
                  </View>
                  <Ionicons name={sel ? "checkmark-circle" : "ellipse-outline"} size={26} color={sel ? c.brand.primary : c.textMuted} />
                </TouchableOpacity>
              );
            })
          )}

          <View style={[styles.estimateBox, { backgroundColor: c.card, borderColor: c.brand.cyan }]}>
            <Text style={[styles.estimateLabel, { color: c.brand.cyan }]}>META COLETIVA ESTIMADA</Text>
            <Text style={[styles.estimateValue, { color: c.text }]}>
              {(estimatedGoal / 1000).toFixed(1)}L em {duration} dias
            </Text>
            <Text style={[styles.estimateSub, { color: c.textMuted }]}>
              {selected.length + 1} pessoa{selected.length === 0 ? "" : "s"} · ~2L/dia cada
            </Text>
          </View>
        </ScrollView>
        <View style={[styles.footer, { borderColor: c.border, backgroundColor: c.bg }]}>
          <TouchableOpacity
            testID="submit-group"
            disabled={submitting}
            onPress={submit}
            style={[styles.cta, { backgroundColor: c.brand.primary, opacity: submitting ? 0.6 : 1 }]}
          >
            <Text style={styles.ctaText}>Criar desafio 🚀</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 8 },
  backBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 22, fontFamily: FONTS.black },
  container: { padding: 16, paddingBottom: 32 },
  label: { fontSize: 11, fontFamily: FONTS.bold, letterSpacing: 1.2, marginBottom: 8 },
  input: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14, fontSize: 16, fontFamily: FONTS.regular },
  chip: { flex: 1, padding: 12, borderRadius: 12, borderWidth: 1, alignItems: "center" },
  row: { flexDirection: "row", alignItems: "center", padding: 12, borderRadius: 14, marginBottom: 8, gap: 10 },
  avatar: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  avatarText: { color: "#fff", fontFamily: FONTS.black, fontSize: 16 },
  rowName: { fontSize: 14, fontFamily: FONTS.bold },
  rowSub: { fontSize: 11, fontFamily: FONTS.semibold, marginTop: 2 },
  empty: { padding: 16, borderRadius: 14, borderWidth: 1 },
  emptyText: { fontSize: 13, fontFamily: FONTS.semibold, textAlign: "center", lineHeight: 18 },
  estimateBox: { padding: 16, borderRadius: 14, borderWidth: 2, marginTop: 16 },
  estimateLabel: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 1 },
  estimateValue: { fontFamily: FONTS.black, fontSize: 22, marginTop: 4 },
  estimateSub: { fontFamily: FONTS.semibold, fontSize: 12, marginTop: 4 },
  footer: { padding: 16, borderTopWidth: 1 },
  cta: { padding: 16, borderRadius: 14, alignItems: "center" },
  ctaText: { color: "#fff", fontFamily: FONTS.black, fontSize: 16 },
});
