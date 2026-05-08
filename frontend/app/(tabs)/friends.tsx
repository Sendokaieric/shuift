import React, { useState, useCallback, useEffect } from "react";
import { View, Text, StyleSheet, ScrollView, RefreshControl, TouchableOpacity } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../src/ThemeContext";
import { api } from "../../src/api";
import { FONTS } from "../../src/theme";
import type { LeagueData, LeagueMember } from "../../src/types";

const ZONE_LABEL: Record<string, { label: string; color: string }> = {
  promote: { label: "ZONA DE PROMOÇÃO", color: "#1D9E75" },
  stay: { label: "ZONA NEUTRA", color: "#F59E0B" },
  demote: { label: "ZONA DE REBAIXAMENTO", color: "#F43F5E" },
};

function MemberRow({ m, c, total }: { m: LeagueMember; c: any; total: number }) {
  const isPromote = m.position <= 3;
  const isDemote = m.position >= 6;
  const indicator = isPromote ? c.brand.primary : isDemote ? c.brand.coral : c.brand.gold;
  return (
    <View
      testID={m.is_you ? "league-self-row" : `league-row-${m.position}`}
      style={[
        styles.row,
        { backgroundColor: m.is_you ? "rgba(0,201,177,0.15)" : c.card, borderColor: m.is_you ? c.brand.cyan : c.border },
      ]}
    >
      <View style={[styles.posBadge, { backgroundColor: indicator }]}>
        <Text style={styles.posText}>{m.position}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.memberName, { color: c.text }]} numberOfLines={1}>
          {m.is_you ? "Você" : m.name}
        </Text>
        <Text style={[styles.memberUser, { color: c.textMuted }]} numberOfLines={1}>
          @{m.username}
        </Text>
      </View>
      <Text style={[styles.memberXp, { color: c.brand.cyan }]}>{m.week_xp} XP</Text>
    </View>
  );
}

export default function Friends() {
  const { c } = useTheme();
  const [tab, setTab] = useState<"league" | "friends">("league");
  const [data, setData] = useState<LeagueData | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await api<LeagueData>("/league/me");
      setData(res);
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

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: c.bg }]} testID="friends-screen">
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.brand.cyan} />}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.title, { color: c.text }]}>Amigos & Liga</Text>

        <View style={[styles.tabs, { backgroundColor: c.card, borderColor: c.border }]}>
          {(["league", "friends"] as const).map((t) => (
            <TouchableOpacity
              key={t}
              testID={`friends-tab-${t}`}
              onPress={() => setTab(t)}
              style={[styles.tab, tab === t && { backgroundColor: c.brand.primary }]}
            >
              <Text style={[styles.tabText, { color: tab === t ? "#fff" : c.textMuted }]}>
                {t === "league" ? "Liga 🏆" : "Amigos 👥"}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {tab === "league" && data ? (
          <>
            <LinearGradient
              colors={[c.brand.primary, c.brand.cyan]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.hero}
            >
              <Text style={styles.heroIcon}>{data.icon}</Text>
              <Text style={styles.heroLeague} testID="league-name">
                Liga {data.league_name.charAt(0).toUpperCase() + data.league_name.slice(1)}
              </Text>
              <Text style={styles.heroSub}>
                Faltam {data.days_left} {data.days_left === 1 ? "dia" : "dias"} nesta semana
              </Text>
              {data.zone ? (
                <View
                  style={[
                    styles.zoneChip,
                    { backgroundColor: ZONE_LABEL[data.zone].color },
                  ]}
                >
                  <Text style={styles.zoneText}>{ZONE_LABEL[data.zone].label}</Text>
                </View>
              ) : null}
            </LinearGradient>

            <Text style={[styles.sectionTitle, { color: c.text }]}>Ranking da semana</Text>
            {data.members.map((m) => (
              <MemberRow key={m.user_id} m={m} c={c} total={data.members.length} />
            ))}

            <View style={styles.legend}>
              <View style={styles.legendRow}>
                <View style={[styles.legendDot, { backgroundColor: c.brand.primary }]} />
                <Text style={[styles.legendText, { color: c.textMuted }]}>1-3: sobe de liga</Text>
              </View>
              <View style={styles.legendRow}>
                <View style={[styles.legendDot, { backgroundColor: c.brand.gold }]} />
                <Text style={[styles.legendText, { color: c.textMuted }]}>4-5: permanece</Text>
              </View>
              <View style={styles.legendRow}>
                <View style={[styles.legendDot, { backgroundColor: c.brand.coral }]} />
                <Text style={[styles.legendText, { color: c.textMuted }]}>6-8: rebaixa</Text>
              </View>
            </View>
          </>
        ) : null}

        {tab === "friends" ? (
          <View style={styles.empty}>
            <Ionicons name="people-circle-outline" size={64} color={c.brand.purple} />
            <Text style={[styles.emptyTitle, { color: c.text }]}>Convide amigos</Text>
            <Text style={[styles.emptyText, { color: c.textMuted }]}>
              Em breve: convide amigos para competir no ranking pessoal e em duelos diretos!
            </Text>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { padding: 24, paddingBottom: 64 },
  title: { fontSize: 28, fontFamily: FONTS.black, marginBottom: 16, letterSpacing: -0.3 },
  tabs: { flexDirection: "row", borderRadius: 14, borderWidth: 1, padding: 4, marginBottom: 16 },
  tab: { flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: "center" },
  tabText: { fontFamily: FONTS.bold, fontSize: 13 },
  hero: {
    borderRadius: 24,
    padding: 24,
    alignItems: "center",
    marginBottom: 20,
  },
  heroIcon: { fontSize: 56 },
  heroLeague: { color: "#fff", fontFamily: FONTS.black, fontSize: 26, marginTop: 8 },
  heroSub: { color: "rgba(255,255,255,0.85)", fontFamily: FONTS.semibold, fontSize: 13, marginTop: 4 },
  zoneChip: { marginTop: 12, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  zoneText: { color: "#fff", fontFamily: FONTS.black, fontSize: 11, letterSpacing: 1.2 },
  sectionTitle: { fontSize: 18, fontFamily: FONTS.bold, marginBottom: 10 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 8,
    gap: 12,
  },
  posBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  posText: { color: "#fff", fontFamily: FONTS.black, fontSize: 14 },
  memberName: { fontSize: 15, fontFamily: FONTS.bold },
  memberUser: { fontSize: 11, fontFamily: FONTS.regular, marginTop: 1 },
  memberXp: { fontFamily: FONTS.black, fontSize: 14 },
  legend: { marginTop: 16, gap: 6 },
  legendRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendText: { fontSize: 12, fontFamily: FONTS.semibold },
  empty: { alignItems: "center", padding: 48 },
  emptyTitle: { fontSize: 20, fontFamily: FONTS.black, marginTop: 16 },
  emptyText: { textAlign: "center", marginTop: 8, fontSize: 14, fontFamily: FONTS.regular, lineHeight: 22 },
});
