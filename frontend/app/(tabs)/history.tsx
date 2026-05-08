import React, { useEffect, useState, useCallback } from "react";
import { View, Text, StyleSheet, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../src/ThemeContext";
import { api } from "../../src/api";
import { FONTS } from "../../src/theme";

export default function History() {
  const { c } = useTheme();
  const [days, setDays] = useState<{ date: string; total_ml: number }[]>([]);

  const load = useCallback(async () => {
    try {
      const res = await api<{ days: { date: string; total_ml: number }[] }>("/water/history?days=14");
      setDays(res.days.reverse());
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

  const max = Math.max(2000, ...days.map((d) => d.total_ml));

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: c.bg }]} testID="history-screen">
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={[styles.title, { color: c.text }]}>Histórico</Text>
        <Text style={[styles.subtitle, { color: c.textMuted }]}>Últimos 14 dias</Text>

        {days.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="bar-chart" size={56} color={c.brand.cyan} />
            <Text style={[styles.emptyText, { color: c.textMuted }]}>
              Sem registros ainda. Beba água para começar!
            </Text>
          </View>
        ) : (
          <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border }]}>
            {days.map((d) => {
              const pct = Math.min(100, (d.total_ml / max) * 100);
              return (
                <View key={d.date} style={styles.row}>
                  <Text style={[styles.date, { color: c.textMuted }]}>{d.date.slice(5)}</Text>
                  <View style={[styles.barBg, { backgroundColor: c.border }]}>
                    <View
                      style={[
                        styles.barFill,
                        { width: `${pct}%`, backgroundColor: c.brand.cyan },
                      ]}
                    />
                  </View>
                  <Text style={[styles.amount, { color: c.text }]}>{d.total_ml}ml</Text>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { padding: 24 },
  title: { fontSize: 28, fontFamily: FONTS.black, letterSpacing: -0.3 },
  subtitle: { fontSize: 14, fontFamily: FONTS.regular, marginTop: 4, marginBottom: 24 },
  empty: { alignItems: "center", padding: 48 },
  emptyText: { textAlign: "center", marginTop: 16, fontSize: 14, fontFamily: FONTS.regular },
  card: { borderWidth: 1, borderRadius: 16, padding: 16 },
  row: { flexDirection: "row", alignItems: "center", paddingVertical: 8, gap: 12 },
  date: { fontSize: 12, fontFamily: FONTS.semibold, width: 50 },
  barBg: { flex: 1, height: 10, borderRadius: 5, overflow: "hidden" },
  barFill: { height: "100%", borderRadius: 5 },
  amount: { fontSize: 13, fontFamily: FONTS.bold, width: 70, textAlign: "right" },
});
