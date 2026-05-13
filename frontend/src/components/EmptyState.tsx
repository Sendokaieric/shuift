import React from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { useTheme } from "../ThemeContext";
import { FONTS } from "../theme";

type Props = {
  emoji?: string;
  title: string;
  message: string;
  ctaLabel?: string;
  onCta?: () => void;
  testID?: string;
};

export default function EmptyState({ emoji = "\ud83d\udca7", title, message, ctaLabel, onCta, testID }: Props) {
  const { c } = useTheme();
  return (
    <View style={styles.wrap} testID={testID}>
      <Text style={styles.emoji}>{emoji}</Text>
      <Text style={[styles.title, { color: c.text }]}>{title}</Text>
      <Text style={[styles.msg, { color: c.textMuted }]}>{message}</Text>
      {ctaLabel && onCta ? (
        <TouchableOpacity onPress={onCta} style={[styles.cta, { backgroundColor: c.brand.primary }]} testID={testID ? `${testID}-cta` : undefined}>
          <Text style={styles.ctaText}>{ctaLabel}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: "center", paddingHorizontal: 24, paddingVertical: 36 },
  emoji: { fontSize: 64, marginBottom: 12 },
  title: { fontFamily: FONTS.black, fontSize: 18, textAlign: "center", marginBottom: 6 },
  msg: { fontFamily: FONTS.semibold, fontSize: 13, textAlign: "center", lineHeight: 18 },
  cta: { marginTop: 18, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 999 },
  ctaText: { color: "#fff", fontFamily: FONTS.black, fontSize: 14 },
});
