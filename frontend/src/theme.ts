import { Platform } from "react-native";

export const COLORS = {
  dark: {
    bg: "#0F172A",
    card: "#1E293B",
    border: "#334155",
    text: "#F8FAFC",
    textMuted: "#94A3B8",
  },
  light: {
    bg: "#F0FDF9",
    card: "#FFFFFF",
    border: "#E2E8F0",
    text: "#0F172A",
    textMuted: "#475569",
  },
  brand: {
    primary: "#1D9E75",
    cyan: "#00C9B1",
    blue: "#1A56DB",
    purple: "#7C3AED",
    gold: "#F59E0B",
    coral: "#F43F5E",
  },
  ringGradient: ["#F43F5E", "#F59E0B", "#1D9E75", "#00C9B1"],
};

export const SPACING = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 };

export const RADIUS = { sm: 8, md: 12, lg: 16, xl: 24, pill: 999 };

export const FONTS = {
  regular: "Nunito_400Regular",
  semibold: "Nunito_600SemiBold",
  bold: "Nunito_700Bold",
  black: "Nunito_900Black",
};

export type ThemeMode = "dark" | "light";

export const getTheme = (mode: ThemeMode) => ({
  ...COLORS[mode],
  brand: COLORS.brand,
});

export const isWeb = Platform.OS === "web";
