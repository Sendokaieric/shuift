import React, { useState } from "react";
import { View, Text, StyleSheet, Modal, Pressable, TextInput, TouchableOpacity, Alert } from "react-native";
import { useTheme } from "../ThemeContext";
import { api } from "../api";
import { FONTS } from "../theme";

export default function JoinGroupModal({ open, onClose, onJoined }: { open: boolean; onClose: () => void; onJoined: () => void }) {
  const { c } = useTheme();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!code.trim()) return;
    setBusy(true);
    try {
      await api("/groups/join", { method: "POST", body: { invite_code: code.trim().toUpperCase() } });
      Alert.alert("\u2713", "Você entrou no grupo!");
      setCode("");
      onJoined();
      onClose();
    } catch (e: any) {
      Alert.alert("Ops", e.message || "Erro");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={[styles.sheet, { backgroundColor: c.card }]} onPress={(e) => e.stopPropagation()}>
          <View style={styles.handle} />
          <Text style={[styles.title, { color: c.text }]}>Entrar em um grupo</Text>
          <Text style={[styles.label, { color: c.textMuted }]}>CÓDIGO DE CONVITE</Text>
          <TextInput
            testID="join-code"
            value={code}
            onChangeText={(t) => setCode(t.toUpperCase())}
            placeholder="HYDRO42"
            placeholderTextColor={c.textMuted}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={12}
            style={[styles.input, { backgroundColor: c.bg, color: c.text, borderColor: c.border }]}
          />
          <TouchableOpacity
            testID="join-submit"
            disabled={busy}
            onPress={submit}
            style={[styles.cta, { backgroundColor: c.brand.primary, opacity: busy ? 0.6 : 1 }]}
          >
            <Text style={styles.ctaText}>Entrar</Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  sheet: { padding: 24, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingBottom: 40 },
  handle: { width: 40, height: 4, backgroundColor: "#94A3B8", borderRadius: 2, alignSelf: "center", marginBottom: 16 },
  title: { fontSize: 22, fontFamily: FONTS.black, marginBottom: 16 },
  label: { fontSize: 11, fontFamily: FONTS.bold, letterSpacing: 1.2, marginBottom: 8 },
  input: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14, fontSize: 18, fontFamily: FONTS.bold, letterSpacing: 2, textAlign: "center" },
  cta: { padding: 16, borderRadius: 14, alignItems: "center", marginTop: 16 },
  ctaText: { color: "#fff", fontFamily: FONTS.black, fontSize: 16 },
});
