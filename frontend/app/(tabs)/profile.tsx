import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  Pressable,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { useAuth } from "../../src/AuthContext";
import { useTheme } from "../../src/ThemeContext";
import { api } from "../../src/api";
import { FONTS } from "../../src/theme";
import { ACTIVITY_LEVELS, levelName, type User } from "../../src/types";
import GradientButton from "../../src/components/GradientButton";
import WaterDropAvatar from "../../src/components/WaterDropAvatar";

export default function Profile() {
  const { c, mode, toggle } = useTheme();
  const { user, signOut, setUser } = useAuth();
  const router = useRouter();
  const [editOpen, setEditOpen] = useState(false);
  const [name, setName] = useState(user?.name || "");
  const [weight, setWeight] = useState(String(user?.weight_kg || ""));
  const [activity, setActivity] = useState(user?.activity_level || "moderate");
  const [saving, setSaving] = useState(false);

  if (!user) return null;
  const lvl = levelName(user.level);

  const handleSave = async () => {
    setSaving(true);
    try {
      const updated = await api<User>("/users/me", {
        method: "PUT",
        body: {
          name: name.trim() || undefined,
          weight_kg: weight ? parseFloat(weight) : undefined,
          activity_level: activity,
        },
      });
      setUser(updated);
      setEditOpen(false);
    } catch (e) {
      // ignore
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await signOut();
    router.replace("/login");
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: c.bg }]} testID="profile-screen">
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        {/* Hero */}
        <LinearGradient
          colors={[c.brand.primary, c.brand.cyan]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.hero}
        >
          <WaterDropAvatar size={100} percent={75} />
          <Text style={styles.heroName} testID="profile-name">{user.name}</Text>
          <Text style={styles.heroUsername} testID="profile-username">@{user.username}</Text>
          <View style={styles.heroLevel}>
            <Text style={styles.heroLevelText}>
              Nível {user.level} — {lvl.name} {lvl.icon}
            </Text>
          </View>
        </LinearGradient>

        {/* Stats Cards */}
        <View style={styles.stats}>
          <View style={[styles.statCard, { backgroundColor: c.card, borderColor: c.border }]}>
            <Text style={styles.statEmoji}>🔥</Text>
            <Text style={[styles.statValue, { color: c.text }]}>{user.current_streak}</Text>
            <Text style={[styles.statLabel, { color: c.textMuted }]}>Streak atual</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: c.card, borderColor: c.border }]}>
            <Text style={styles.statEmoji}>🏆</Text>
            <Text style={[styles.statValue, { color: c.text }]}>{user.longest_streak}</Text>
            <Text style={[styles.statLabel, { color: c.textMuted }]}>Maior streak</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: c.card, borderColor: c.border }]}>
            <Text style={styles.statEmoji}>⭐</Text>
            <Text style={[styles.statValue, { color: c.text }]}>{user.xp_total}</Text>
            <Text style={[styles.statLabel, { color: c.textMuted }]}>XP total</Text>
          </View>
        </View>

        {/* Settings */}
        <Text style={[styles.sectionTitle, { color: c.text }]}>Configurações</Text>

        <TouchableOpacity
          testID="edit-profile-btn"
          onPress={() => setEditOpen(true)}
          style={[styles.row, { backgroundColor: c.card, borderColor: c.border }]}
        >
          <Ionicons name="person-circle-outline" size={24} color={c.brand.cyan} />
          <Text style={[styles.rowText, { color: c.text }]}>Editar perfil</Text>
          <Ionicons name="chevron-forward" size={20} color={c.textMuted} />
        </TouchableOpacity>

        <TouchableOpacity
          testID="toggle-theme-btn"
          onPress={toggle}
          style={[styles.row, { backgroundColor: c.card, borderColor: c.border }]}
        >
          <Ionicons
            name={mode === "dark" ? "moon" : "sunny"}
            size={24}
            color={c.brand.gold}
          />
          <Text style={[styles.rowText, { color: c.text }]}>
            Tema: {mode === "dark" ? "Escuro" : "Claro"}
          </Text>
          <Ionicons name="chevron-forward" size={20} color={c.textMuted} />
        </TouchableOpacity>

        <View style={[styles.row, { backgroundColor: c.card, borderColor: c.border }]}>
          <Ionicons name="water" size={24} color={c.brand.blue} />
          <Text style={[styles.rowText, { color: c.text }]}>Meta diária</Text>
          <Text style={[styles.rowValue, { color: c.brand.cyan }]}>{user.daily_goal_ml}ml</Text>
        </View>

        <View style={[styles.row, { backgroundColor: c.card, borderColor: c.border }]}>
          <Ionicons name="fitness" size={24} color={c.brand.coral} />
          <Text style={[styles.rowText, { color: c.text }]}>Atividade</Text>
          <Text style={[styles.rowValue, { color: c.textMuted }]}>
            {ACTIVITY_LEVELS.find((a) => a.id === user.activity_level)?.label || "—"}
          </Text>
        </View>

        <TouchableOpacity
          testID="open-settings"
          onPress={() => router.push("/settings")}
          style={[styles.row, { backgroundColor: c.card, borderColor: c.border }]}
        >
          <Ionicons name="settings-outline" size={24} color={c.brand.purple} />
          <Text style={[styles.rowText, { color: c.text }]}>Configurações & FAQ</Text>
          <Ionicons name="chevron-forward" size={20} color={c.textMuted} />
        </TouchableOpacity>

        <GradientButton
          testID="logout-btn"
          title="Sair da conta"
          onPress={handleLogout}
          colors={[c.brand.coral, "#DC2626"]}
          style={{ marginTop: 32 }}
        />
      </ScrollView>

      {/* Edit Modal */}
      <Modal visible={editOpen} transparent animationType="slide" onRequestClose={() => setEditOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setEditOpen(false)}>
          <Pressable
            style={[styles.sheet, { backgroundColor: c.card }]}
            onPress={(e) => e.stopPropagation()}
          >
            <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
              <View style={styles.sheetHandle} />
              <Text style={[styles.sheetTitle, { color: c.text }]}>Editar perfil</Text>

              <Text style={[styles.label, { color: c.textMuted }]}>NOME</Text>
              <TextInput
                testID="edit-name"
                value={name}
                onChangeText={setName}
                style={[styles.input, { backgroundColor: c.bg, color: c.text, borderColor: c.border }]}
              />

              <Text style={[styles.label, { color: c.textMuted, marginTop: 12 }]}>PESO (KG)</Text>
              <TextInput
                testID="edit-weight"
                value={weight}
                onChangeText={setWeight}
                keyboardType="numeric"
                style={[styles.input, { backgroundColor: c.bg, color: c.text, borderColor: c.border }]}
              />

              <Text style={[styles.label, { color: c.textMuted, marginTop: 12 }]}>ATIVIDADE</Text>
              <View style={styles.activityChips}>
                {ACTIVITY_LEVELS.map((a) => (
                  <TouchableOpacity
                    key={a.id}
                    onPress={() => setActivity(a.id)}
                    style={[
                      styles.chip,
                      { borderColor: c.border, backgroundColor: c.bg },
                      activity === a.id && { backgroundColor: c.brand.primary, borderColor: c.brand.primary },
                    ]}
                  >
                    <Text style={[styles.chipText, { color: activity === a.id ? "#fff" : c.text }]}>
                      {a.emoji} {a.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <GradientButton
                testID="save-profile"
                title={saving ? "Salvando..." : "Salvar"}
                onPress={handleSave}
                disabled={saving}
                style={{ marginTop: 20 }}
              />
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
  hero: {
    borderRadius: 24,
    padding: 24,
    alignItems: "center",
    shadowColor: "#00C9B1",
    shadowOpacity: 0.3,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
  },
  heroName: { color: "#fff", fontSize: 24, fontFamily: FONTS.black, marginTop: 12 },
  heroUsername: { color: "rgba(255,255,255,0.85)", fontSize: 14, fontFamily: FONTS.semibold, marginTop: 2 },
  heroLevel: {
    backgroundColor: "rgba(255,255,255,0.2)",
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    marginTop: 12,
  },
  heroLevelText: { color: "#fff", fontFamily: FONTS.bold, fontSize: 13 },
  stats: { flexDirection: "row", gap: 10, marginTop: 20 },
  statCard: { flex: 1, borderWidth: 1, borderRadius: 16, padding: 14, alignItems: "center" },
  statEmoji: { fontSize: 22 },
  statValue: { fontSize: 22, fontFamily: FONTS.black, marginTop: 4 },
  statLabel: { fontSize: 11, fontFamily: FONTS.semibold, letterSpacing: 0.5, marginTop: 2, textAlign: "center" },
  sectionTitle: { fontSize: 18, fontFamily: FONTS.bold, marginTop: 32, marginBottom: 12 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 8,
    gap: 12,
  },
  rowText: { flex: 1, fontFamily: FONTS.semibold, fontSize: 15 },
  rowValue: { fontFamily: FONTS.bold, fontSize: 14 },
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
  label: { fontSize: 11, fontFamily: FONTS.bold, letterSpacing: 1.2, marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    fontFamily: FONTS.regular,
  },
  activityChips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 999, borderWidth: 1 },
  chipText: { fontFamily: FONTS.bold, fontSize: 13 },
});
