import * as Location from "expo-location";
import { Platform } from "react-native";
import { api } from "./api";
import type { WeatherData } from "./components/WeatherCard";

let inFlight: Promise<WeatherData | null> | null = null;
let lastFetchedAt = 0;
let cached: WeatherData | null = null;

export async function loadWeather(forceRefresh = false): Promise<WeatherData | null> {
  const now = Date.now();
  if (!forceRefresh && cached && now - lastFetchedAt < 30 * 60 * 1000) return cached;
  if (inFlight) return inFlight;
  inFlight = (async () => {
    let lat: number | undefined;
    let lon: number | undefined;
    if (Platform.OS !== "web") {
      try {
        const { status } = await Location.getForegroundPermissionsAsync();
        let granted = status === "granted";
        if (!granted) {
          const r = await Location.requestForegroundPermissionsAsync();
          granted = r.status === "granted";
        }
        if (granted) {
          const pos = await Location.getLastKnownPositionAsync().catch(() => null);
          if (pos) {
            lat = pos.coords.latitude;
            lon = pos.coords.longitude;
          } else {
            const fresh = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Lowest }).catch(() => null);
            if (fresh) {
              lat = fresh.coords.latitude;
              lon = fresh.coords.longitude;
            }
          }
        }
      } catch {}
    }
    try {
      const qs = lat !== undefined ? `?lat=${lat}&lon=${lon}` : "";
      const data = await api<WeatherData>(`/weather${qs}`);
      cached = data;
      lastFetchedAt = now;
      return data;
    } catch {
      return null;
    } finally {
      inFlight = null;
    }
  })();
  return inFlight;
}

export function getCachedWeather(): WeatherData | null {
  return cached;
}
