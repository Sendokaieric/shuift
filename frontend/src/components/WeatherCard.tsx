import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { useTheme } from "../ThemeContext";
import { FONTS } from "../theme";

export type WeatherData = {
  available: boolean;
  city?: string;
  temp?: number;
  feels_like?: number;
  humidity?: number;
  icon_code?: string;
  description?: string;
  main?: string;
  base_goal_ml?: number;
  adjusted_goal_ml?: number;
  goal_factor?: number;
  is_hot?: boolean;
  is_very_hot?: boolean;
};

function emojiFor(code?: string, main?: string) {
  if (!code) return "☁️";
  const day = code.endsWith("d");
  if (code.startsWith("01")) return day ? "☀️" : "🌙";
  if (code.startsWith("02") || code.startsWith("03")) return day ? "🌤️" : "☁️";
  if (code.startsWith("04")) return "☁️";
  if (code.startsWith("09") || code.startsWith("10")) return "🌧️";
  if (code.startsWith("11")) return "⛈️";
  if (code.startsWith("13")) return "❄️";
  if (code.startsWith("50")) return "🌫️";
  if (main === "Rain") return "🌧️";
  return "☁️";
}

export default function WeatherCard({ data }: { data: WeatherData | null }) {
  const { c } = useTheme();
  if (!data || !data.available) return null;
  const adjusted = (data.goal_factor || 1) > 1;
  const emoji = emojiFor(data.icon_code, data.main);
  const accent = data.is_very_hot ? c.brand.coral : data.is_hot ? c.brand.gold : c.brand.cyan;
  return (
    <View testID="weather-card" style={[styles.card, { backgroundColor: c.card, borderColor: accent }]}>
      <Text style={styles.emoji}>{emoji}</Text>
      <View style={{ flex: 1 }}>
        <Text style={[styles.title, { color: c.text }]} numberOfLines={1}>
          {data.city} · {Math.round(data.temp || 0)}°C
        </Text>
        <Text style={[styles.sub, { color: c.textMuted }]} numberOfLines={2}>
          {adjusted
            ? `Tá quente! Meta ajustada para ${data.adjusted_goal_ml}ml hoje 🔥`
            : `${data.description || ""} · Meta ${data.adjusted_goal_ml}ml`}
        </Text>
      </View>
      {adjusted ? (
        <View style={[styles.badge, { backgroundColor: accent }]}>
          <Text style={styles.badgeText}>+{Math.round(((data.goal_factor || 1) - 1) * 100)}%</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    marginTop: 12,
  },
  emoji: { fontSize: 28 },
  title: { fontFamily: FONTS.black, fontSize: 14 },
  sub: { fontFamily: FONTS.semibold, fontSize: 12, marginTop: 2 },
  badge: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 },
  badgeText: { color: "#fff", fontFamily: FONTS.black, fontSize: 12 },
});
