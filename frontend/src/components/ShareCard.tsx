import React, { useRef } from "react";
import { View, Text, StyleSheet, Platform } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import ViewShot, { captureRef } from "react-native-view-shot";
import * as Sharing from "expo-sharing";
import { FONTS } from "../theme";

type Props = {
  type: "achievement" | "levelup" | "wrapped";
  title: string;
  subtitle?: string;
  bigText: string;
  bigEmoji?: string;
  username?: string;
  level?: number;
  colors?: [string, string];
  shotRef?: React.MutableRefObject<any>;
};

export const ShareCardRef = React.forwardRef<any, Props>(
  ({ title, subtitle, bigText, bigEmoji, username, colors = ["#1D9E75", "#00C9B1"] }, ref) => {
    return (
      <View ref={ref as any} collapsable={false}>
        <LinearGradient
          colors={colors}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.card}
        >
          <Text style={styles.brand}>HydroQuest 💧</Text>
          {bigEmoji ? <Text style={styles.bigEmoji}>{bigEmoji}</Text> : null}
          <Text style={styles.title}>{title}</Text>
          {subtitle ? <Text style={styles.sub}>{subtitle}</Text> : null}
          <View style={styles.bigBox}>
            <Text style={styles.big}>{bigText}</Text>
          </View>
          {username ? <Text style={styles.user}>@{username}</Text> : null}
          <Text style={styles.foot}>Beba água. Suba de nível. 🌊</Text>
        </LinearGradient>
      </View>
    );
  }
);

ShareCardRef.displayName = "ShareCardRef";

export async function captureAndShare(viewRef: React.RefObject<any>, fileName = "hydroquest.png") {
  try {
    const uri = await captureRef(viewRef, { format: "png", quality: 0.9 });
    const ok = await Sharing.isAvailableAsync();
    if (ok) {
      await Sharing.shareAsync(uri, { mimeType: "image/png", dialogTitle: "HydroQuest", UTI: "public.png" });
    } else if (Platform.OS === "web") {
      // fallback for web preview
      const a = document.createElement("a");
      a.href = uri;
      a.download = fileName;
      a.click();
    }
  } catch (e) {
    console.warn("share fail", e);
  }
}

const styles = StyleSheet.create({
  card: {
    width: 320,
    aspectRatio: 9 / 16,
    borderRadius: 24,
    padding: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  brand: { color: "#fff", fontFamily: FONTS.black, fontSize: 18, letterSpacing: 1, position: "absolute", top: 24 },
  bigEmoji: { fontSize: 90, marginBottom: 16 },
  title: { color: "#fff", fontFamily: FONTS.black, fontSize: 26, textAlign: "center", marginBottom: 6 },
  sub: { color: "rgba(255,255,255,0.85)", fontFamily: FONTS.semibold, fontSize: 14, textAlign: "center", marginBottom: 20 },
  bigBox: { marginVertical: 8 },
  big: { color: "#fff", fontFamily: FONTS.black, fontSize: 44, textAlign: "center", letterSpacing: -0.5 },
  user: { color: "rgba(255,255,255,0.95)", fontFamily: FONTS.bold, fontSize: 14, marginTop: 16 },
  foot: { color: "rgba(255,255,255,0.85)", fontFamily: FONTS.regular, fontSize: 12, position: "absolute", bottom: 24 },
});
