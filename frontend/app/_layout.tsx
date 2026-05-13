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
import {
  Ionicons,
  MaterialCommunityIcons,
  FontAwesome,
  Feather,
  MaterialIcons,
} from "@expo/vector-icons";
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
      if (
        user.color_theme &&
        (user.color_theme === "green" ||
          user.color_theme === "blue" ||
          user.color_theme === "purple" ||
          user.color_theme === "gold")
      ) {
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
  // Pre-load BOTH text fonts and ALL vector-icon font families. We GATE
  // the initial render until fonts are ready because some Android devices
  // (especially Samsung One UI on Expo Go) won't re-render text once a
  // font finishes loading after the first paint, leaving icons invisible.
  const [fontsLoaded, fontError] = useFonts({
    Nunito_400Regular,
    Nunito_600SemiBold,
    Nunito_700Bold,
    Nunito_900Black,
    ...Ionicons.font,
    ...MaterialCommunityIcons.font,
    ...MaterialIcons.font,
    ...FontAwesome.font,
    ...Feather.font,
  });

  if (!fontsLoaded && !fontError) {
    return (
      <View style={[styles.root, styles.center, { backgroundColor: "#0B1220" }]}>
        <ActivityIndicator size="large" color="#00C9B1" />
      </View>
    );
  }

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
  center: { alignItems: "center", justifyContent: "center" },
});
