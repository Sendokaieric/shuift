import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme } from "../../src/ThemeContext";
import { useAuth } from "../../src/AuthContext";
import { api } from "../../src/api";
import GradientButton from "../../src/components/GradientButton";
import { FONTS } from "../../src/theme";
import { ACTIVITY_LEVELS, calcGoal, type User } from "../../src/types";

const HOURS = Array.from({ length: 24 }, (_, i) => `${String(i).padStart(2, "0")}:00`);

function TimePicker({
  value,
  onChange,
  testID,
}: {
  value: string;
  onChange: (v: string) => void;
  testID?: string;
}) {
  const { c } = useTheme();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.timeScroll}
      testID={testID}
    >
      {HOURS.map((h) => (
        <TouchableOpacity
          key={h}
          onPress={() => onChange(h)}
          style={[
            styles.timeChip,
            { borderColor: c.border, backgroundColor: c.card },
            value === h && { backgroundColor: c.brand.primary, borderColor: c.brand.primary },
          ]}
        >
          <Text
            style={[
              styles.timeChipText,
              { color: c.text },
              value === h && { color: "#fff" },
            ]}
          >
            {h}
          </Text>
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
}

export default function ProfileSetup() {
  const { c } = useTheme();
  const { setUser, user } = useAuth();
  const router = useRouter();

  const [weight, setWeight] = useState<string>("70");
  const [activity, setActivity] = useState<string>("moderate");
  const [wake, setWake] = useState("07:00");
  const [sleep, setSleep] = useState("23:00");
  const [city, setCity] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const weightNum = parseFloat(weight) || 0;
  const goal = useMemo(() => (weightNum > 0 ? calcGoal(weightNum, activity) : 0), [weightNum, activity]);

  const submit = async () => {
    setError("");
    if (!weightNum || weightNum < 30 || weightNum > 250) {
      setError("Peso entre 30 e 250 kg");
      return;
    }
    setLoading(true);
    try {
      const updated = await api<User>("/users/onboarding", {
        method: "POST",
        body: {
          weight_kg: weightNum,
          activity_level: activity,
          wake_time: wake,
          sleep_time: sleep,
          city: city.trim() || null,
        },
      });
      setUser(updated);
      router.replace("/onboarding/ready");
    } catch (e: any) {
      setError(e.message || "Erro ao salvar");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: c.bg }]} testID="onboarding-profile">
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Text style={[styles.heading, { color: c.text }]}>Conte sobre você</Text>
          <Text style={[styles.subheading, { color: c.textMuted }]}>
            Vamos calcular sua meta ideal de hidratação 💧
          </Text>

          {/* Goal Preview */}
          <LinearGradient
            colors={[c.brand.primary, c.brand.cyan]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.goalBanner}
          >
            <Text style={styles.goalLabel}>Sua meta diária</Text>
            <Text style={styles.goalValue}>
              {goal > 0 ? `${(goal / 1000).toFixed(2).replace(".", ",")}L` : "—"}
            </Text>
            <Text style={styles.goalHint}>
              {goal > 0 ? `${goal}ml por dia` : "Preencha seu peso"}
            </Text>
          </LinearGradient>

          {/* Weight */}
          <Text style={[styles.label, { color: c.textMuted }]}>PESO (KG)</Text>
          <TextInput
            testID="onboarding-weight"
            keyboardType="numeric"
            value={weight}
            onChangeText={setWeight}
            placeholder="Ex: 70"
            placeholderTextColor={c.textMuted}
            style={[styles.input, { backgroundColor: c.card, color: c.text, borderColor: c.border }]}
          />

          {/* Activity */}
          <Text style={[styles.label, { color: c.textMuted, marginTop: 24 }]}>NÍVEL DE ATIVIDADE</Text>
          <View style={styles.activityGrid}>
            {ACTIVITY_LEVELS.map((a) => (
              <TouchableOpacity
                key={a.id}
                testID={`activity-${a.id}`}
                onPress={() => setActivity(a.id)}
                style={[
                  styles.activityCard,
                  { backgroundColor: c.card, borderColor: c.border },
                  activity === a.id && { borderColor: c.brand.cyan, borderWidth: 2 },
                ]}
              >
                <Text style={styles.activityEmoji}>{a.emoji}</Text>
                <Text style={[styles.activityLabel, { color: c.text }]}>{a.label}</Text>
                <Text style={[styles.activityDesc, { color: c.textMuted }]} numberOfLines={2}>
                  {a.desc}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Wake time */}
          <Text style={[styles.label, { color: c.textMuted, marginTop: 24 }]}>HORÁRIO DE ACORDAR</Text>
          <TimePicker value={wake} onChange={setWake} testID="time-wake" />

          {/* Sleep time */}
          <Text style={[styles.label, { color: c.textMuted, marginTop: 16 }]}>HORÁRIO DE DORMIR</Text>
          <TimePicker value={sleep} onChange={setSleep} testID="time-sleep" />

          {/* City */}
          <Text style={[styles.label, { color: c.textMuted, marginTop: 24 }]}>CIDADE (OPCIONAL)</Text>
          <TextInput
            testID="onboarding-city"
            value={city}
            onChangeText={setCity}
            placeholder="Sua cidade"
            placeholderTextColor={c.textMuted}
            style={[styles.input, { backgroundColor: c.card, color: c.text, borderColor: c.border }]}
          />

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <GradientButton
            testID="onboarding-continue"
            title={loading ? "Salvando..." : "Continuar  →"}
            onPress={submit}
            disabled={loading}
            style={{ marginTop: 32 }}
          />

          <View style={styles.dots}>
            <View style={[styles.dot, { backgroundColor: c.border }]} />
            <View style={[styles.dot, styles.dotActive, { backgroundColor: c.brand.cyan }]} />
            <View style={[styles.dot, { backgroundColor: c.border }]} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  container: { padding: 24, paddingBottom: 48 },
  heading: { fontSize: 28, fontFamily: FONTS.black, letterSpacing: -0.3 },
  subheading: { fontSize: 15, fontFamily: FONTS.regular, marginTop: 6, marginBottom: 24 },
  goalBanner: {
    borderRadius: 20,
    padding: 24,
    alignItems: "center",
    marginBottom: 24,
    shadowColor: "#00C9B1",
    shadowOpacity: 0.3,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
  },
  goalLabel: {
    color: "rgba(255,255,255,0.85)",
    fontFamily: FONTS.semibold,
    fontSize: 13,
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  goalValue: { color: "#fff", fontFamily: FONTS.black, fontSize: 48, marginVertical: 4 },
  goalHint: { color: "rgba(255,255,255,0.85)", fontFamily: FONTS.semibold, fontSize: 14 },
  label: { fontSize: 11, fontFamily: FONTS.bold, letterSpacing: 1.2, marginBottom: 8 },
  input: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    fontFamily: FONTS.regular,
  },
  activityGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  activityCard: {
    width: "48%",
    flexBasis: "48%",
    flexGrow: 1,
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    minHeight: 120,
  },
  activityEmoji: { fontSize: 28 },
  activityLabel: { fontSize: 16, fontFamily: FONTS.bold, marginTop: 8 },
  activityDesc: { fontSize: 12, fontFamily: FONTS.regular, marginTop: 2 },
  timeScroll: { marginHorizontal: -24, paddingHorizontal: 24 },
  timeChip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    marginRight: 8,
  },
  timeChipText: { fontFamily: FONTS.semibold, fontSize: 14 },
  error: { color: "#F43F5E", fontFamily: FONTS.semibold, marginTop: 12, textAlign: "center" },
  dots: { flexDirection: "row", justifyContent: "center", marginTop: 24, gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  dotActive: { width: 24 },
});
