import React, { useState, useCallback, useEffect } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../src/ThemeContext";
import { api } from "../src/api";
import { FONTS } from "../src/theme";

const ICON: Record<string, string> = {
  friend_request: "🤝", friend_accepted: "✅",
  duel_received: "⚔️", duel_accepted: "⚔️", duel_declined: "😅",
  duel_won: "🏆", duel_lost: "😅", duel_tie: "🤝",
  poke: "👉", friend_levelup: "🎉",
};

function timeAgo(iso: string) {
  const ms = Date.now() - new Date(iso).getTime();
  const m = Math.floor(ms / 60000);
  if (m < 1) return "agora";
  if (m < 60) return `${m}min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  return `${Math.floor(h / 24)}d`;
}

export default function NotificationsScreen() {
  const { c } = useTheme();
  const router = useRouter();
  const [items, setItems] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try { const r = await api<{ notifications: any[] }>("/notifications"); setItems(r.notifications); } catch {}
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));
  useEffect(() => { load(); }, [load]);

  const markAll = async () => {
    try { await api("/notifications/read-all", { method: "POST" }); load(); } catch {}
  };

  const open = async (n: any) => {
    if (!n.read) { try { await api(`/notifications/${n.id}/read`, { method: "POST" }); } catch {} }
    if (n.type === "friend_request" || n.type === "friend_accepted" || n.type === "poke" || n.type === "friend_levelup") {
      router.push("/(tabs)/friends");
    } else if (n.type.startsWith("duel_")) {
      router.push("/(tabs)/friends");
    }
  };

  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: c.bg }]} testID="notifications-screen">
      <View style={[styles.header, { borderColor: c.border }]}>
        <TouchableOpacity testID="notif-back" onPress={() => router.back()} style={{ padding: 4 }}>
          <Ionicons name="chevron-back" size={28} color={c.text} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: c.text }]}>Notificações</Text>
        <TouchableOpacity testID="mark-all-read" onPress={markAll}>
          <Text style={{ color: c.brand.cyan, fontFamily: FONTS.bold, fontSize: 13 }}>Marcar todas</Text>
        </TouchableOpacity>
      </View>
      <ScrollView
        contentContainerStyle={{ padding: 16 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.brand.cyan} />}
      >
        {items.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="notifications-off-outline" size={56} color={c.textMuted} />
            <Text style={[styles.emptyText, { color: c.textMuted }]}>Sem notificações ainda</Text>
          </View>
        ) : items.map((n) => (
          <TouchableOpacity
            key={n.id}
            testID={`notif-${n.id}`}
            onPress={() => open(n)}
            style={[
              styles.row,
              { backgroundColor: c.card, borderColor: c.border },
              !n.read && { borderColor: c.brand.cyan, borderWidth: 2 },
            ]}
          >
            <Text style={styles.icon}>{ICON[n.type] || "🔔"}</Text>
            <View style={{ flex: 1 }}>
              <Text style={[styles.notifTitle, { color: c.text }]}>{n.title}</Text>
              <Text style={[styles.notifBody, { color: c.textMuted }]} numberOfLines={2}>{n.body}</Text>
              <Text style={[styles.notifTime, { color: c.textMuted }]}>{timeAgo(n.created_at)}</Text>
            </View>
            {!n.read ? <View style={[styles.dot, { backgroundColor: c.brand.cyan }]} /> : null}
          </TouchableOpacity>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", padding: 16, borderBottomWidth: 1, gap: 12 },
  title: { flex: 1, fontFamily: FONTS.black, fontSize: 20 },
  row: { flexDirection: "row", padding: 14, borderRadius: 14, borderWidth: 1, marginBottom: 8, gap: 12 },
  icon: { fontSize: 28 },
  notifTitle: { fontFamily: FONTS.bold, fontSize: 14 },
  notifBody: { fontFamily: FONTS.regular, fontSize: 12, marginTop: 2 },
  notifTime: { fontFamily: FONTS.semibold, fontSize: 10, marginTop: 4 },
  dot: { width: 10, height: 10, borderRadius: 5, alignSelf: "center" },
  empty: { alignItems: "center", padding: 64 },
  emptyText: { fontFamily: FONTS.regular, fontSize: 14, marginTop: 12 },
});
