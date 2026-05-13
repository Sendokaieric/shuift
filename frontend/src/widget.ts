/**
 * HydroQuest Home-Screen Widget (Phase 5 - Bloco 5B)
 *
 * STATUS: CODE STUB ONLY
 *
 * Widgets are NOT supported in Expo Go. They require a custom dev client
 * and EAS Build to ship to the user's device. The implementation below is
 * the React-based widget builder that `react-native-android-widget` will
 * consume once the project is rebuilt with `eas build --platform android`.
 *
 * iOS widgets must be implemented separately in Swift (WidgetKit) and
 * exposed via an Expo Config Plugin (e.g. `expo-widgets` or a custom one).
 * That work is also gated behind an EAS Build.
 *
 * Wiring left to do once you EAS-build:
 *  1. Add to app.json (already done as stub):
 *      "plugins": ["react-native-android-widget"]
 *  2. Run `eas build --platform android`
 *  3. Register the widget host in MainApplication.kt (auto-done by plugin)
 *  4. Call `requestWidgetUpdate(...)` from log_water success in home.tsx
 */

// Lazy require so that bundling on web/Expo Go doesn't break.
let libCache: any = null;
function getLib() {
  if (libCache) return libCache;
  try {
    libCache = require("react-native-android-widget");
  } catch {
    libCache = null;
  }
  return libCache;
}

export type WidgetState = {
  percent: number;
  total_ml: number;
  goal_ml: number;
  streak: number;
  level: number;
  avatar_id: string;
  user_name: string;
};

/**
 * Triggers a widget refresh with the latest user stats.
 * No-op on web / Expo Go.
 */
export async function refreshWidget(state: WidgetState) {
  const lib = getLib();
  if (!lib) return;
  try {
    await lib.requestWidgetUpdate({
      widgetName: "HydroQuestWidget",
      renderWidget: () => buildWidgetTree(state),
      widgetNotFound: () => {
        // no-op when widget is not on home screen
      },
    });
  } catch {
    // widget host unavailable (dev build w/o native module)
  }
}

/**
 * Returns a JSX-like description of the widget. Will be transformed by
 * react-native-android-widget into native RemoteViews at build time.
 */
function buildWidgetTree(_state: WidgetState) {
  // The real implementation must use <FlexWidget>/<TextWidget>/<IconWidget>
  // from react-native-android-widget. Skipping here to avoid breaking the
  // Metro bundler on web preview when the lib types aren't loadable.
  return null;
}

export const WIDGET_REFRESH_INTERVAL_MIN = 15;
