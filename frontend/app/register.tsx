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

export default function Register() {
  const { c } = useTheme();
  const { signUp } = useAuth();
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    setError("");
    if (!name.trim() || name.trim().length < 2) {
      setError("Digite seu nome");
      return;
    }
    if (!email.trim() || !email.includes("@")) {
      setError("E-mail inválido");
      return;
    }
    if (password.length < 6) {
      setError("Senha precisa ter no mínimo 6 caracteres");
      return;
    }
    setLoading(true);
    try {
      await signUp(email.trim(), password, name.trim());
      router.replace("/onboarding/welcome");
    } catch (e: any) {
      setError(e.message || "Erro ao cadastrar");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: c.bg }]} testID="register-screen">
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
            <AnimatedLogo size={70} />
          </View>
          <Text style={[styles.title, { color: c.text }]}>Crie sua conta</Text>
          <Text style={[styles.subtitle, { color: c.textMuted }]}>Comece sua jornada hoje 🌊</Text>

          <View style={styles.form}>
            <Text style={[styles.label, { color: c.textMuted }]}>NOME</Text>
            <TextInput
              testID="register-name-input"
              style={[styles.input, { backgroundColor: c.card, color: c.text, borderColor: c.border }]}
              placeholder="Como devemos te chamar?"
              placeholderTextColor={c.textMuted}
              value={name}
              onChangeText={setName}
            />

            <Text style={[styles.label, { color: c.textMuted, marginTop: 16 }]}>E-MAIL</Text>
            <TextInput
              testID="register-email-input"
              style={[styles.input, { backgroundColor: c.card, color: c.text, borderColor: c.border }]}
              placeholder="seu@email.com"
              placeholderTextColor={c.textMuted}
              autoCapitalize="none"
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
            />

            <Text style={[styles.label, { color: c.textMuted, marginTop: 16 }]}>SENHA</Text>
            <TextInput
              testID="register-password-input"
              style={[styles.input, { backgroundColor: c.card, color: c.text, borderColor: c.border }]}
              placeholder="Mínimo 6 caracteres"
              placeholderTextColor={c.textMuted}
              secureTextEntry
              value={password}
              onChangeText={setPassword}
            />

            {error ? (
              <Text testID="register-error" style={styles.error}>
                {error}
              </Text>
            ) : null}

            <GradientButton
              testID="register-submit"
              title={loading ? "Criando..." : "Criar conta"}
              onPress={handleSubmit}
              disabled={loading}
              style={{ marginTop: 24 }}
            />

            <TouchableOpacity
              testID="goto-login"
              onPress={() => router.replace("/login")}
              style={styles.footerBtn}
            >
              <Text style={[styles.footerText, { color: c.textMuted }]}>
                Já tem conta?{" "}
                <Text style={{ color: c.brand.cyan, fontFamily: FONTS.bold }}>Entrar</Text>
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
  logoWrap: { alignItems: "center", marginBottom: 16 },
  title: {
    fontSize: 30,
    fontFamily: FONTS.black,
    textAlign: "center",
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 15,
    fontFamily: FONTS.regular,
    textAlign: "center",
    marginTop: 6,
    marginBottom: 32,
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
