import React, { createContext, useContext, useState, useCallback } from "react";
import { api } from "./api";
import type { Achievement } from "./types";
import AchievementUnlockModal from "./components/AchievementUnlockModal";
import LevelUpModal from "./components/LevelUpModal";

type Ctx = {
  queueAchievement: (a: Achievement) => void;
  queueLevelUp: (level: number) => void;
  fetchPendingAchievements: () => Promise<void>;
};

const RewardsContext = createContext<Ctx | null>(null);

export function RewardsProvider({ children }: { children: React.ReactNode }) {
  const [achQueue, setAchQueue] = useState<Achievement[]>([]);
  const [levelUp, setLevelUp] = useState<number | null>(null);

  const queueAchievement = useCallback((a: Achievement) => {
    setAchQueue((prev) => [...prev, a]);
  }, []);

  const queueLevelUp = useCallback((level: number) => {
    setLevelUp(level);
  }, []);

  const fetchPendingAchievements = useCallback(async () => {
    try {
      const res = await api<{ pending: Achievement[] }>("/achievements/pending");
      if (res.pending && res.pending.length > 0) {
        setAchQueue((prev) => [...prev, ...res.pending]);
        await api("/achievements/seen", { method: "POST" }).catch(() => {});
      }
    } catch {}
  }, []);

  const closeAch = () => setAchQueue((prev) => prev.slice(1));
  const closeLevel = () => setLevelUp(null);

  // Show level-up first, then achievements
  const showLevel = levelUp !== null;
  const currentAch = !showLevel && achQueue.length > 0 ? achQueue[0] : null;

  return (
    <RewardsContext.Provider value={{ queueAchievement, queueLevelUp, fetchPendingAchievements }}>
      {children}
      <LevelUpModal newLevel={levelUp} onClose={closeLevel} />
      <AchievementUnlockModal achievement={currentAch} onClose={closeAch} />
    </RewardsContext.Provider>
  );
}

export function useRewards() {
  const ctx = useContext(RewardsContext);
  if (!ctx) throw new Error("useRewards must be used inside RewardsProvider");
  return ctx;
}
