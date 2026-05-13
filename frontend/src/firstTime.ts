import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";

const PREFIX = "hq_seen_";

export function useFirstTime(key: string): [boolean, () => void] {
  const [show, setShow] = useState(false);
  useEffect(() => {
    AsyncStorage.getItem(PREFIX + key).then((v) => {
      if (!v) setShow(true);
    });
  }, [key]);
  const dismiss = () => {
    setShow(false);
    AsyncStorage.setItem(PREFIX + key, "1");
  };
  return [show, dismiss];
}

export async function resetFirstTime(key?: string) {
  if (key) {
    await AsyncStorage.removeItem(PREFIX + key);
  } else {
    const all = await AsyncStorage.getAllKeys();
    const seen = all.filter((k) => k.startsWith(PREFIX));
    await AsyncStorage.multiRemove(seen);
  }
}
