import React, { createContext, useContext, useState, useCallback, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { api } from "./api";
import type { Achievement } from "./types";
import AchievementUnlockModal from "./components/AchievementUnlockModal";
import LevelUpModal from "./components/LevelUpModal";
import WrappedModal from "./components/WrappedModal";

type Ctx = {
  queueAchievement: (a: Achievement) => void;
  queueLevelUp: (level: number) => void;
  fetchPendingAchievements: () => Promise<void>;
  showWrapped: () => void;
};

const RewardsContext = createContext<Ctx | null>(null);
const WRAPPED_KEY = "hydroquest_wrapped_seen_week";

export function RewardsProvider({ children }: { children: React.ReactNode }) {
  const [achQueue, setAchQueue] = useState<Achievement[]>([]);
  const [levelUp, setLevelUp] = useState<number | null>(null);
  const [wrappedOpen, setWrappedOpen] = useState(false);

  const queueAchievement = useCallback((a: Achievement) => setAchQueue((p) => [...p, a]), []);
  const queueLevelUp = useCallback((level: number) => setLevelUp(level), []);
  const showWrapped = useCallback(() => setWrappedOpen(true), []);

  const fetchPendingAchievements = useCallback(async () => {
    try {
      const res = await api<{ pending: Achievement[] }>("/achievements/pending");
      if (res.pending && res.pending.length > 0) {
        setAchQueue((prev) => [...prev, ...res.pending]);
        await api("/achievements/seen", { method: "POST" }).catch(() => {});
      }
    } catch {}
  }, []);

  // Auto-show Wrapped on Mondays (first session of the week)
  useEffect(() => {
    (async () => {
      const today = new Date();
      if (today.getDay() !== 1) return; // 1 = Monday
      const weekKey = `${today.getFullYear()}-${today.getMonth()}-${Math.floor(today.getDate() / 7)}`;
      const seen = await AsyncStorage.getItem(WRAPPED_KEY);
      if (seen === weekKey) return;
      // Wait briefly so app loads
      setTimeout(() => {
        setWrappedOpen(true);
        AsyncStorage.setItem(WRAPPED_KEY, weekKey);
      }, 1500);
    })();
  }, []);

  const closeAch = () => setAchQueue((prev) => prev.slice(1));
  const closeLevel = () => setLevelUp(null);

  const showLevel = levelUp !== null;
  const currentAch = !showLevel && achQueue.length > 0 ? achQueue[0] : null;

  return (
    <RewardsContext.Provider value={{ queueAchievement, queueLevelUp, fetchPendingAchievements, showWrapped }}>
      {children}
      <LevelUpModal newLevel={levelUp} onClose={closeLevel} />
      <AchievementUnlockModal achievement={currentAch} onClose={closeAch} />
      <WrappedModal open={wrappedOpen} onClose={() => setWrappedOpen(false)} />
    </RewardsContext.Provider>
  );
}

export function useRewards() {
  const ctx = useContext(RewardsContext);
  if (!ctx) throw new Error("useRewards must be used inside RewardsProvider");
  return ctx;
}
