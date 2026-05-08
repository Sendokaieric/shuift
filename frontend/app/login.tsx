import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
  ScrollView,
} from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../src/AuthContext";
import { useTheme } from "../src/ThemeContext";
import GradientButton from "../src/components/GradientButton";
import AnimatedLogo from "../src/components/AnimatedLogo";
import BubblesBackground from "../src/components/BubblesBackground";
import { FONTS } from "../src/theme";

export default function Login() {
  const { c } = useTheme();
  const { signIn } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    setError("");
    if (!email.trim() || !password) {
      setError("Preencha e-mail e senha");
      return;
    }
    setLoading(true);
    try {
      await signIn(email.trim(), password);
      router.replace("/");
    } catch (e: any) {
      setError(e.message || "Erro ao entrar");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: c.bg }]} testID="login-screen">
      <BubblesBackground />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.logoWrap}>
            <AnimatedLogo size={90} />
          </View>
          <Text style={[styles.title, { color: c.text }]}>HydroQuest</Text>
          <Text style={[styles.subtitle, { color: c.textMuted }]}>
            Beba água. Suba de nível. 💧
          </Text>

          <View style={styles.form}>
            <Text style={[styles.label, { color: c.textMuted }]}>E-MAIL</Text>
            <TextInput
              testID="login-email-input"
              style={[styles.input, { backgroundColor: c.card, color: c.text, borderColor: c.border }]}
              placeholder="seu@email.com"
              placeholderTextColor={c.textMuted}
              autoCapitalize="none"
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
              autoComplete="email"
            />

            <Text style={[styles.label, { color: c.textMuted, marginTop: 16 }]}>SENHA</Text>
            <TextInput
              testID="login-password-input"
              style={[styles.input, { backgroundColor: c.card, color: c.text, borderColor: c.border }]}
              placeholder="••••••••"
              placeholderTextColor={c.textMuted}
              secureTextEntry
              value={password}
              onChangeText={setPassword}
            />

            {error ? (
              <Text testID="login-error" style={styles.error}>
                {error}
              </Text>
            ) : null}

            <GradientButton
              testID="login-submit"
              title={loading ? "Entrando..." : "Entrar"}
              onPress={handleLogin}
              disabled={loading}
              style={{ marginTop: 24 }}
            />

            <TouchableOpacity
              testID="goto-register"
              onPress={() => router.push("/register")}
              style={styles.footerBtn}
            >
              <Text style={[styles.footerText, { color: c.textMuted }]}>
                Novo por aqui?{" "}
                <Text style={{ color: c.brand.cyan, fontFamily: FONTS.bold }}>Criar conta</Text>
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  container: { padding: 24, flexGrow: 1, justifyContent: "center" },
  logoWrap: { alignItems: "center", marginBottom: 24 },
  title: {
    fontSize: 38,
    fontFamily: FONTS.black,
    textAlign: "center",
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 16,
    fontFamily: FONTS.regular,
    textAlign: "center",
    marginTop: 8,
    marginBottom: 40,
  },
  form: { width: "100%" },
  label: {
    fontSize: 11,
    fontFamily: FONTS.bold,
    letterSpacing: 1.2,
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    fontFamily: FONTS.regular,
  },
  error: {
    color: "#F43F5E",
    fontFamily: FONTS.semibold,
    marginTop: 12,
    textAlign: "center",
  },
  footerBtn: { marginTop: 20, alignItems: "center", padding: 12 },
  footerText: { fontSize: 14, fontFamily: FONTS.regular },
});
