import { useEffect, useState } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Switch, Alert, Platform, Linking } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Sharing from "expo-sharing";
import * as FileSystem from "expo-file-system";
import Constants from "expo-constants";
import React from "react";
import { useTheme } from "../src/ThemeContext";
import { useAuth } from "../src/AuthContext";
import { useRewards } from "../src/RewardsContext";
import { api } from "../src/api";
import { getToken } from "../src/storage";
import { FONTS } from "../src/theme";

const TONE_LABELS: Record<string, string> = {
  motivational: "Motivacional", funny: "Engraçado", direct: "Direto",
};

export default function Settings() {
  const { c, mode, toggle } = useTheme();
  const { user, signOut } = useAuth();
  const { showWrapped } = useRewards();
  const router = useRouter();
  const [notifWater, setNotifWater] = useState(user?.notif_water !== false);
  const [notifSocial, setNotifSocial] = useState(user?.notif_social !== false);
  const [notifGam, setNotifGam] = useState(user?.notif_gamification !== false);
  const [tone, setTone] = useState<string>(user?.notif_tone || "funny");
  const [freq, setFreq] = useState<number>(user?.notif_frequency_min || 90);

  const save = async (patch: any) => {
    try { await api("/users/me/notif", { method: "PUT", body: patch }); } catch {}
  };

  const exportData = async () => {
    try {
      const t = await getToken();
      const url = (process.env.EXPO_PUBLIC_BACKEND_URL || "") + "/api/users/me/export";
      if (Platform.OS === "web") {
        const r = await fetch(url, { headers: { Authorization: `Bearer ${t}` } });
        const blob = await r.blob();
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "hydroquest.csv";
        a.click();
      } else {
        const res = await FileSystem.downloadAsync(
          url,
          (FileSystem as any).cacheDirectory + "hydroquest.csv",
          { headers: { Authorization: `Bearer ${t}` } },
        );
        const ok = await Sharing.isAvailableAsync();
        if (ok) await Sharing.shareAsync(res.uri, { mimeType: "text/csv" });
      }
    } catch (e: any) {
      Alert.alert("Ops", e.message || "Erro ao exportar");
    }
  };

  const deleteAccount = () => {
    Alert.alert("Excluir conta?", "Esta ação não pode ser desfeita. Tem certeza?", [
      { text: "Cancelar", style: "cancel" },
      { text: "Excluir", style: "destructive", onPress: () => {
        Alert.alert("Tem certeza mesmo?", "Todos seus dados serão apagados.", [
          { text: "Cancelar", style: "cancel" },
          { text: "Sim, excluir", style: "destructive", onPress: async () => {
            try { await api("/users/me", { method: "DELETE" }); await signOut(); router.replace("/login"); } catch {}
          }},
        ]);
      }},
    ]);
  };

  if (!user) return null;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: c.bg }]} testID="settings-screen">
      <View style={[styles.header, { borderColor: c.border }]}>
        <TouchableOpacity onPress={() => router.back()} testID="settings-back"><Ionicons name="chevron-back" size={28} color={c.text} /></TouchableOpacity>
        <Text style={[styles.title, { color: c.text }]}>Configurações</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 64 }}>
        <Text style={[styles.section, { color: c.textMuted }]}>NOTIFICAÇÕES</Text>
        <Row c={c} icon="water" label="Notificações de água" right={
          <Switch value={notifWater} onValueChange={(v) => { setNotifWater(v); save({ notif_water: v }); }} />
        } />
        <Row c={c} icon="people" label="Notificações sociais" right={
          <Switch value={notifSocial} onValueChange={(v) => { setNotifSocial(v); save({ notif_social: v }); }} />
        } />
        <Row c={c} icon="trophy" label="Notificações de jogo" right={
          <Switch value={notifGam} onValueChange={(v) => { setNotifGam(v); save({ notif_gamification: v }); }} />
        } />
        <Text style={[styles.subLabel, { color: c.textMuted }]}>Tom das mensagens</Text>
        <View style={styles.chipsRow}>
          {(["motivational", "funny", "direct"] as const).map((t) => (
            <TouchableOpacity
              key={t}
              testID={`tone-${t}`}
              onPress={() => { setTone(t); save({ notif_tone: t }); }}
              style={[styles.chip, { borderColor: c.border, backgroundColor: c.card }, tone === t && { backgroundColor: c.brand.primary, borderColor: c.brand.primary }]}
            >
              <Text style={{ color: tone === t ? "#fff" : c.text, fontFamily: FONTS.bold, fontSize: 12 }}>{TONE_LABELS[t]}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <Text style={[styles.subLabel, { color: c.textMuted }]}>Frequência</Text>
        <View style={styles.chipsRow}>
          {[60, 90, 120, 180].map((m) => (
            <TouchableOpacity
              key={m}
              onPress={() => { setFreq(m); save({ notif_frequency_min: m }); }}
              style={[styles.chip, { borderColor: c.border, backgroundColor: c.card }, freq === m && { backgroundColor: c.brand.primary, borderColor: c.brand.primary }]}
            >
              <Text style={{ color: freq === m ? "#fff" : c.text, fontFamily: FONTS.bold, fontSize: 12 }}>{m / 60}h</Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={[styles.section, { color: c.textMuted, marginTop: 24 }]}>APARÊNCIA</Text>
        <Row c={c} icon={mode === "dark" ? "moon" : "sunny"} label={`Tema: ${mode === "dark" ? "Escuro" : "Claro"}`} onPress={toggle} />
        <Row c={c} icon="color-palette" label="Tema de cor" sub="Verde, Azul, Roxo ou Dourado" onPress={() => router.push("/themes" as any)} testID="open-themes" />
        <Row c={c} icon="happy" label="Avatar" sub="Personalize seu personagem" onPress={() => router.push("/avatars" as any)} testID="open-avatars" />

        <Text style={[styles.section, { color: c.textMuted, marginTop: 24 }]}>MINHA CONTA</Text>
        <Row c={c} icon="at" label={`@${user.username}`} sub="Seu código único" />
        <Row c={c} icon="download" label="Exportar dados (CSV)" onPress={exportData} testID="export-csv" />
        <Row c={c} icon="sparkles" label="Ver meu Wrapped semanal" onPress={showWrapped} testID="open-wrapped" />
        <Row c={c} icon="help-circle" label="FAQ & Ajuda" onPress={() => router.push("/faq")} />
        <Row c={c} icon="trash" label="Excluir conta" onPress={deleteAccount} danger testID="delete-account" />

        <Text style={[styles.section, { color: c.textMuted, marginTop: 24 }]}>SOBRE</Text>
        <Row
          c={c}
          icon="information-circle"
          label="HydroQuest"
          sub={`Versão ${Constants.expoConfig?.version || "1.0.0"}`}
        />
        <Row
          c={c}
          icon="document-text"
          label="Termos de uso"
          onPress={() => Linking.openURL("https://hydroquest.app/terms").catch(() => {})}
          testID="open-terms"
        />
        <Row
          c={c}
          icon="lock-closed"
          label="Política de privacidade"
          onPress={() => Linking.openURL("https://hydroquest.app/privacy").catch(() => {})}
          testID="open-privacy"
        />
        <Row
          c={c}
          icon="star"
          label="Avaliar o app"
          onPress={() => {
            const url = Platform.OS === "ios"
              ? "https://apps.apple.com/app/idXXXXXXXX"
              : "https://play.google.com/store/apps/details?id=app.hydroquest";
            Linking.openURL(url).catch(() => {});
          }}
          testID="rate-app"
        />
        <Row
          c={c}
          icon="mail"
          label="Contato / Suporte"
          sub="suporte@hydroquest.app"
          onPress={() => Linking.openURL("mailto:suporte@hydroquest.app").catch(() => {})}
          testID="open-support"
        />
      </ScrollView>
    </SafeAreaView>
  );
}

function Row({ c, icon, label, sub, right, onPress, danger, testID }: any) {
  return (
    <TouchableOpacity disabled={!onPress} onPress={onPress} testID={testID} style={[styles.row, { backgroundColor: c.card, borderColor: c.border }]}>
      <Ionicons name={icon} size={22} color={danger ? c.brand.coral : c.brand.cyan} />
      <View style={{ flex: 1 }}>
        <Text style={[styles.rowLabel, { color: danger ? c.brand.coral : c.text }]}>{label}</Text>
        {sub ? <Text style={[styles.rowSub, { color: c.textMuted }]}>{sub}</Text> : null}
      </View>
      {right ? right : onPress ? <Ionicons name="chevron-forward" size={20} color={c.textMuted} /> : null}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", padding: 16, borderBottomWidth: 1, gap: 12 },
  title: { fontFamily: FONTS.black, fontSize: 20 },
  section: { fontFamily: FONTS.black, fontSize: 11, letterSpacing: 1.5, marginBottom: 8 },
  row: { flexDirection: "row", alignItems: "center", padding: 14, borderRadius: 14, borderWidth: 1, marginBottom: 8, gap: 12 },
  rowLabel: { fontFamily: FONTS.bold, fontSize: 15 },
  rowSub: { fontFamily: FONTS.regular, fontSize: 12, marginTop: 2 },
  subLabel: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 1, marginVertical: 8 },
  chipsRow: { flexDirection: "row", gap: 8, flexWrap: "wrap", marginBottom: 8 },
  chip: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 999, borderWidth: 1 },
});
