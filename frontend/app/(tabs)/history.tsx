import React, { useEffect, useState, useCallback } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, Modal, Pressable, Alert, TextInput } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../src/ThemeContext";
import { api } from "../../src/api";
import { FONTS } from "../../src/theme";

type Period = "week" | "month" | "year";
type DayCell = { date: string; total_ml: number; status?: string; intensity?: number; percent?: number };

const DAYS_PT = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
const MONTHS_PT = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

function fmt(d: string) { return d.slice(8, 10) + "/" + d.slice(5, 7); }

export default function History() {
  const { c } = useTheme();
  const [period, setPeriod] = useState<Period>("week");
  const [weekData, setWeekData] = useState<any>(null);
  const [monthData, setMonthData] = useState<any>(null);
  const [yearData, setYearData] = useState<any>(null);
  const [selDay, setSelDay] = useState<string | null>(null);
  const [dayDetail, setDayDetail] = useState<any>(null);
  const [refreshing, setRefreshing] = useState(false);

  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth() + 1);

  const load = useCallback(async () => {
    try {
      if (period === "week") {
        const w = await api("/history/week");
        setWeekData(w);
      } else if (period === "month") {
        const m = await api(`/history/month?year=${year}&month=${month}`);
        setMonthData(m);
      } else {
        const y = await api(`/history/year?year=${year}`);
        setYearData(y);
      }
    } catch {}
  }, [period, year, month]);

  useFocusEffect(useCallback(() => { load(); }, [load]));
  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!selDay) { setDayDetail(null); return; }
    api(`/history/day?date=${selDay}`).then(setDayDetail).catch(() => {});
  }, [selDay]);

  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const handleEdit = (logId: string, current: number) => {
    Alert.prompt?.(
      "Editar registro",
      `Atual: ${current}ml`,
      async (val) => {
        const n = parseInt(val || "", 10);
        if (n > 0) {
          try { await api(`/water/log/${logId}`, { method: "PUT", body: { amount_ml: n } }); load(); if (selDay) api(`/history/day?date=${selDay}`).then(setDayDetail); } catch {}
        }
      },
      "plain-text",
      String(current),
    );
  };

  const handleDelete = (logId: string) => {
    Alert.alert("Apagar?", "Tem certeza?", [
      { text: "Cancelar", style: "cancel" },
      { text: "Apagar", style: "destructive", onPress: async () => {
        try { await api(`/water/log/${logId}`, { method: "DELETE" }); load(); if (selDay) api(`/history/day?date=${selDay}`).then(setDayDetail); } catch {}
      }},
    ]);
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: c.bg }]} testID="history-screen">
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.brand.cyan} />}
      >
        <Text style={[styles.title, { color: c.text }]}>Histórico 📊</Text>

        <View style={[styles.tabs, { backgroundColor: c.card, borderColor: c.border }]}>
          {(["week", "month", "year"] as Period[]).map((p) => (
            <TouchableOpacity
              key={p}
              testID={`hist-tab-${p}`}
              onPress={() => setPeriod(p)}
              style={[styles.tab, period === p && { backgroundColor: c.brand.primary }]}
            >
              <Text style={[styles.tabText, { color: period === p ? "#fff" : c.textMuted }]}>
                {p === "week" ? "Semana" : p === "month" ? "Mês" : "Ano"}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {period === "week" && weekData ? <WeekView data={weekData} c={c} /> : null}
        {period === "month" && monthData ? (
          <MonthView
            data={monthData} c={c}
            year={year} month={month}
            onChangeMonth={(y, m) => { setYear(y); setMonth(m); setSelDay(null); }}
            selDay={selDay} setSelDay={setSelDay}
          />
        ) : null}
        {period === "year" && yearData ? (
          <YearView data={yearData} c={c} year={year} onChangeYear={setYear} />
        ) : null}

        {dayDetail ? (
          <View style={[styles.dayCard, { backgroundColor: c.card, borderColor: c.brand.cyan }]}>
            <Text style={[styles.dayHead, { color: c.text }]}>{fmt(dayDetail.date)} — {dayDetail.total_ml}ml / {dayDetail.goal_ml}ml</Text>
            {dayDetail.logs.length === 0 ? (
              <Text style={{ color: c.textMuted, fontFamily: FONTS.regular, padding: 8 }}>Sem registros</Text>
            ) : dayDetail.logs.map((l: any) => {
              const t = new Date(l.logged_at);
              const time = `${String(t.getHours()).padStart(2,"0")}:${String(t.getMinutes()).padStart(2,"0")}`;
              return (
                <View key={l.id} style={[styles.logRow, { borderBottomColor: c.border }]}>
                  <Text style={[styles.logTime, { color: c.textMuted }]}>{time}</Text>
                  <Text style={[styles.logAmount, { color: c.text }]}>{l.amount_ml}ml</Text>
                  <TouchableOpacity onPress={() => handleEdit(l.id, l.amount_ml)} testID={`edit-${l.id}`}>
                    <Ionicons name="pencil" size={18} color={c.brand.cyan} />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => handleDelete(l.id)} testID={`del-${l.id}`}>
                    <Ionicons name="trash" size={18} color={c.brand.coral} />
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function WeekView({ data, c }: any) {
  const max = Math.max(data.goal_ml || 2000, ...data.days.map((d: DayCell) => d.total_ml));
  const goalLine = (data.goal_ml || 2000) / max;
  return (
    <>
      <View style={[styles.chartCard, { backgroundColor: c.card, borderColor: c.border }]}>
        <View style={styles.chartArea}>
          {/* goal line */}
          <View style={[styles.goalLine, { bottom: `${goalLine * 100}%`, borderColor: c.brand.cyan }]} />
          {data.days.map((d: any, i: number) => {
            const h = (d.total_ml / max) * 100;
            const dt = new Date(d.date);
            const isFuture = dt > new Date();
            const goal = data.goal_ml || 2000;
            const color = d.total_ml === 0 || isFuture ? c.border : d.total_ml >= goal ? c.brand.primary : d.total_ml >= goal * 0.5 ? c.brand.gold : c.brand.coral;
            return (
              <View key={d.date} style={styles.chartCol}>
                <Text style={[styles.chartVal, { color: c.textMuted }]}>{d.total_ml > 0 ? `${(d.total_ml / 1000).toFixed(1)}L` : "-"}</Text>
                <View style={[styles.chartBar, { height: `${h}%`, backgroundColor: color }]} />
                <Text style={[styles.chartLabel, { color: c.textMuted }]}>{DAYS_PT[i]}</Text>
              </View>
            );
          })}
        </View>
        <Text style={[styles.avgText, { color: c.textMuted }]}>Média: {data.average_ml}ml/dia</Text>
      </View>

      <View style={[styles.compareCard, { backgroundColor: c.card, borderColor: data.pct_change_vs_prev >= 0 ? c.brand.primary : c.brand.coral }]}>
        <Text style={{ color: c.text, fontFamily: FONTS.bold, fontSize: 14 }}>
          {data.pct_change_vs_prev >= 0 ? "📈" : "📉"} {data.pct_change_vs_prev >= 0 ? "+" : ""}{data.pct_change_vs_prev}% comparado à semana passada
        </Text>
      </View>

      <View style={styles.statsRow}>
        <View style={[styles.statCard, { backgroundColor: c.card, borderColor: c.border }]}>
          <Text style={styles.statEmoji}>🎯</Text>
          <Text style={[styles.statValue, { color: c.text }]}>{data.goal_hits}/7</Text>
          <Text style={[styles.statLabel, { color: c.textMuted }]}>metas</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: c.card, borderColor: c.border }]}>
          <Text style={styles.statEmoji}>💧</Text>
          <Text style={[styles.statValue, { color: c.text }]}>{(data.total_ml / 1000).toFixed(1)}L</Text>
          <Text style={[styles.statLabel, { color: c.textMuted }]}>total</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: c.card, borderColor: c.border }]}>
          <Text style={styles.statEmoji}>🏆</Text>
          <Text style={[styles.statValue, { color: c.text }]}>{data.best_day?.total_ml || 0}ml</Text>
          <Text style={[styles.statLabel, { color: c.textMuted }]} numberOfLines={1}>melhor dia</Text>
        </View>
      </View>
    </>
  );
}

function MonthView({ data, c, year, month, onChangeMonth, selDay, setSelDay }: any) {
  const goPrev = () => {
    let y = year, m = month - 1;
    if (m < 1) { m = 12; y -= 1; }
    onChangeMonth(y, m);
  };
  const goNext = () => {
    let y = year, m = month + 1;
    if (m > 12) { m = 1; y += 1; }
    onChangeMonth(y, m);
  };
  // Pad start of month to align weekday (Mon=0)
  const firstDow = new Date(year, month - 1, 1).getDay(); // Sun=0
  const padStart = (firstDow + 6) % 7; // Mon=0
  const todayIso = new Date().toISOString().slice(0, 10);
  return (
    <>
      <View style={styles.monthHeader}>
        <TouchableOpacity onPress={goPrev}><Ionicons name="chevron-back" size={24} color={c.text} /></TouchableOpacity>
        <Text style={[styles.monthTitle, { color: c.text }]}>{MONTHS_PT[month - 1]} {year}</Text>
        <TouchableOpacity onPress={goNext}><Ionicons name="chevron-forward" size={24} color={c.text} /></TouchableOpacity>
      </View>
      <View style={[styles.calendar, { backgroundColor: c.card, borderColor: c.border }]}>
        <View style={styles.calRow}>
          {DAYS_PT.map((d) => <Text key={d} style={[styles.calDow, { color: c.textMuted }]}>{d}</Text>)}
        </View>
        <View style={styles.calGrid}>
          {Array.from({ length: padStart }).map((_, i) => <View key={`p${i}`} style={styles.calCell} />)}
          {data.days.map((d: any) => {
            const color = d.status === "full" ? c.brand.primary : d.status === "partial" ? c.brand.gold : d.status === "low" ? c.brand.coral : c.border;
            const day = parseInt(d.date.slice(8, 10), 10);
            const isToday = d.date === todayIso;
            const isSel = d.date === selDay;
            return (
              <TouchableOpacity
                key={d.date}
                testID={`day-${d.date}`}
                onPress={() => setSelDay(d.date)}
                style={[styles.calCell, isSel && { borderColor: c.brand.cyan, borderWidth: 2 }, isToday && { borderColor: c.brand.gold, borderWidth: 1 }]}
              >
                <Text style={[styles.calDay, { color: c.text }]}>{day}</Text>
                <View style={[styles.calDot, { backgroundColor: color }]} />
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <View style={styles.statsRow}>
        <View style={[styles.statCard, { backgroundColor: c.card, borderColor: c.border }]}>
          <Text style={styles.statEmoji}>🎯</Text>
          <Text style={[styles.statValue, { color: c.text }]}>{data.goal_hits}</Text>
          <Text style={[styles.statLabel, { color: c.textMuted }]}>metas</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: c.card, borderColor: c.border }]}>
          <Text style={styles.statEmoji}>💧</Text>
          <Text style={[styles.statValue, { color: c.text }]}>{(data.total_ml / 1000).toFixed(1)}L</Text>
          <Text style={[styles.statLabel, { color: c.textMuted }]}>total</Text>
        </View>
      </View>
    </>
  );
}

function YearView({ data, c, year, onChangeYear }: any) {
  // 53 cols × 7 rows
  const cellsByDate: any = {};
  data.cells.forEach((c2: any) => { cellsByDate[c2.date] = c2; });
  const startDate = new Date(year, 0, 1);
  const cols: any[] = [];
  let cur = new Date(startDate);
  // align to Monday: pad
  const padDays = (cur.getDay() + 6) % 7;
  for (let i = 0; i < padDays; i++) cols.push(null);
  for (let i = 0; i < data.cells.length; i++) cols.push(data.cells[i]);
  const intensities = ["#334155", "#22c55e33", "#22c55e80", "#1D9E75", "#00C9B1"];
  return (
    <>
      <View style={styles.monthHeader}>
        <TouchableOpacity onPress={() => onChangeYear(year - 1)}><Ionicons name="chevron-back" size={24} color={c.text} /></TouchableOpacity>
        <Text style={[styles.monthTitle, { color: c.text }]}>{year}</Text>
        <TouchableOpacity onPress={() => onChangeYear(year + 1)}><Ionicons name="chevron-forward" size={24} color={c.text} /></TouchableOpacity>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[styles.heatmap, { backgroundColor: c.card, borderColor: c.border }]}>
        <View style={styles.heatmapGrid}>
          {Array.from({ length: Math.ceil(cols.length / 7) }).map((_, weekIdx) => (
            <View key={weekIdx} style={styles.heatCol}>
              {Array.from({ length: 7 }).map((_, dowIdx) => {
                const cell = cols[weekIdx * 7 + dowIdx];
                if (!cell) return <View key={dowIdx} style={[styles.heatCell, { backgroundColor: "transparent" }]} />;
                return <View key={dowIdx} style={[styles.heatCell, { backgroundColor: intensities[cell.intensity] }]} />;
              })}
            </View>
          ))}
        </View>
      </ScrollView>
      <View style={styles.statsRow}>
        <View style={[styles.statCard, { backgroundColor: c.card, borderColor: c.border }]}>
          <Text style={styles.statEmoji}>💧</Text>
          <Text style={[styles.statValue, { color: c.text }]}>{(data.total_ml / 1000).toFixed(0)}L</Text>
          <Text style={[styles.statLabel, { color: c.textMuted }]}>total</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: c.card, borderColor: c.border }]}>
          <Text style={styles.statEmoji}>🎯</Text>
          <Text style={[styles.statValue, { color: c.text }]}>{data.goal_hits}</Text>
          <Text style={[styles.statLabel, { color: c.textMuted }]}>metas</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: c.card, borderColor: c.border }]}>
          <Text style={styles.statEmoji}>🏆</Text>
          <Text style={[styles.statValue, { color: c.text }]}>{data.best_month ? MONTHS_PT[parseInt(data.best_month.slice(5), 10) - 1] : "-"}</Text>
          <Text style={[styles.statLabel, { color: c.textMuted }]}>melhor mês</Text>
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { padding: 24, paddingBottom: 64 },
  title: { fontSize: 28, fontFamily: FONTS.black, letterSpacing: -0.3, marginBottom: 16 },
  tabs: { flexDirection: "row", borderRadius: 14, borderWidth: 1, padding: 4, marginBottom: 16 },
  tab: { flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: "center" },
  tabText: { fontFamily: FONTS.bold, fontSize: 13 },
  chartCard: { padding: 16, borderRadius: 16, borderWidth: 1, marginBottom: 12 },
  chartArea: { flexDirection: "row", height: 160, alignItems: "flex-end", justifyContent: "space-between", position: "relative" },
  goalLine: { position: "absolute", left: 0, right: 0, borderTopWidth: 1, borderStyle: "dashed", opacity: 0.6 },
  chartCol: { flex: 1, alignItems: "center", height: "100%", justifyContent: "flex-end" },
  chartBar: { width: 16, borderTopLeftRadius: 4, borderTopRightRadius: 4, minHeight: 4 },
  chartVal: { fontFamily: FONTS.bold, fontSize: 9, marginBottom: 4 },
  chartLabel: { fontFamily: FONTS.semibold, fontSize: 10, marginTop: 4 },
  avgText: { fontFamily: FONTS.bold, fontSize: 12, textAlign: "center", marginTop: 12 },
  compareCard: { padding: 14, borderRadius: 12, borderWidth: 2, marginBottom: 12 },
  statsRow: { flexDirection: "row", gap: 8 },
  statCard: { flex: 1, borderWidth: 1, borderRadius: 12, padding: 12, alignItems: "center" },
  statEmoji: { fontSize: 18 },
  statValue: { fontSize: 18, fontFamily: FONTS.black, marginTop: 2 },
  statLabel: { fontSize: 10, fontFamily: FONTS.semibold, marginTop: 2 },
  monthHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  monthTitle: { fontFamily: FONTS.black, fontSize: 18 },
  calendar: { padding: 12, borderRadius: 16, borderWidth: 1, marginBottom: 12 },
  calRow: { flexDirection: "row" },
  calDow: { flex: 1, textAlign: "center", fontFamily: FONTS.bold, fontSize: 11, paddingVertical: 6 },
  calGrid: { flexDirection: "row", flexWrap: "wrap" },
  calCell: { width: "14.28%", aspectRatio: 1, alignItems: "center", justifyContent: "center", padding: 4, borderRadius: 8, borderWidth: 1, borderColor: "transparent" },
  calDay: { fontFamily: FONTS.bold, fontSize: 11 },
  calDot: { width: 6, height: 6, borderRadius: 3, marginTop: 2 },
  heatmap: { padding: 12, borderRadius: 16, borderWidth: 1, marginBottom: 12 },
  heatmapGrid: { flexDirection: "row", gap: 2 },
  heatCol: { flexDirection: "column", gap: 2 },
  heatCell: { width: 11, height: 11, borderRadius: 2 },
  dayCard: { padding: 14, borderRadius: 14, borderWidth: 2, marginTop: 12 },
  dayHead: { fontFamily: FONTS.bold, fontSize: 14, marginBottom: 8 },
  logRow: { flexDirection: "row", alignItems: "center", paddingVertical: 10, borderBottomWidth: 1, gap: 14 },
  logTime: { fontFamily: FONTS.semibold, fontSize: 13, width: 50 },
  logAmount: { flex: 1, fontFamily: FONTS.bold, fontSize: 15 },
});
