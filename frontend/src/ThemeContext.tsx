import React, { createContext, useContext, useState, useEffect, useMemo } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { COLORS, ThemeMode } from "./theme";

export type ColorTheme = "green" | "blue" | "purple" | "gold";

const COLOR_THEME_PRIMARY: Record<ColorTheme, string> = {
  green: "#1D9E75",
  blue: "#3B82F6",
  purple: "#A855F7",
  gold: "#F59E0B",
};

const COLOR_THEME_CYAN: Record<ColorTheme, string> = {
  green: "#00C9B1",
  blue: "#22D3EE",
  purple: "#C084FC",
  gold: "#FBBF24",
};

type ThemeContextType = {
  mode: ThemeMode;
  setMode: (m: ThemeMode) => void;
  toggle: () => void;
  colorTheme: ColorTheme;
  setColorTheme: (t: ColorTheme) => void;
  c: typeof COLORS.dark & { brand: typeof COLORS.brand };
};

const ThemeContext = createContext<ThemeContextType | null>(null);
const KEY_MODE = "hydroquest_theme";
const KEY_COLOR = "hydroquest_color_theme";

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>("dark");
  const [colorTheme, setColorThemeState] = useState<ColorTheme>("green");

  useEffect(() => {
    AsyncStorage.getItem(KEY_MODE).then((v) => {
      if (v === "dark" || v === "light") setModeState(v);
    });
    AsyncStorage.getItem(KEY_COLOR).then((v) => {
      if (v === "green" || v === "blue" || v === "purple" || v === "gold") {
        setColorThemeState(v as ColorTheme);
      }
    });
  }, []);

  const setMode = (m: ThemeMode) => {
    setModeState(m);
    AsyncStorage.setItem(KEY_MODE, m);
  };
  const setColorTheme = (t: ColorTheme) => {
    setColorThemeState(t);
    AsyncStorage.setItem(KEY_COLOR, t);
  };
  const toggle = () => setMode(mode === "dark" ? "light" : "dark");

  const c = useMemo(() => {
    const brand = {
      ...COLORS.brand,
      primary: COLOR_THEME_PRIMARY[colorTheme],
      cyan: COLOR_THEME_CYAN[colorTheme],
    };
    return { ...COLORS[mode], brand };
  }, [mode, colorTheme]);

  return (
    <ThemeContext.Provider value={{ mode, setMode, toggle, colorTheme, setColorTheme, c }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside ThemeProvider");
  return ctx;
}
