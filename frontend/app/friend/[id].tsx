import React, { useEffect, useState, useCallback } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme } from "../../src/ThemeContext";
import { api } from "../../src/api";
import { FONTS } from "../../src/theme";
import { RARITY_COLORS } from "../../src/types";

function avatarColor(seed: string) {
  const colors = ["#1D9E75", "#00C9B1", "#1A56DB", "#7C3AED", "#F59E0B", "#F43F5E"];
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
  return colors[Math.abs(h) % colors.length];
}

export default function FriendProfile() {
  const { c } = useTheme();
  const params = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [data, setData] = useState<any>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try { const d = await api(`/users/${params.id}/profile`); setData(d); } catch {}
  }, [params.id]);

  useEffect(() => { load(); }, [load]);

  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const handlePoke = async () => {
    try { await api(`/pokes/${params.id}`, { method: "POST", body: { type: "poke" } }); Alert.alert("👉", "Cutucada enviada!"); }
    catch (e: any) { Alert.alert("Ops", e.message || "Erro"); }
  };

  const handleDuel = async () => {
    try {
      await api("/duels", { method: "POST", body: { opponent_id: params.id, duration_hours: 24 } });
      Alert.alert("⚔️", "Desafio enviado!");
    } catch (e: any) { Alert.alert("Ops", e.message || "Erro"); }
  };

  const handleRemove = async () => {
    Alert.alert("Remover amigo?", "Esta ação não pode ser desfeita.", [
      { text: "Cancelar", style: "cancel" },
      { text: "Remover", style: "destructive", onPress: async () => {
        try { await api(`/friends/${params.id}`, { method: "DELETE" }); router.back(); } catch {}
      }},
    ]);
  };

  if (!data) return (
    <SafeAreaView style={[styles.safe, { backgroundColor: c.bg }]}>
      <View style={styles.center}><Text style={{ color: c.textMuted }}>Carregando...</Text></View>
    </SafeAreaView>
  );

  const u = data.user;
  const maxDay = Math.max(2000, ...data.history_7d.map((h: any) => h.total_ml));

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: c.bg }]} testID="friend-profile-screen">
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.brand.cyan} />}
      >
        <TouchableOpacity testID="back-btn" onPress={() => router.back()} style={styles.back}>
          <Ionicons name="chevron-back" size={28} color={c.text} />
        </TouchableOpacity>

        <LinearGradient colors={[avatarColor(u.id), c.brand.cyan]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
          <View style={[styles.bigAvatar, { backgroundColor: "rgba(255,255,255,0.2)" }]}>
            <Text style={styles.bigAvatarText}>{u.name.charAt(0).toUpperCase()}</Text>
          </View>
          <Text style={styles.name} testID="friend-name">{u.name}</Text>
          <Text style={styles.uname}>@{u.username}</Text>
          <View style={styles.levelChip}><Text style={styles.levelText}>Nível {u.level}</Text></View>
        </LinearGradient>

        {/* Stats */}
        <View style={styles.stats}>
          <View style={[styles.statCard, { backgroundColor: c.card, borderColor: c.border }]}>
            <Text style={styles.statEmoji}>🔥</Text>
            <Text style={[styles.statValue, { color: c.text }]}>{u.current_streak}</Text>
            <Text style={[styles.statLabel, { color: c.textMuted }]}>streak</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: c.card, borderColor: c.border }]}>
            <Text style={styles.statEmoji}>🏆</Text>
            <Text style={[styles.statValue, { color: c.text }]}>{u.longest_streak}</Text>
            <Text style={[styles.statLabel, { color: c.textMuted }]}>maior</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: c.card, borderColor: c.border }]}>
            <Text style={styles.statEmoji}>💧</Text>
            <Text style={[styles.statValue, { color: c.text }]}>{(data.total_ml / 1000).toFixed(0)}L</Text>
            <Text style={[styles.statLabel, { color: c.textMuted }]}>total</Text>
          </View>
        </View>

        {/* 7d Chart */}
        <Text style={[styles.h2, { color: c.text }]}>Últimos 7 dias</Text>
        <View style={[styles.chart, { backgroundColor: c.card, borderColor: c.border }]}>
          {data.history_7d.length === 0 ? (
            <Text style={{ color: c.textMuted, fontFamily: FONTS.regular, padding: 8 }}>Sem dados</Text>
          ) : data.history_7d.map((h: any) => (
            <View key={h.date} style={styles.chartRow}>
              <Text style={[styles.chartDate, { color: c.textMuted }]}>{h.date.slice(5)}</Text>
              <View style={[styles.chartBg, { backgroundColor: c.border }]}>
                <View style={[styles.chartFill, { width: `${(h.total_ml / maxDay) * 100}%`, backgroundColor: c.brand.cyan }]} />
              </View>
              <Text style={[styles.chartMl, { color: c.text }]}>{h.total_ml}ml</Text>
            </View>
          ))}
        </View>

        {/* Recent achievements */}
        {data.recent_achievements.length > 0 ? (
          <>
            <Text style={[styles.h2, { color: c.text }]}>Conquistas recentes</Text>
            <View style={styles.badges}>
              {data.recent_achievements.map((a: any) => (
                <View key={a.id} style={[styles.badge, { backgroundColor: c.card, borderColor: RARITY_COLORS[a.rarity] || c.border }]}>
                  <Text style={{ fontSize: 24 }}>{a.icon}</Text>
                  <Text style={[styles.badgeName, { color: c.text }]} numberOfLines={1}>{a.title}</Text>
                </View>
              ))}
            </View>
          </>
        ) : null}

        {/* Duel record */}
        <View style={[styles.duelCard, { backgroundColor: c.card, borderColor: c.border }]}>
          <Text style={[styles.h2, { color: c.text, marginTop: 0 }]}>Histórico de duelos</Text>
          <Text style={{ color: c.textMuted, fontFamily: FONTS.semibold }}>
            <Text style={{ color: c.brand.primary, fontFamily: FONTS.black }}>{data.duel_record.my_wins}</Text>
            {" vitórias × "}
            <Text style={{ color: c.brand.coral, fontFamily: FONTS.black }}>{data.duel_record.their_wins}</Text>
            {" derrotas"}
          </Text>
        </View>

        {/* Actions */}
        <TouchableOpacity testID="action-duel" onPress={handleDuel} style={[styles.action, { backgroundColor: c.brand.coral }]}>
          <Text style={styles.actionText}>Desafiar ⚔️</Text>
        </TouchableOpacity>
        <TouchableOpacity testID="action-poke" onPress={handlePoke} style={[styles.action, { backgroundColor: c.brand.purple }]}>
          <Text style={styles.actionText}>Cutucar 👉</Text>
        </TouchableOpacity>
        <TouchableOpacity testID="action-remove" onPress={handleRemove} style={[styles.action, { backgroundColor: "transparent", borderWidth: 1, borderColor: c.border }]}>
          <Text style={[styles.actionText, { color: c.textMuted }]}>Remover amigo</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { padding: 24, paddingBottom: 64 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  back: { padding: 8, marginLeft: -8, marginBottom: 8 },
  hero: { borderRadius: 24, padding: 24, alignItems: "center", marginBottom: 16 },
  bigAvatar: { width: 80, height: 80, borderRadius: 40, alignItems: "center", justifyContent: "center" },
  bigAvatarText: { color: "#fff", fontFamily: FONTS.black, fontSize: 32 },
  name: { color: "#fff", fontFamily: FONTS.black, fontSize: 22, marginTop: 12 },
  uname: { color: "rgba(255,255,255,0.85)", fontFamily: FONTS.semibold, marginTop: 2 },
  levelChip: { backgroundColor: "rgba(255,255,255,0.2)", paddingHorizontal: 14, paddingVertical: 6, borderRadius: 999, marginTop: 12 },
  levelText: { color: "#fff", fontFamily: FONTS.bold, fontSize: 13 },
  stats: { flexDirection: "row", gap: 10, marginBottom: 16 },
  statCard: { flex: 1, borderWidth: 1, borderRadius: 14, padding: 14, alignItems: "center" },
  statEmoji: { fontSize: 22 },
  statValue: { fontSize: 22, fontFamily: FONTS.black, marginTop: 2 },
  statLabel: { fontSize: 11, fontFamily: FONTS.semibold, marginTop: 2 },
  h2: { fontSize: 16, fontFamily: FONTS.bold, marginTop: 8, marginBottom: 8 },
  chart: { borderWidth: 1, borderRadius: 14, padding: 12, marginBottom: 8 },
  chartRow: { flexDirection: "row", alignItems: "center", paddingVertical: 6, gap: 10 },
  chartDate: { width: 50, fontFamily: FONTS.semibold, fontSize: 12 },
  chartBg: { flex: 1, height: 8, borderRadius: 4, overflow: "hidden" },
  chartFill: { height: "100%", borderRadius: 4 },
  chartMl: { width: 70, textAlign: "right", fontFamily: FONTS.bold, fontSize: 12 },
  badges: { flexDirection: "row", gap: 8, marginBottom: 8 },
  badge: { flex: 1, padding: 12, borderRadius: 12, borderWidth: 2, alignItems: "center" },
  badgeName: { fontSize: 11, fontFamily: FONTS.bold, marginTop: 4, textAlign: "center" },
  duelCard: { padding: 14, borderRadius: 14, borderWidth: 1, marginVertical: 12 },
  action: { padding: 14, borderRadius: 14, alignItems: "center", marginTop: 8 },
  actionText: { color: "#fff", fontFamily: FONTS.black, fontSize: 15 },
});
