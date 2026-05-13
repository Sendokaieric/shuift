import AsyncStorage from "@react-native-async-storage/async-storage";

const PREFIX = "hq_cache_";

export async function cacheSet(key: string, value: any) {
  try {
    await AsyncStorage.setItem(PREFIX + key, JSON.stringify({ at: Date.now(), value }));
  } catch {}
}

export async function cacheGet<T = any>(key: string, maxAgeMs = Infinity): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(PREFIX + key);
    if (!raw) return null;
    const obj = JSON.parse(raw);
    if (Date.now() - obj.at > maxAgeMs) return null;
    return obj.value as T;
  } catch {
    return null;
  }
}

export async function cacheRemove(key: string) {
  try {
    await AsyncStorage.removeItem(PREFIX + key);
  } catch {}
}
