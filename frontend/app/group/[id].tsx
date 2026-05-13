import React, { useEffect, useState, useCallback } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, Alert, Share } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme } from "../../src/ThemeContext";
import { api } from "../../src/api";
import { FONTS } from "../../src/theme";

type Member = {
  user_id: string;
  name: string;
  username: string;
  avatar_id: string;
  level: number;
  total_ml_contributed: number;
};

type Group = {
  id: string;
  name: string;
  creator_id: string;
  goal_total_ml: number;
  duration_days: number;
  started_at: string;
  ends_at: string;
  status: string;
  current_total_ml: number;
  percent: number;
  invite_code: string;
  days_left: number;
  hours_left: number;
  members: Member[];
  my_contribution_ml: number;
  my_contribution_percent: number;
};

type Event = {
  id: string;
  user_id: string;
  user_name: string;
  type: string;
  amount_ml?: number;
  message: string;
  created_at: string;
};

export default function GroupDetailScreen() {
  const { c } = useTheme();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [g, setG] = useState<Group | null>(null);
  const [events, setEvents] = useState<Event[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const [det, feed] = await Promise.all([
        api<Group>(`/groups/${id}`),
        api<{ events: Event[] }>(`/groups/${id}/feed`),
      ]);
      setG(det);
      setEvents(feed.events);
    } catch (e: any) {
      Alert.alert("Ops", e.message || "Erro ao carregar");
      router.back();
    }
  }, [id, router]);

  useEffect(() => {
    load();
  }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const shareCode = async () => {
    if (!g) return;
    try {
      await Share.share({
        message: `Entra no meu desafio de hidratação no HydroQuest! 💪\nCódigo: ${g.invite_code}\nMeta: ${(g.goal_total_ml / 1000).toFixed(1)}L em ${g.duration_days} dias`,
      });
    } catch {}
  };

  const leave = async () => {
    if (!g) return;
    Alert.alert(
      g.creator_id === g.members.find(() => true)?.user_id ? "Cancelar desafio?" : "Sair do grupo?",
      "Esta ação não pode ser desfeita.",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Confirmar",
          style: "destructive",
          onPress: async () => {
            try {
              await api(`/groups/${g.id}/leave`, { method: "DELETE" });
              router.back();
            } catch (e: any) {
              Alert.alert("Ops", e.message || "Erro");
            }
          },
        },
      ]
    );
  };

  if (!g) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: c.bg }]}>
        <Text style={{ color: c.text, padding: 24 }}>Carregando...</Text>
      </SafeAreaView>
    );
  }

  const won = g.status === "won";
  const lost = g.status === "lost";
  const cancelled = g.status === "cancelled";
  const heroColors: [string, string] = won
    ? ["#1D9E75", "#00C9B1"]
    : lost || cancelled
    ? ["#475569", "#1E293B"]
    : [c.brand.primary, c.brand.cyan];
  const pct = Math.min(100, g.percent);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: c.bg }]} testID="group-detail-screen">
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} testID="back" style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color={c.text} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: c.text }]} numberOfLines={1}>
          {g.name}
        </Text>
        <TouchableOpacity onPress={shareCode} testID="share-group" style={styles.backBtn}>
          <Ionicons name="share-outline" size={22} color={c.text} />
        </TouchableOpacity>
      </View>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.brand.cyan} />}
        showsVerticalScrollIndicator={false}
      >
        <LinearGradient colors={heroColors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
          <Text style={styles.heroStatus}>
            {won ? "🏆 META BATIDA!" : lost ? "⏰ Encerrado" : cancelled ? "❌ Cancelado" : `⏳ Faltam ${g.days_left}d ${g.hours_left % 24}h`}
          </Text>
          <Text style={styles.heroProgress}>
            {(g.current_total_ml / 1000).toFixed(1)}L
            <Text style={styles.heroProgressLight}> de {(g.goal_total_ml / 1000).toFixed(1)}L</Text>
          </Text>
          <Text style={styles.heroPercent}>{pct}%</Text>
          <View style={styles.barBg}>
            <View style={[styles.barFill, { width: `${pct}%` }]} />
          </View>
          <Text style={styles.heroFoot}>Código: {g.invite_code}</Text>
        </LinearGradient>

        <View style={[styles.contributionCard, { backgroundColor: c.card, borderColor: c.border }]}>
          <Text style={[styles.contributionLabel, { color: c.textMuted }]}>SUA CONTRIBUIÇÃO</Text>
          <Text style={[styles.contributionValue, { color: c.text }]}>
            {(g.my_contribution_ml / 1000).toFixed(1)}L · {g.my_contribution_percent}% do grupo
          </Text>
        </View>

        <Text style={[styles.section, { color: c.text }]}>Ranking interno</Text>
        {g.members.map((m, i) => (
          <View key={m.user_id} style={[styles.row, { backgroundColor: c.card, borderColor: c.border }]}>
            <Text style={[styles.medal, { color: c.text }]}>
              {i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : `#${i + 1}`}
            </Text>
            <View style={{ flex: 1 }}>
              <Text style={[styles.rowName, { color: c.text }]}>{m.name}</Text>
              <Text style={[styles.rowSub, { color: c.textMuted }]}>Lv {m.level}</Text>
            </View>
            <Text style={[styles.rowMl, { color: c.brand.primary }]}>{(m.total_ml_contributed / 1000).toFixed(1)}L</Text>
          </View>
        ))}

        {events.length > 0 ? (
          <>
            <Text style={[styles.section, { color: c.text, marginTop: 16 }]}>Atividade recente</Text>
            {events.slice(0, 20).map((e) => (
              <View key={e.id} style={[styles.event, { backgroundColor: c.card, borderColor: c.border }]}>
                <Text style={[styles.eventText, { color: c.text }]}>☑️ {e.message}</Text>
              </View>
            ))}
          </>
        ) : null}

        <TouchableOpacity onPress={leave} testID="leave-group" style={[styles.leaveBtn, { backgroundColor: c.brand.coral }]}>
          <Text style={styles.leaveText}>Sair do desafio</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 8 },
  backBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  title: { flex: 1, fontSize: 18, fontFamily: FONTS.black, textAlign: "center" },
  container: { padding: 16, paddingBottom: 64 },
  hero: { borderRadius: 18, padding: 20, marginBottom: 16 },
  heroStatus: { color: "#fff", fontFamily: FONTS.bold, fontSize: 13, letterSpacing: 0.6 },
  heroProgress: { color: "#fff", fontFamily: FONTS.black, fontSize: 36, marginTop: 8 },
  heroProgressLight: { fontSize: 18, opacity: 0.85 },
  heroPercent: { color: "#fff", fontFamily: FONTS.black, fontSize: 18, marginTop: 4 },
  barBg: { backgroundColor: "rgba(255,255,255,0.25)", height: 10, borderRadius: 5, marginTop: 12, overflow: "hidden" },
  barFill: { backgroundColor: "#fff", height: "100%" },
  heroFoot: { color: "rgba(255,255,255,0.9)", fontFamily: FONTS.bold, fontSize: 12, marginTop: 12 },
  contributionCard: { padding: 14, borderRadius: 14, borderWidth: 1, marginBottom: 16 },
  contributionLabel: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 1 },
  contributionValue: { fontFamily: FONTS.black, fontSize: 18, marginTop: 4 },
  section: { fontFamily: FONTS.black, fontSize: 16, marginBottom: 8 },
  row: { flexDirection: "row", alignItems: "center", padding: 12, borderRadius: 12, borderWidth: 1, marginBottom: 6, gap: 10 },
  medal: { width: 32, fontSize: 18, fontFamily: FONTS.black, textAlign: "center" },
  rowName: { fontSize: 14, fontFamily: FONTS.bold },
  rowSub: { fontSize: 11, fontFamily: FONTS.semibold, marginTop: 2 },
  rowMl: { fontSize: 14, fontFamily: FONTS.black },
  event: { padding: 10, borderRadius: 12, borderWidth: 1, marginBottom: 6 },
  eventText: { fontFamily: FONTS.semibold, fontSize: 13 },
  leaveBtn: { padding: 14, borderRadius: 14, alignItems: "center", marginTop: 24 },
  leaveText: { color: "#fff", fontFamily: FONTS.black, fontSize: 14 },
});
