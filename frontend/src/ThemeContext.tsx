import React, { createContext, useContext, useState, useEffect, useMemo } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { COLORS, ThemeMode } from "./theme";

type ThemeContextType = {
  mode: ThemeMode;
  setMode: (m: ThemeMode) => void;
  toggle: () => void;
  c: typeof COLORS.dark & { brand: typeof COLORS.brand };
};

const ThemeContext = createContext<ThemeContextType | null>(null);
const KEY = "hydroquest_theme";

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>("dark");

  useEffect(() => {
    AsyncStorage.getItem(KEY).then((v) => {
      if (v === "dark" || v === "light") setModeState(v);
    });
  }, []);

  const setMode = (m: ThemeMode) => {
    setModeState(m);
    AsyncStorage.setItem(KEY, m);
  };

  const toggle = () => setMode(mode === "dark" ? "light" : "dark");

  const c = useMemo(() => ({ ...COLORS[mode], brand: COLORS.brand }), [mode]);

  return <ThemeContext.Provider value={{ mode, setMode, toggle, c }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside ThemeProvider");
  return ctx;
}
