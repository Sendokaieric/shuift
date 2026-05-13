import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  TextInput,
  Platform,
  KeyboardAvoidingView,
  Pressable,
  RefreshControl,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect, useRouter } from "expo-router";
import { useAuth } from "../../src/AuthContext";
import { useTheme } from "../../src/ThemeContext";
import { useRewards } from "../../src/RewardsContext";
import { useWS } from "../../src/ws";
import { api } from "../../src/api";
import { FONTS } from "../../src/theme";
import { greeting, levelName, type TodayResponse, type LevelInfo, type User, type Mission, type StreakRisk, type WaterLogResult } from "../../src/types";
import ProgressRing from "../../src/components/ProgressRing";
import WaterDropAvatar from "../../src/components/WaterDropAvatar";
import GradientButton from "../../src/components/GradientButton";
import FloatingXP from "../../src/components/FloatingXP";
import WeatherCard, { type WeatherData } from "../../src/components/WeatherCard";
import { loadWeather } from "../../src/weather";
import WaveBackground from "../../src/components/WaveBackground";
import Skeleton from "../../src/components/Skeleton";
import { cacheGet, cacheSet } from "../../src/cache";
import { isOnline } from "../../src/components/OfflineBanner";

const QUICK_AMOUNTS = [
  { ml: 250, label: "Copo", emoji: "🥛" },
  { ml: 400, label: "Garrafa pequena", emoji: "🍶" },
  { ml: 500, label: "Garrafa grande", emoji: "🧴" },
];

function formatTime(iso: string) {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export default function Home() {
  const { c } = useTheme();
  const { user, setUser } = useAuth();
  const { queueAchievement, queueLevelUp, fetchPendingAchievements } = useRewards();
  const router = useRouter();
  const [today, setToday] = useState<TodayResponse | null>(null);
  const [levelInfo, setLevelInfo] = useState<LevelInfo | null>(null);
  const [featured, setFeatured] = useState<Mission | null>(null);
  const [streakRisk, setStreakRisk] = useState<StreakRisk | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [topRanking, setTopRanking] = useState<any[]>([]);
  const [activeDuel, setActiveDuel] = useState<any | null>(null);
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [customAmount, setCustomAmount] = useState("");
  const [floatingXP, setFloatingXP] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    // Hydrate from cache while the network call is in flight
    cacheGet<TodayResponse>("today", 12 * 60 * 60 * 1000).then((cached) => {
      if (cached) setToday((prev) => prev ?? cached);
    });
    cacheGet<LevelInfo>("levelInfo", 12 * 60 * 60 * 1000).then((cached) => {
      if (cached) setLevelInfo((prev) => prev ?? cached);
    });
    if (!isOnline()) return; // offline: keep cached UI
    try {
      const [t, lvl, feat, risk, unread, rk, duels] = await Promise.all([
        api<TodayResponse>("/water/today"),
        api<LevelInfo>("/users/level-info"),
        api<{ mission: Mission | null }>("/missions/featured"),
        api<StreakRisk>("/streak/risk"),
        api<{ unread_count: number }>("/notifications/unread-count"),
        api<{ ranking: any[] }>("/ranking?period=today"),
        api<{ duels: any[] }>("/duels/active"),
      ]);
      setToday(t);
      setLevelInfo(lvl);
      setFeatured(feat.mission);
      setStreakRisk(risk);
      setUnreadCount(unread.unread_count);
      setTopRanking(rk.ranking.slice(0, 3));
      setActiveDuel(duels.duels[0] || null);
      // Persist
      cacheSet("today", t);
      cacheSet("levelInfo", lvl);
    } catch (e) {
      // ignore
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
      fetchPendingAchievements();
    }, [load, fetchPendingAchievements]),
  );

  useEffect(() => {
    load();
  }, [load]);

  // Load weather once on first mount
  useEffect(() => {
    loadWeather().then((w) => {
      if (w) setWeather(w);
    });
  }, []);

  // WS live updates from friends
  useWS((event) => {
    if (event === "ranking_update" || event === "duel_update" || event === "notification") {
      load();
    }
  });

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const handleLog = async (ml: number) => {
    if (!ml || ml <= 0) return;
    // Optimistic UI: update local total immediately
    const prevToday = today;
    if (today) {
      setToday({
        ...today,
        total_ml: today.total_ml + ml,
        percent: today.goal_ml ? Math.min(100, Math.round(((today.total_ml + ml) / today.goal_ml) * 100)) : 0,
        logs: [
          { id: `tmp-${Date.now()}`, amount_ml: ml, logged_at: new Date().toISOString() } as any,
          ...today.logs,
        ],
      });
    }
    setLoading(true);
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    setSheetOpen(false);
    setCustomAmount("");
    try {
      const res = await api<WaterLogResult>(
        "/water/log",
        { method: "POST", body: { amount_ml: ml } },
      );
      setUser(res.user);
      if (Platform.OS !== "web") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
      setFloatingXP(`+${res.xp_gained} XP ⭐`);
      await load();
      // Trigger reward modals
      if (res.leveled_up) {
        queueLevelUp(res.new_level);
      }
      if (res.new_achievements && res.new_achievements.length > 0) {
        res.new_achievements.forEach((a) => queueAchievement(a));
        api("/achievements/seen", { method: "POST" }).catch(() => {});
      }
    } catch (e: any) {
      // Revert optimistic update on failure
      if (prevToday) setToday(prevToday);
      Alert.alert("Ops 💧", "Não conseguimos salvar. Tente novamente.");
    } finally {
      setLoading(false);
    }
  };

  const greet = greeting();
  const lvl = levelInfo || {
    level: user?.level || 1,
    name: levelName(user?.level || 1).name,
    icon: levelName(user?.level || 1).icon,
    xp_total: user?.xp_total || 0,
    current_threshold: 0,
    next_threshold: 150,
    progress: 0,
  };
  const total = today?.total_ml || 0;
  const goal = today?.goal_ml || user?.daily_goal_ml || 2000;
  const percent = goal ? Math.min(100, Math.round((total / goal) * 100)) : 0;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: c.bg }]} testID="home-screen">
      <WaveBackground />
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.brand.cyan} />}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.greeting, { color: c.text }]}>
              {greet.text}, {user?.name?.split(" ")[0] || "amigo"}! {greet.emoji}
            </Text>
            <View style={styles.levelRow}>
              <Text style={[styles.levelText, { color: c.brand.cyan }]} testID="home-level">
                Nível {lvl.level} — {lvl.name} {lvl.icon}
              </Text>
            </View>
            <View style={[styles.xpBar, { backgroundColor: c.border }]}>
              <LinearGradient
                colors={[c.brand.primary, c.brand.cyan]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={[styles.xpFill, { width: `${Math.max(2, lvl.progress * 100)}%` }]}
              />
            </View>
            <Text style={[styles.xpText, { color: c.textMuted }]}>
              {lvl.xp_total} / {lvl.next_threshold} XP
            </Text>
          </View>
          <TouchableOpacity
            testID="notif-bell"
            onPress={() => router.push("/notifications")}
            style={[styles.bell, { backgroundColor: c.card, borderColor: c.border }]}
          >
            <Ionicons name="notifications-outline" size={22} color={c.text} />
            {unreadCount > 0 ? (
              <View style={[styles.bellBadge, { backgroundColor: c.brand.coral }]}>
                <Text style={styles.bellBadgeText}>{unreadCount > 9 ? "9+" : unreadCount}</Text>
              </View>
            ) : null}
          </TouchableOpacity>
        </View>

        {/* Progress Ring + Avatar */}
        <View style={styles.ringWrap}>
          <ProgressRing size={280} strokeWidth={16} progress={percent / 100} bgColor={c.border}>
            <View style={styles.ringCenter}>
              <WaterDropAvatar size={120} percent={percent} />
              <Text style={[styles.percentText, { color: c.text }]} testID="home-percent">
                {percent}%
              </Text>
              <Text style={[styles.mlText, { color: c.textMuted }]} testID="home-progress-text">
                {total}ml de {goal}ml
              </Text>
            </View>
          </ProgressRing>
        </View>

        {percent >= 100 ? (
          <View style={[styles.metBadge, { backgroundColor: c.brand.gold }]} testID="goal-met-badge">
            <Text style={styles.metBadgeText}>META BATIDA! 🎉</Text>
          </View>
        ) : null}

        {/* Phase 5: Weather card */}
        <WeatherCard data={weather} />

        {/* Streak at risk banner */}
        {streakRisk?.at_risk ? (
          <View
            testID="streak-risk-banner"
            style={[styles.streakBanner, { backgroundColor: c.brand.coral }]}
          >
            <Ionicons name="warning" size={20} color="#fff" />
            <View style={{ flex: 1 }}>
              <Text style={styles.streakBannerTitle}>
                ⚠️ Seu streak de {streakRisk.current_streak} dias vai acabar em {streakRisk.hours_left.toFixed(1)}h!
              </Text>
              <Text style={styles.streakBannerSub}>
                Beba mais {streakRisk.remaining_ml}ml
              </Text>
            </View>
            <TouchableOpacity
              testID="streak-quick-log"
              onPress={() => setSheetOpen(true)}
              style={styles.streakBtn}
            >
              <Text style={styles.streakBtnText}>+ 💧</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {/* Featured Mission */}
        {featured ? (
          <View
            testID="featured-mission"
            style={[styles.featCard, { backgroundColor: c.card, borderColor: c.brand.cyan }]}
          >
            <View style={{ flex: 1 }}>
              <Text style={[styles.featLabel, { color: c.brand.cyan }]}>MISSÃO EM DESTAQUE</Text>
              <Text style={[styles.featTitle, { color: c.text }]}>{featured.title}</Text>
              <View style={[styles.featBar, { backgroundColor: c.border }]}>
                <View
                  style={[
                    styles.featFill,
                    {
                      width: `${Math.min(100, featured.progress * 100)}%`,
                      backgroundColor: c.brand.cyan,
                    },
                  ]}
                />
              </View>
              <Text style={[styles.featProg, { color: c.textMuted }]}>
                {featured.current}/{featured.target} • +{featured.xp_reward} XP
              </Text>
            </View>
          </View>
        ) : null}

        {/* Register Button */}
        <GradientButton
          testID="open-register-water"
          title="+ Registrar água  💧"
          onPress={() => setSheetOpen(true)}
          style={{ marginTop: 24 }}
        />

        {/* Stats */}
        <View style={styles.stats}>
          <View style={[styles.statCard, { backgroundColor: c.card, borderColor: c.border }]} testID="stat-streak">
            <Text style={styles.statEmoji}>🔥</Text>
            <Text style={[styles.statValue, { color: c.text }]}>{user?.current_streak || 0}</Text>
            <Text style={[styles.statLabel, { color: c.textMuted }]}>dias</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: c.card, borderColor: c.border }]} testID="stat-xp">
            <Text style={styles.statEmoji}>⭐</Text>
            <Text style={[styles.statValue, { color: c.text }]}>{user?.xp_total || 0}</Text>
            <Text style={[styles.statLabel, { color: c.textMuted }]}>XP total</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: c.card, borderColor: c.border }]} testID="stat-goal">
            <Text style={styles.statEmoji}>📅</Text>
            <Text style={[styles.statValue, { color: c.text }]}>{percent}%</Text>
            <Text style={[styles.statLabel, { color: c.textMuted }]}>meta hoje</Text>
          </View>
        </View>

        {/* Active Duel Banner */}
        {activeDuel ? (
          <TouchableOpacity
            testID="active-duel-banner"
            onPress={() => router.push("/(tabs)/friends")}
            activeOpacity={0.85}
          >
            <LinearGradient
              colors={[c.brand.coral, c.brand.purple]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.duelBanner}
            >
              <Text style={styles.duelHead}>⚔️ DUELO EM ANDAMENTO</Text>
              <View style={styles.duelRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.duelLab}>VOCÊ</Text>
                  <Text style={styles.duelMl}>{activeDuel.my_ml}ml</Text>
                </View>
                <Text style={styles.duelVs}>vs</Text>
                <View style={{ flex: 1, alignItems: "flex-end" }}>
                  <Text style={styles.duelLab}>{activeDuel.opponent?.name?.toUpperCase() || "OPP"}</Text>
                  <Text style={styles.duelMl}>{activeDuel.opp_ml}ml</Text>
                </View>
              </View>
            </LinearGradient>
          </TouchableOpacity>
        ) : null}

        {/* Top-3 friends ranking */}
        {topRanking.length > 1 ? (
          <View
            testID="home-top-ranking"
            style={[styles.rankCard, { backgroundColor: c.card, borderColor: c.border }]}
          >
            <View style={styles.rankCardHead}>
              <Text style={[styles.rankCardTitle, { color: c.text }]}>🏆 Ranking de hoje</Text>
              <TouchableOpacity onPress={() => router.push("/(tabs)/friends")}>
                <Text style={[styles.rankCardLink, { color: c.brand.cyan }]}>Ver todos →</Text>
              </TouchableOpacity>
            </View>
            {topRanking.map((m: any) => {
              const medal = m.position === 1 ? "🥇" : m.position === 2 ? "🥈" : "🥉";
              return (
                <View key={m.id} style={styles.miniRow}>
                  <Text style={styles.miniMedal}>{medal}</Text>
                  <Text style={[styles.miniName, { color: c.text }]} numberOfLines={1}>
                    {m.is_you ? "Você" : m.name}
                  </Text>
                  <Text style={[styles.miniPct, { color: c.brand.cyan }]}>{m.percent}%</Text>
                </View>
              );
            })}
          </View>
        ) : null}

        {/* History */}
        <View style={styles.historyHeader}>
          <Text style={[styles.historyTitle, { color: c.text }]}>Hoje</Text>
          <Text style={[styles.historyTotal, { color: c.brand.cyan }]}>{total}ml</Text>
        </View>
        <View style={[styles.historyCard, { backgroundColor: c.card, borderColor: c.border }]}>
          {today && today.logs.length === 0 ? (
            <Text style={[styles.empty, { color: c.textMuted }]} testID="history-empty">
              Nenhum registro ainda. Comece agora! 💧
            </Text>
          ) : (
            today?.logs.map((log) => (
              <View key={log.id} style={[styles.logRow, { borderBottomColor: c.border }]}>
                <Text style={[styles.logTime, { color: c.textMuted }]}>{formatTime(log.logged_at)}</Text>
                <Text style={[styles.logAmount, { color: c.text }]}>{log.amount_ml}ml</Text>
                <Text style={styles.logEmoji}>💧</Text>
              </View>
            ))
          )}
        </View>
      </ScrollView>

      {floatingXP ? <FloatingXP value={floatingXP} onDone={() => setFloatingXP(null)} /> : null}

      {/* Bottom Sheet */}
      <Modal visible={sheetOpen} transparent animationType="slide" onRequestClose={() => setSheetOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setSheetOpen(false)}>
          <Pressable style={[styles.sheet, { backgroundColor: c.card }]} onPress={(e) => e.stopPropagation()}>
            <View style={styles.sheetHandle} />
            <Text style={[styles.sheetTitle, { color: c.text }]}>Quanto você bebeu?</Text>
            <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
              {QUICK_AMOUNTS.map((q) => (
                <TouchableOpacity
                  key={q.ml}
                  testID={`quick-${q.ml}`}
                  onPress={() => handleLog(q.ml)}
                  disabled={loading}
                  style={[styles.quickRow, { borderColor: c.border }]}
                >
                  <Text style={styles.quickEmoji}>{q.emoji}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.quickLabel, { color: c.text }]}>{q.label}</Text>
                    <Text style={[styles.quickMl, { color: c.textMuted }]}>{q.ml}ml</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={20} color={c.textMuted} />
                </TouchableOpacity>
              ))}

              <Text style={[styles.label, { color: c.textMuted, marginTop: 16 }]}>✏️ Personalizado (ml)</Text>
              <View style={styles.customRow}>
                <TextInput
                  testID="custom-amount-input"
                  placeholder="Ex: 350"
                  placeholderTextColor={c.textMuted}
                  keyboardType="numeric"
                  value={customAmount}
                  onChangeText={setCustomAmount}
                  style={[styles.customInput, { backgroundColor: c.bg, color: c.text, borderColor: c.border }]}
                />
                <GradientButton
                  testID="custom-submit"
                  title="OK"
                  onPress={() => handleLog(parseInt(customAmount, 10))}
                  disabled={!customAmount || loading}
                  style={{ paddingHorizontal: 4 }}
                />
              </View>
            </KeyboardAvoidingView>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { padding: 24, paddingBottom: 64 },
  header: { flexDirection: "row", alignItems: "flex-start", marginBottom: 16 },
  greeting: { fontSize: 22, fontFamily: FONTS.black, letterSpacing: -0.3 },
  levelRow: { flexDirection: "row", alignItems: "center", marginTop: 4 },
  levelText: { fontSize: 14, fontFamily: FONTS.bold },
  xpBar: {
    height: 6,
    borderRadius: 3,
    marginTop: 10,
    overflow: "hidden",
  },
  xpFill: { height: "100%", borderRadius: 3 },
  xpText: { fontSize: 11, fontFamily: FONTS.semibold, marginTop: 4 },
  bell: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 12,
  },
  bellBadge: {
    position: "absolute",
    top: -2,
    right: -2,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: "center",
    justifyContent: "center",
  },
  bellBadgeText: { color: "#fff", fontFamily: FONTS.black, fontSize: 10 },
  duelBanner: { borderRadius: 16, padding: 14, marginTop: 16 },
  duelHead: { color: "#fff", fontFamily: FONTS.black, fontSize: 12, letterSpacing: 1.5 },
  duelRow: { flexDirection: "row", alignItems: "center", marginTop: 8 },
  duelLab: { color: "rgba(255,255,255,0.85)", fontFamily: FONTS.bold, fontSize: 10, letterSpacing: 1 },
  duelMl: { color: "#fff", fontFamily: FONTS.black, fontSize: 22, marginTop: 2 },
  duelVs: { color: "#fff", fontFamily: FONTS.black, fontSize: 18, marginHorizontal: 8 },
  rankCard: { borderRadius: 14, borderWidth: 1, padding: 14, marginTop: 16 },
  rankCardHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  rankCardTitle: { fontFamily: FONTS.bold, fontSize: 14 },
  rankCardLink: { fontFamily: FONTS.bold, fontSize: 12 },
  miniRow: { flexDirection: "row", alignItems: "center", paddingVertical: 6, gap: 10 },
  miniMedal: { fontSize: 18 },
  miniName: { flex: 1, fontFamily: FONTS.bold, fontSize: 14 },
  miniPct: { fontFamily: FONTS.black, fontSize: 14 },
  ringWrap: { alignItems: "center", marginTop: 16 },
  ringCenter: { alignItems: "center", justifyContent: "center" },
  percentText: { fontSize: 36, fontFamily: FONTS.black, marginTop: 8 },
  mlText: { fontSize: 13, fontFamily: FONTS.semibold, marginTop: 2 },
  metBadge: {
    alignSelf: "center",
    marginTop: 16,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
  },
  metBadgeText: { color: "#fff", fontFamily: FONTS.black, letterSpacing: 0.5 },
  streakBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 14,
    borderRadius: 14,
    marginTop: 16,
  },
  streakBannerTitle: { color: "#fff", fontFamily: FONTS.bold, fontSize: 13 },
  streakBannerSub: { color: "rgba(255,255,255,0.95)", fontFamily: FONTS.semibold, fontSize: 12, marginTop: 2 },
  streakBtn: {
    backgroundColor: "rgba(255,255,255,0.95)",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  streakBtnText: { color: "#F43F5E", fontFamily: FONTS.black, fontSize: 14 },
  featCard: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 2,
    borderRadius: 16,
    padding: 14,
    marginTop: 16,
    gap: 12,
  },
  featLabel: { fontSize: 10, fontFamily: FONTS.black, letterSpacing: 1.5 },
  featTitle: { fontSize: 16, fontFamily: FONTS.bold, marginTop: 2 },
  featBar: { height: 6, borderRadius: 3, marginTop: 8, overflow: "hidden" },
  featFill: { height: "100%", borderRadius: 3 },
  featProg: { fontSize: 11, fontFamily: FONTS.semibold, marginTop: 4 },
  stats: { flexDirection: "row", gap: 10, marginTop: 24 },
  statCard: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    alignItems: "center",
  },
  statEmoji: { fontSize: 22 },
  statValue: { fontSize: 22, fontFamily: FONTS.black, marginTop: 4 },
  statLabel: { fontSize: 11, fontFamily: FONTS.semibold, letterSpacing: 0.5, marginTop: 2 },
  historyHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 28,
    marginBottom: 12,
  },
  historyTitle: { fontSize: 20, fontFamily: FONTS.bold },
  historyTotal: { fontSize: 16, fontFamily: FONTS.bold },
  historyCard: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 16 },
  empty: { textAlign: "center", padding: 24, fontFamily: FONTS.regular, fontSize: 14 },
  logRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    borderBottomWidth: 1,
    gap: 16,
  },
  logTime: { fontFamily: FONTS.semibold, fontSize: 14, width: 60 },
  logAmount: { flex: 1, fontFamily: FONTS.bold, fontSize: 16 },
  logEmoji: { fontSize: 20 },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  sheet: { padding: 24, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingBottom: 40 },
  sheetHandle: {
    width: 40,
    height: 4,
    backgroundColor: "#94A3B8",
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: 16,
  },
  sheetTitle: { fontSize: 22, fontFamily: FONTS.black, marginBottom: 16 },
  quickRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 10,
    gap: 12,
  },
  quickEmoji: { fontSize: 28 },
  quickLabel: { fontSize: 16, fontFamily: FONTS.bold },
  quickMl: { fontSize: 13, fontFamily: FONTS.semibold, marginTop: 2 },
  label: { fontSize: 11, fontFamily: FONTS.bold, letterSpacing: 1.2, marginBottom: 8 },
  customRow: { flexDirection: "row", gap: 8, alignItems: "center" },
  customInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    fontFamily: FONTS.regular,
  },
});
