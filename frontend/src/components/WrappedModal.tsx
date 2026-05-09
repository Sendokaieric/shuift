import React, { useEffect, useState, useRef } from "react";
import { View, Text, StyleSheet, Modal, TouchableOpacity, Pressable } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Animated, {
  useSharedValue, useAnimatedStyle, withTiming, withSequence, Easing,
} from "react-native-reanimated";
import { FONTS, COLORS } from "../theme";
import { api } from "../api";
import { ShareCardRef, captureAndShare } from "./ShareCard";

type Props = { open: boolean; onClose: () => void };

export default function WrappedModal({ open, onClose }: Props) {
  const [data, setData] = useState<any>(null);
  const [slide, setSlide] = useState(0);
  const opacity = useSharedValue(0);
  const shotRef = useRef<any>(null);

  useEffect(() => {
    if (open) {
      api("/wrapped/weekly").then(setData).catch(() => {});
      setSlide(0);
    }
  }, [open]);

  useEffect(() => {
    opacity.value = 0;
    opacity.value = withTiming(1, { duration: 600, easing: Easing.out(Easing.cubic) });
  }, [slide, opacity]);

  const fadeStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));

  if (!data) {
    return (
      <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
        <View style={styles.bg}><Text style={{ color: "#fff", fontFamily: FONTS.bold }}>Carregando...</Text></View>
      </Modal>
    );
  }

  const slides = [
    {
      colors: ["#1A56DB", "#7C3AED"] as [string, string],
      content: (
        <>
          <Text style={styles.preheader}>SUA SEMANA FOI ASSIM</Text>
          <Text style={styles.bigEmoji}>💧</Text>
          <Text style={styles.huge}>{data.name},</Text>
          <Text style={styles.subtitle}>aqui está seu resumo</Text>
        </>
      ),
    },
    {
      colors: ["#1D9E75", "#00C9B1"] as [string, string],
      content: (
        <>
          <Text style={styles.preheader}>VOCÊ BEBEU</Text>
          <Text style={styles.huge}>{(data.total_ml / 1000).toFixed(1)}L</Text>
          <Text style={styles.subtitle}>no total essa semana</Text>
          {data.pct_change_vs_prev !== 0 ? (
            <View style={styles.chip}>
              <Text style={styles.chipText}>
                {data.pct_change_vs_prev > 0 ? "↑" : "↓"} {Math.abs(data.pct_change_vs_prev)}% vs semana anterior
              </Text>
            </View>
          ) : null}
        </>
      ),
    },
    {
      colors: ["#F59E0B", "#F43F5E"] as [string, string],
      content: (
        <>
          <Text style={styles.preheader}>SEUS MELHORES DIAS</Text>
          {data.top3_days.map((d: any, i: number) => (
            <View key={d.date} style={styles.podium}>
              <Text style={styles.podiumPos}>{i === 0 ? "🥇" : i === 1 ? "🥈" : "🥉"}</Text>
              <Text style={styles.podiumDate}>{d.date.slice(8, 10)}/{d.date.slice(5, 7)}</Text>
              <Text style={styles.podiumMl}>{d.total_ml}ml</Text>
            </View>
          ))}
        </>
      ),
    },
    {
      colors: ["#7C3AED", "#1A56DB"] as [string, string],
      content: (
        <>
          <Text style={styles.preheader}>CONQUISTOU</Text>
          <View style={styles.statsBox}>
            <Text style={styles.bigStat}>🎯 {data.missions_completed}</Text>
            <Text style={styles.statSub}>missões</Text>
          </View>
          <View style={styles.statsBox}>
            <Text style={styles.bigStat}>🏆 {data.achievements_unlocked}</Text>
            <Text style={styles.statSub}>conquistas</Text>
          </View>
        </>
      ),
    },
    {
      colors: ["#1D9E75", "#F59E0B"] as [string, string],
      content: (
        <>
          <Text style={styles.preheader}>NÍVEL ATUAL</Text>
          <Text style={styles.bigEmoji}>{data.level_info.icon}</Text>
          <Text style={styles.huge}>Nível {data.level}</Text>
          <Text style={styles.subtitle}>{data.level_info.name}</Text>
          <View style={styles.chip}>
            <Text style={styles.chipText}>🔥 {data.current_streak} dias de streak</Text>
          </View>
        </>
      ),
    },
    {
      colors: ["#00C9B1", "#1A56DB"] as [string, string],
      content: (
        <>
          <Text style={styles.preheader}>CONTINUE ASSIM!</Text>
          <Text style={styles.bigEmoji}>🌊</Text>
          <Text style={styles.huge}>Próxima semana</Text>
          <Text style={styles.subtitle}>vamos superar essa marca?</Text>
          <View style={{ position: "absolute", left: -1000, top: -1000 }}>
            <ShareCardRef
              ref={shotRef}
              type="wrapped"
              title={`Semana de ${(data.total_ml / 1000).toFixed(1)}L`}
              subtitle={`${data.missions_completed} missões · ${data.achievements_unlocked} conquistas`}
              bigText={`${(data.total_ml / 1000).toFixed(1)}L`}
              bigEmoji="💧"
              username={data.name}
              colors={["#1D9E75", "#00C9B1"]}
            />
          </View>
          <TouchableOpacity
            testID="wrapped-share"
            style={styles.shareBtn}
            onPress={() => captureAndShare(shotRef, "hydroquest_wrapped.png")}
          >
            <Text style={styles.shareText}>📤 Compartilhar minha semana</Text>
          </TouchableOpacity>
        </>
      ),
    },
  ];

  const cur = slides[slide];
  const isLast = slide === slides.length - 1;

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable
        style={styles.bg}
        onPress={() => {
          if (isLast) onClose();
          else setSlide(slide + 1);
        }}
      >
        <LinearGradient
          colors={cur.colors}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.full}
        >
          <Animated.View style={[styles.center, fadeStyle]}>
            {cur.content}
          </Animated.View>
          <View style={styles.dots}>
            {slides.map((_, i) => (
              <View key={i} style={[styles.dot, i === slide && styles.dotActive]} />
            ))}
          </View>
          <TouchableOpacity testID="wrapped-close" onPress={onClose} style={styles.closeBtn}>
            <Text style={{ color: "#fff", fontFamily: FONTS.bold }}>✕</Text>
          </TouchableOpacity>
        </LinearGradient>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1, backgroundColor: "#000" },
  full: { flex: 1, padding: 24, justifyContent: "center", alignItems: "center" },
  center: { alignItems: "center", justifyContent: "center", maxWidth: 360 },
  preheader: { color: "rgba(255,255,255,0.85)", fontFamily: FONTS.black, fontSize: 12, letterSpacing: 3, marginBottom: 24 },
  bigEmoji: { fontSize: 100, marginBottom: 12 },
  huge: { color: "#fff", fontFamily: FONTS.black, fontSize: 48, textAlign: "center", letterSpacing: -1 },
  subtitle: { color: "rgba(255,255,255,0.85)", fontFamily: FONTS.semibold, fontSize: 18, marginTop: 8, textAlign: "center" },
  chip: { backgroundColor: "rgba(255,255,255,0.2)", paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999, marginTop: 24 },
  chipText: { color: "#fff", fontFamily: FONTS.black, fontSize: 13 },
  podium: { flexDirection: "row", alignItems: "center", gap: 16, marginVertical: 8 },
  podiumPos: { fontSize: 32 },
  podiumDate: { color: "rgba(255,255,255,0.85)", fontFamily: FONTS.bold, fontSize: 18, width: 60 },
  podiumMl: { color: "#fff", fontFamily: FONTS.black, fontSize: 24 },
  statsBox: { alignItems: "center", marginVertical: 12 },
  bigStat: { color: "#fff", fontFamily: FONTS.black, fontSize: 56 },
  statSub: { color: "rgba(255,255,255,0.85)", fontFamily: FONTS.semibold, fontSize: 14 },
  shareBtn: { backgroundColor: "rgba(255,255,255,0.95)", paddingHorizontal: 24, paddingVertical: 14, borderRadius: 999, marginTop: 24 },
  shareText: { color: "#0F172A", fontFamily: FONTS.black, fontSize: 14 },
  dots: { flexDirection: "row", gap: 6, position: "absolute", bottom: 40 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "rgba(255,255,255,0.3)" },
  dotActive: { backgroundColor: "#fff", width: 20 },
  closeBtn: { position: "absolute", top: 50, right: 20, padding: 12 },
});
