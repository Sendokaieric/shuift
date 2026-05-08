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
import { AuthProvider, useAuth } from "../src/AuthContext";
import { ThemeProvider, useTheme } from "../src/ThemeContext";
import { RewardsProvider } from "../src/RewardsContext";
import { wsClient } from "../src/ws";
import { registerForPushNotifications } from "../src/push";

function WSAndPushBoot() {
  const { user } = useAuth();
  useEffect(() => {
    if (user) {
      wsClient.connect();
      registerForPushNotifications().catch(() => {});
    } else {
      wsClient.disconnect();
    }
  }, [user]);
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
    </View>
  );
}

export default function RootLayout() {
  // Load fonts in background — don't block UI rendering
  useFonts({
    Nunito_400Regular,
    Nunito_600SemiBold,
    Nunito_700Bold,
    Nunito_900Black,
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
