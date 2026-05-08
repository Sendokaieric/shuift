import React, { useState, useCallback, useEffect } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { useTheme } from "../../src/ThemeContext";
import { api } from "../../src/api";
import { FONTS } from "../../src/theme";
import type { Mission, Achievement } from "../../src/types";
import { RARITY_COLORS } from "../../src/types";

type Tab = "daily" | "weekly" | "special";

function MissionCard({
  m,
  isClosest,
  c,
}: {
  m: Mission;
  isClosest: boolean;
  c: any;
}) {
  const pct = Math.min(1, m.progress);
  return (
    <View
      testID={`mission-${m.mission_id}`}
      style={[
        styles.card,
        { backgroundColor: c.card, borderColor: c.border },
        m.completed && { opacity: 0.65 },
        isClosest && !m.completed && { borderColor: c.brand.cyan, borderWidth: 2 },
      ]}
    >
      <View style={styles.cardHead}>
        <Text style={styles.cardEmoji}>{m.completed ? "✅" : m.icon}</Text>
        <View style={{ flex: 1 }}>
          <Text
            style={[
              styles.cardTitle,
              { color: c.text },
              m.completed && { textDecorationLine: "line-through" },
            ]}
          >
            {m.title}
          </Text>
          <Text style={[styles.cardDesc, { color: c.textMuted }]} numberOfLines={2}>
            {m.description}
          </Text>
        </View>
        <View style={[styles.xpBadge, { backgroundColor: c.brand.gold }]}>
          <Text style={styles.xpText}>+{m.xp_reward}</Text>
        </View>
      </View>
      {!m.completed ? (
        <View style={styles.progressRow}>
          <View style={[styles.progressBar, { backgroundColor: c.border }]}>
            <View
              style={[
                styles.progressFill,
                { width: `${pct * 100}%`, backgroundColor: c.brand.cyan },
              ]}
            />
          </View>
          <Text style={[styles.progressText, { color: c.textMuted }]}>
            {m.current}/{m.target}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

function AchievementCard({ a, c }: { a: Achievement; c: any }) {
  const color = RARITY_COLORS[a.rarity] || c.textMuted;
  return (
    <View
      testID={`achievement-${a.id}`}
      style={[
        styles.card,
        { backgroundColor: c.card, borderColor: a.unlocked ? color : c.border },
        !a.unlocked && { opacity: 0.55 },
      ]}
    >
      <View style={styles.cardHead}>
        <Text style={[styles.cardEmoji, { fontSize: 32 }]}>{a.icon}</Text>
        <View style={{ flex: 1 }}>
          <Text style={[styles.cardTitle, { color: c.text }]}>{a.title}</Text>
          <Text style={[styles.cardDesc, { color: c.textMuted }]} numberOfLines={2}>
            {a.description}
          </Text>
          <View style={[styles.rarityChip, { backgroundColor: color }]}>
            <Text style={styles.rarityChipText}>{a.rarity.toUpperCase()}</Text>
          </View>
        </View>
        <View style={[styles.xpBadge, { backgroundColor: c.brand.gold }]}>
          <Text style={styles.xpText}>+{a.xp_reward}</Text>
        </View>
      </View>
    </View>
  );
}

export default function Missions() {
  const { c } = useTheme();
  const [tab, setTab] = useState<Tab>("daily");
  const [daily, setDaily] = useState<Mission[]>([]);
  const [weekly, setWeekly] = useState<Mission[]>([]);
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [d, w, a] = await Promise.all([
        api<{ missions: Mission[] }>("/missions/daily"),
        api<{ missions: Mission[] }>("/missions/weekly"),
        api<{ achievements: Achievement[] }>("/achievements"),
      ]);
      setDaily(d.missions);
      setWeekly(w.missions);
      setAchievements(a.achievements);
    } catch {}
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  useEffect(() => {
    load();
  }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const dailyDone = daily.filter((m) => m.completed).length;
  const weeklyDone = weekly.filter((m) => m.completed).length;
  const achDone = achievements.filter((a) => a.unlocked).length;

  // Find mission closest to completion (incomplete, highest progress)
  const list = tab === "daily" ? daily : tab === "weekly" ? weekly : [];
  const closest = list
    .filter((m) => !m.completed)
    .sort((a, b) => b.progress - a.progress)[0];

  const today = new Date();
  const sunday = new Date(today);
  sunday.setDate(today.getDate() + (7 - today.getDay()));
  const daysLeft = Math.max(0, Math.ceil((sunday.getTime() - today.getTime()) / 86400000));

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: c.bg }]} testID="missions-screen">
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.brand.cyan} />}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={[styles.title, { color: c.text }]}>Missões 🎯</Text>
          <Text style={[styles.subtitle, { color: c.textMuted }]}>
            {tab === "daily"
              ? `${dailyDone} de ${daily.length} completas hoje`
              : tab === "weekly"
              ? `${weeklyDone} de ${weekly.length} completas esta semana`
              : `${achDone} de ${achievements.length} conquistas`}
          </Text>
          {tab === "daily" && daily.length > 0 ? (
            <View style={[styles.headerBar, { backgroundColor: c.border }]}>
              <View
                style={[
                  styles.headerFill,
                  { width: `${(dailyDone / daily.length) * 100}%`, backgroundColor: c.brand.cyan },
                ]}
              />
            </View>
          ) : null}
        </View>

        {/* Tabs */}
        <View style={[styles.tabs, { backgroundColor: c.card, borderColor: c.border }]}>
          {(["daily", "weekly", "special"] as Tab[]).map((t) => (
            <TouchableOpacity
              key={t}
              testID={`tab-${t}`}
              onPress={() => setTab(t)}
              style={[
                styles.tab,
                tab === t && { backgroundColor: c.brand.primary },
              ]}
            >
              <Text
                style={[
                  styles.tabText,
                  { color: tab === t ? "#fff" : c.textMuted },
                ]}
              >
                {t === "daily" ? "Diárias" : t === "weekly" ? "Semanais" : "Conquistas"}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {tab === "weekly" ? (
          <View style={[styles.weeklyHint, { backgroundColor: c.card, borderColor: c.border }]}>
            <Ionicons name="calendar" size={18} color={c.brand.cyan} />
            <Text style={[styles.weeklyHintText, { color: c.text }]}>
              Faltam {daysLeft} {daysLeft === 1 ? "dia" : "dias"} nesta semana
            </Text>
          </View>
        ) : null}

        {/* Content */}
        {tab === "daily" &&
          daily.map((m) => (
            <MissionCard key={m.id} m={m} isClosest={closest?.id === m.id} c={c} />
          ))}
        {tab === "weekly" &&
          weekly.map((m) => (
            <MissionCard key={m.id} m={m} isClosest={closest?.id === m.id} c={c} />
          ))}
        {tab === "special" &&
          achievements.map((a) => <AchievementCard key={a.id} a={a} c={c} />)}

        {((tab === "daily" && daily.length === 0) ||
          (tab === "weekly" && weekly.length === 0) ||
          (tab === "special" && achievements.length === 0)) && (
          <View style={styles.empty}>
            <Text style={[styles.emptyText, { color: c.textMuted }]}>Sem missões aqui ainda 💧</Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { padding: 24, paddingBottom: 64 },
  header: { marginBottom: 16 },
  title: { fontSize: 28, fontFamily: FONTS.black, letterSpacing: -0.3 },
  subtitle: { fontSize: 14, fontFamily: FONTS.regular, marginTop: 4 },
  headerBar: { height: 6, borderRadius: 3, marginTop: 12, overflow: "hidden" },
  headerFill: { height: "100%", borderRadius: 3 },
  tabs: {
    flexDirection: "row",
    borderRadius: 14,
    borderWidth: 1,
    padding: 4,
    marginBottom: 16,
  },
  tab: { flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: "center" },
  tabText: { fontFamily: FONTS.bold, fontSize: 13 },
  card: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    marginBottom: 10,
  },
  cardHead: { flexDirection: "row", alignItems: "center", gap: 12 },
  cardEmoji: { fontSize: 28 },
  cardTitle: { fontSize: 15, fontFamily: FONTS.bold },
  cardDesc: { fontSize: 12, fontFamily: FONTS.regular, marginTop: 2 },
  xpBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  xpText: { color: "#fff", fontFamily: FONTS.black, fontSize: 12 },
  progressRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 12,
    gap: 8,
  },
  progressBar: { flex: 1, height: 6, borderRadius: 3, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 3 },
  progressText: { fontSize: 11, fontFamily: FONTS.bold },
  rarityChip: {
    alignSelf: "flex-start",
    marginTop: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  rarityChipText: { color: "#fff", fontFamily: FONTS.black, fontSize: 9, letterSpacing: 1 },
  weeklyHint: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 12,
  },
  weeklyHintText: { fontSize: 13, fontFamily: FONTS.semibold },
  empty: { alignItems: "center", padding: 48 },
  emptyText: { fontFamily: FONTS.regular, fontSize: 14 },
});
