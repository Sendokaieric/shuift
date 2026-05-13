import React from "react";
import { Stack } from "expo-router";
import {
  useFonts,
  Nunito_400Regular,
  Nunito_600SemiBold,
  Nunito_700Bold,
  Nunito_900Black,
} from "@expo-google-fonts/nunito";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { StatusBar } from "expo-status-bar";
import { View, ActivityIndicator, StyleSheet } from "react-native";
import { useEffect } from "react";
import { Ionicons } from "@expo/vector-icons";
import { AuthProvider, useAuth } from "../src/AuthContext";
import { ThemeProvider, useTheme } from "../src/ThemeContext";
import { RewardsProvider } from "../src/RewardsContext";
import { wsClient } from "../src/ws";
import { registerForPushNotifications } from "../src/push";
import OfflineBanner from "../src/components/OfflineBanner";

function WSAndPushBoot() {
  const { user } = useAuth();
  const { setColorTheme } = useTheme();
  useEffect(() => {
    if (user) {
      wsClient.connect();
      registerForPushNotifications().catch(() => {});
      // Apply persisted color theme from server
      if (user.color_theme && (user.color_theme === "green" || user.color_theme === "blue" || user.color_theme === "purple" || user.color_theme === "gold")) {
        setColorTheme(user.color_theme);
      }
    } else {
      wsClient.disconnect();
    }
  }, [user, setColorTheme]);
  return null;
}

function RootStack() {
  const { c, mode } = useTheme();
  return (
    <View style={[styles.root, { backgroundColor: c.bg }]}>
      <StatusBar style={mode === "dark" ? "light" : "dark"} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: c.bg },
          animation: "slide_from_right",
        }}
      />
      <OfflineBanner />
    </View>
  );
}

export default function RootLayout() {
  // Load fonts in background — don't block UI rendering.
  // We explicitly load Ionicons.font here because some Android devices
  // (especially Expo Go on Samsung One UI) fail to lazy-load the icon
  // font, leaving icons invisible across the whole app.
  useFonts({
    Nunito_400Regular,
    Nunito_600SemiBold,
    Nunito_700Bold,
    Nunito_900Black,
    ...Ionicons.font,
  });

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider>
        <AuthProvider>
          <RewardsProvider>
            <WSAndPushBoot />
            <RootStack />
          </RewardsProvider>
        </AuthProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
