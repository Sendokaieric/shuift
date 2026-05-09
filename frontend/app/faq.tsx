import React, { useState } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useTheme } from "../src/ThemeContext";
import { FONTS } from "../src/theme";

const FAQS = [
  {
    q: "Como funciona o XP?",
    a: "Você ganha 5 XP por registro de água, +20 XP ao bater 50% da meta diária e +50 XP ao bater 100%. Missões e conquistas dão XP extra. Cada nível precisa de mais XP para subir.",
  },
  {
    q: "Como funcionam as ligas?",
    a: "Toda semana você é colocado em um grupo de 8 jogadores. Os 3 primeiros sobem de liga, os 3 últimos descem. As ligas vão de Bronze 🥉 até Lendária 🏆.",
  },
  {
    q: "Como adiciono amigos?",
    a: "Vá na aba Amigos → '+ Adicionar' → busque pelo @username do amigo ou compartilhe seu próprio código (QR + link).",
  },
  {
    q: "Como funciona o streak?",
    a: "Streak é a sequência de dias seguidos batendo a meta diária. Se um dia você não bater a meta, o streak zera. O maior streak fica salvo no seu perfil!",
  },
  {
    q: "Como funcionam os duelos?",
    a: "Desafie um amigo para um duelo de 24h ou 48h. Quem beber mais água vence e ganha +150 XP. Você pode acompanhar o placar em tempo real na tela de Amigos.",
  },
  {
    q: "Como funcionam as missões?",
    a: "Você recebe 5-6 missões diárias automaticamente, mais 2 missões semanais. Cada missão completa dá XP. Missões especiais são permanentes (1 vez por conta).",
  },
  {
    q: "Como o app calcula minha meta?",
    a: "A meta é calculada como: peso × 35ml × fator de atividade. Sedentário ×1.0, Moderado ×1.1, Ativo ×1.2, Atleta ×1.35. Você pode editar isso no perfil.",
  },
];

export default function FAQ() {
  const { c } = useTheme();
  const router = useRouter();
  const [open, setOpen] = useState<number | null>(null);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: c.bg }]} testID="faq-screen">
      <View style={[styles.header, { borderColor: c.border }]}>
        <TouchableOpacity onPress={() => router.back()}><Ionicons name="chevron-back" size={28} color={c.text} /></TouchableOpacity>
        <Text style={[styles.title, { color: c.text }]}>FAQ & Ajuda</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16 }}>
        {FAQS.map((f, i) => (
          <TouchableOpacity
            key={i}
            testID={`faq-${i}`}
            onPress={() => setOpen(open === i ? null : i)}
            style={[styles.card, { backgroundColor: c.card, borderColor: c.border }]}
          >
            <View style={styles.qRow}>
              <Text style={[styles.q, { color: c.text }]}>{f.q}</Text>
              <Ionicons name={open === i ? "chevron-up" : "chevron-down"} size={20} color={c.textMuted} />
            </View>
            {open === i ? <Text style={[styles.a, { color: c.textMuted }]}>{f.a}</Text> : null}
          </TouchableOpacity>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", padding: 16, borderBottomWidth: 1, gap: 12 },
  title: { fontFamily: FONTS.black, fontSize: 20 },
  card: { padding: 16, borderRadius: 14, borderWidth: 1, marginBottom: 8 },
  qRow: { flexDirection: "row", alignItems: "center" },
  q: { flex: 1, fontFamily: FONTS.bold, fontSize: 14 },
  a: { fontFamily: FONTS.regular, fontSize: 13, marginTop: 8, lineHeight: 20 },
});
