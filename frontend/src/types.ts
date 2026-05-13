export type User = {
  id: string;
  email: string;
  name: string;
  username: string;
  weight_kg: number | null;
  activity_level: "sedentary" | "moderate" | "active" | "athlete";
  daily_goal_ml: number;
  wake_time: string;
  sleep_time: string;
  level: number;
  xp_total: number;
  current_streak: number;
  longest_streak: number;
  streak_protectors: number;
  avatar_id: string;
  theme: "dark" | "light";
  city: string | null;
  onboarded: boolean;
  color_theme?: "green" | "blue" | "purple" | "gold";
  lat?: number | null;
  lon?: number | null;
  weather_adjusted_goal_ml?: number | null;
  weather_adjusted_date?: string | null;
  weather_temp?: number | null;
  tz_offset_minutes?: number;
  created_at: string;
  notif_water?: boolean;
  notif_social?: boolean;
  notif_gamification?: boolean;
  notif_tone?: "motivational" | "funny" | "direct";
  notif_frequency_min?: number;
};

export type WaterLog = {
  id: string;
  amount_ml: number;
  logged_at: string;
};

export type TodayResponse = {
  total_ml: number;
  goal_ml: number;
  percent: number;
  logs: WaterLog[];
};

export type LevelInfo = {
  level: number;
  name: string;
  icon: string;
  xp_total: number;
  current_threshold: number;
  next_threshold: number;
  progress: number;
};

export const ACTIVITY_LEVELS = [
  { id: "sedentary", emoji: "🪑", label: "Sedentário", desc: "Trabalho sentado, pouco exercício", factor: 1.0 },
  { id: "moderate", emoji: "🚶", label: "Moderado", desc: "Caminhadas, exercício leve", factor: 1.1 },
  { id: "active", emoji: "🏃", label: "Ativo", desc: "Academia, esporte regular", factor: 1.2 },
  { id: "athlete", emoji: "🏆", label: "Atleta", desc: "Treinos intensos diários", factor: 1.35 },
] as const;

export function calcGoal(weight: number, activity: string) {
  const lvl = ACTIVITY_LEVELS.find((a) => a.id === activity);
  return Math.round(weight * 35 * (lvl?.factor || 1.1));
}

export function levelName(level: number) {
  if (level <= 2) return { name: "Semente", icon: "🌱" };
  if (level <= 4) return { name: "Broto", icon: "🌿" };
  if (level <= 6) return { name: "Riacho", icon: "💧" };
  if (level <= 9) return { name: "Surfista", icon: "🌊" };
  if (level <= 12) return { name: "Cristal", icon: "💎" };
  if (level <= 16) return { name: "Maré Alta", icon: "⚡" };
  if (level <= 20) return { name: "Tempestade", icon: "⛈️" };
  return { name: "Oceano", icon: "👑" };
}

export type Mission = {
  id: string;
  mission_id: string;
  title: string;
  description: string;
  type: "daily" | "weekly" | "special";
  xp_reward: number;
  icon: string;
  completed: boolean;
  progress: number;
  current: number;
  target: number;
  completed_at: string | null;
};

export type Achievement = {
  id: string;
  title: string;
  description: string;
  xp_reward: number;
  icon: string;
  rarity: "common" | "rare" | "epic" | "legendary";
  unlocked?: boolean;
  unlocked_at?: string | null;
};

export type LeagueMember = {
  user_id: string;
  name: string;
  username: string;
  week_xp: number;
  is_you: boolean;
  position: number;
};

export type LeagueData = {
  league_name: string;
  icon: string;
  week_start: string;
  days_left: number;
  user_position: number | null;
  zone: "promote" | "stay" | "demote";
  members: LeagueMember[];
};

export type StreakRisk = {
  at_risk: boolean;
  current_streak: number;
  remaining_ml: number;
  hours_left: number;
};

export type WaterLogResult = {
  user: User;
  xp_gained: number;
  base_xp: number;
  mission_xp: number;
  achievement_xp: number;
  leveled_up: boolean;
  old_level: number;
  new_level: number;
  level_name: { name: string; icon: string };
  goal_reached: boolean;
  completed_missions: { id: string; title: string; xp_reward: number; icon: string }[];
  new_achievements: Achievement[];
};

export const RARITY_COLORS: Record<string, string> = {
  common: "#94A3B8",
  rare: "#1A56DB",
  epic: "#7C3AED",
  legendary: "#F59E0B",
};

export function greeting() {
  const h = new Date().getHours();
  if (h < 12) return { text: "Bom dia", emoji: "☀️" };
  if (h < 18) return { text: "Boa tarde", emoji: "🌤️" };
  return { text: "Boa noite", emoji: "🌙" };
}
