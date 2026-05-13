import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import Constants from "expo-constants";
import { api } from "./api";

/**
 * Best-effort push registration. On Expo Go (SDK 53+) the underlying
 * getExpoPushTokenAsync may throw an "Call to function ..." error because
 * push notifications require a development build. We swallow every error
 * silently so the app never shows a red toast for it.
 */
export async function registerForPushNotifications(): Promise<string | null> {
  if (Platform.OS === "web") return null;
  try {
    const { status: existing } = await Notifications.getPermissionsAsync();
    let final = existing;
    if (existing !== "granted") {
      const { status } = await Notifications.requestPermissionsAsync();
      final = status;
    }
    if (final !== "granted") return null;
    const projectId =
      (Constants.expoConfig as any)?.extra?.eas?.projectId ??
      (Constants as any).easConfig?.projectId;
    const tokenData = await Notifications.getExpoPushTokenAsync(
      projectId ? { projectId } : undefined,
    );
    const token = tokenData?.data;
    if (token) {
      await api("/push/register", { method: "POST", body: { token } }).catch(() => {});
    }
    return token || null;
  } catch {
    // Expo Go limitation or device w/o Google Play services — fail silently.
    return null;
  }
}

try {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
} catch {
  // ignore on platforms where notifications aren't supported
}
