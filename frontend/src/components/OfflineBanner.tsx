import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import NetInfo, { NetInfoState } from "@react-native-community/netinfo";
import Animated, { useSharedValue, useAnimatedStyle, withTiming } from "react-native-reanimated";
import { FONTS } from "../theme";
import { useTheme } from "../ThemeContext";

let listeners: ((online: boolean) => void)[] = [];
let currentOnline = true;

export function onConnectivityChange(cb: (online: boolean) => void) {
  listeners.push(cb);
  cb(currentOnline);
  return () => {
    listeners = listeners.filter((l) => l !== cb);
  };
}
export function isOnline() {
  return currentOnline;
}

export default function OfflineBanner() {
  const { c } = useTheme();
  const [online, setOnline] = useState(true);
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(-30);

  useEffect(() => {
    const unsub = NetInfo.addEventListener((state: NetInfoState) => {
      const next = !!state.isConnected;
      currentOnline = next;
      setOnline(next);
      listeners.forEach((l) => l(next));
    });
    NetInfo.fetch().then((state) => {
      const next = !!state.isConnected;
      currentOnline = next;
      setOnline(next);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (online) {
      opacity.value = withTiming(0, { duration: 250 });
      translateY.value = withTiming(-30, { duration: 250 });
    } else {
      opacity.value = withTiming(1, { duration: 250 });
      translateY.value = withTiming(0, { duration: 250 });
    }
  }, [online, opacity, translateY]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  if (online) return null;
  return (
    <Animated.View style={[styles.banner, { backgroundColor: c.brand.coral }, animStyle]} pointerEvents="none" testID="offline-banner">
      <Ionicons name="cloud-offline" size={16} color="#fff" />
      <Text style={styles.text}>Você está offline. Salvando localmente...</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  banner: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingTop: 44,
    paddingBottom: 8,
    zIndex: 1000,
  },
  text: { color: "#fff", fontFamily: FONTS.bold, fontSize: 12 },
});
