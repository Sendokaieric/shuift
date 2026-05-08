import React, { useEffect } from "react";
import { View, ActivityIndicator, StyleSheet } from "react-native";
import { useRouter } from "expo-router";
import { useAuth } from "../src/AuthContext";
import { useTheme } from "../src/ThemeContext";

export default function Index() {
  const { user } = useAuth();
  const { c } = useTheme();
  const router = useRouter();

  useEffect(() => {
    if (user === undefined) return;
    if (user === null) {
      router.replace("/login");
    } else if (!user.onboarded) {
      router.replace("/onboarding/welcome");
    } else {
      router.replace("/(tabs)/home");
    }
  }, [user, router]);

  return (
    <View style={[styles.container, { backgroundColor: c.bg }]}>
      <ActivityIndicator size="large" color={c.brand.cyan} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: "center", justifyContent: "center" },
});
