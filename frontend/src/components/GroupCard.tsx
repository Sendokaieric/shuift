import React from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme } from "../ThemeContext";
import { FONTS } from "../theme";

export type GroupSummary = {
  id: string;
  name: string;
  goal_total_ml: number;
  current_total_ml: number;
  percent: number;
  duration_days: number;
  days_left: number;
  status: string;
  invite_code: string;
  members: { user_id: string; name: string; avatar_id: string; total_ml_contributed: number; level: number }[];
  my_contribution_ml: number;
  my_contribution_percent: number;
};

export default function GroupCard({ g, onPress }: { g: GroupSummary; onPress: () => void }) {
  const { c } = useTheme();
  const won = g.status === "won";
  const lost = g.status === "lost";
  const cancelled = g.status === "cancelled";
  const colors: [string, string] = won
    ? ["#1D9E75", "#00C9B1"]
    : lost || cancelled
    ? ["#475569", "#1E293B"]
    : [c.brand.primary, c.brand.cyan];
  const pct = Math.min(100, g.percent);
  return (
    <TouchableOpacity onPress={onPress} testID={`group-card-${g.id}`} activeOpacity={0.85} style={styles.wrap}>
      <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.card}>
        <View style={styles.headRow}>
          <Text style={styles.name} numberOfLines={1}>👥 {g.name}</Text>
          {won ? (
            <Text style={styles.statusBadge}>🏆 GANHO</Text>
          ) : lost ? (
            <Text style={styles.statusBadge}>⏰ Encerrado</Text>
          ) : cancelled ? (
            <Text style={styles.statusBadge}>Cancelado</Text>
          ) : (
            <Text style={styles.statusBadge}>{g.days_left}d restantes</Text>
          )}
        </View>
        <Text style={styles.progress}>
          {(g.current_total_ml / 1000).toFixed(1)}L de {(g.goal_total_ml / 1000).toFixed(1)}L
        </Text>
        <View style={styles.barBg}>
          <View style={[styles.barFill, { width: `${pct}%` }]} />
        </View>
        <View style={styles.footRow}>
          <Text style={styles.footTxt}>👤 {g.members.length} membros</Text>
          <Text style={styles.footTxt}>{pct}%</Text>
        </View>
      </LinearGradient>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 12 },
  card: { borderRadius: 16, padding: 16 },
  headRow: { flexDirection: "row", alignItems: "center", marginBottom: 8 },
  name: { color: "#fff", fontFamily: FONTS.black, fontSize: 16, flex: 1 },
  statusBadge: { color: "#fff", fontFamily: FONTS.bold, fontSize: 11, backgroundColor: "rgba(255,255,255,0.25)", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  progress: { color: "#fff", fontFamily: FONTS.black, fontSize: 22, marginTop: 4 },
  barBg: { backgroundColor: "rgba(255,255,255,0.25)", height: 8, borderRadius: 4, marginTop: 10, overflow: "hidden" },
  barFill: { backgroundColor: "#fff", height: "100%" },
  footRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 10 },
  footTxt: { color: "rgba(255,255,255,0.9)", fontFamily: FONTS.bold, fontSize: 12 },
});
