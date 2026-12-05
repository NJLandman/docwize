import {
  type ToolPanelMode,
  DEFAULT_TOOL_PANEL_MODE,
} from "@editor/constants/toolPanel";
import { type ThemeMode } from "@editor/constants/theme";

export type PdfRenderMode = "normal" | "dark" | "sepia";

export type StartupView = "tools" | "read" | "automate";

export type ViewerZoomSetting =
  | "auto"
  | "fitWidth"
  | "fitPage"
  | "50"
  | "75"
  | "100"
  | "125"
  | "150"
  | "200";

export interface UserPreferences {
  autoUnzip: boolean;
  autoUnzipFileLimit: number;
  defaultToolPanelMode: ToolPanelMode;
  defaultStartupView: StartupView;
  defaultViewerZoom: ViewerZoomSetting;
  theme: ThemeMode;
  toolPanelModePromptSeen: boolean;
  hasSelectedToolPanelMode: boolean;
  showLegacyToolDescriptions: boolean;
  hasCompletedOnboarding: boolean;
  hasSeenIntroOnboarding: boolean;
  hasSeenCookieBanner: boolean;
  hasDismissedFeedbackTag: boolean;
  hideUnavailableTools: boolean;
  hideUnavailableConversions: boolean;
  pdfRenderMode: PdfRenderMode;
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  autoUnzip: true,
  autoUnzipFileLimit: 4,
  defaultToolPanelMode: DEFAULT_TOOL_PANEL_MODE,
  defaultStartupView: "tools",
  defaultViewerZoom: "auto",
  theme: "system",
  toolPanelModePromptSeen: false,
  hasSelectedToolPanelMode: false,
  showLegacyToolDescriptions: false,
  hasCompletedOnboarding: false,
  hasSeenIntroOnboarding: false,
  hasSeenCookieBanner: false,
  hasDismissedFeedbackTag: false,
  hideUnavailableTools: false,
  hideUnavailableConversions: false,
  pdfRenderMode: "normal",
};

export const PREFERENCES_STORAGE_KEY = "docwize_preferences";
const LEGACY_PREFERENCES_STORAGE_KEY = "stirlingpdf_preferences";

/** Automate is no longer a launch view; leftover values open Home. */
function normalizeStartupView(value: StartupView): StartupView {
  return value === "automate" ? "tools" : value;
}

/** Read the DocWize key, copying the old Stirling key once if needed. */
function readStoredPreferencesRaw(): string | null {
  try {
    const current = localStorage.getItem(PREFERENCES_STORAGE_KEY);
    if (current != null) return current;
    const legacy = localStorage.getItem(LEGACY_PREFERENCES_STORAGE_KEY);
    if (legacy == null) return null;
    try {
      localStorage.setItem(PREFERENCES_STORAGE_KEY, legacy);
    } catch {
      // Quota or private mode: still use the old value for this session.
    }
    return legacy;
  } catch {
    return null;
  }
}


class PreferencesService {
  private serverDefaults: Partial<UserPreferences> = {};
  // False until a real /app-config has been applied, so a launch can tell "not
  // loaded yet" apart from "loaded, and the server's choice is the hardcoded
  // one". Callers must not set this for a stand-in config: the launch treats
  // the flag as "the server has answered" and would lock in "tools".
  private serverDefaultsInstalled = false;

  setServerDefaults(defaults: Partial<UserPreferences>): void {
    this.serverDefaults = { ...defaults };
    if (this.serverDefaults.defaultStartupView) {
      this.serverDefaults.defaultStartupView = normalizeStartupView(
        this.serverDefaults.defaultStartupView,
      );
    }
    this.serverDefaultsInstalled = true;
  }

  hasServerDefaults(): boolean {
    return this.serverDefaultsInstalled;
  }

  clearServerDefaults(): void {
    this.serverDefaults = {};
    this.serverDefaultsInstalled = false;
  }

  // A missing key is not a choice: it falls through to the server default.
  hasStoredPreference<K extends keyof UserPreferences>(key: K): boolean {
    try {
      const stored = readStoredPreferencesRaw();
      if (!stored) return false;
      const preferences = JSON.parse(stored) as Partial<UserPreferences>;
      return key in preferences && preferences[key] !== undefined;
    } catch {
      return false;
    }
  }

  getPreference<K extends keyof UserPreferences>(key: K): UserPreferences[K] {
    // Explicitly re-read every time in case preferences have changed in another tab etc.
    try {
      const stored = readStoredPreferencesRaw();
      if (stored) {
        const preferences = JSON.parse(stored) as Partial<UserPreferences>;
        if (key in preferences && preferences[key] !== undefined) {
          const value = preferences[key];
          if (key === "defaultStartupView") {
            return normalizeStartupView(value as StartupView) as UserPreferences[K];
          }
          return value;
        }
      }
    } catch (error) {
      console.error("Error reading preference:", key, error);
    }
    // Use server defaults if available, otherwise use hardcoded defaults
    if (key in this.serverDefaults && this.serverDefaults[key] !== undefined) {
      return this.serverDefaults[key];
    }
    return DEFAULT_PREFERENCES[key];
  }

  setPreference<K extends keyof UserPreferences>(
    key: K,
    value: UserPreferences[K],
  ): void {
    try {
      const stored = readStoredPreferencesRaw();
      const preferences = stored ? JSON.parse(stored) : {};
      preferences[key] = value;
      localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(preferences));
    } catch (error) {
      console.error("Error writing preference:", key, error);
    }
  }

  getAllPreferences(): UserPreferences {
    try {
      const stored = readStoredPreferencesRaw();
      if (stored) {
        const preferences = JSON.parse(stored) as Partial<UserPreferences>;
        // Merge with server defaults first, then stored preferences
        const merged = {
          ...DEFAULT_PREFERENCES,
          ...this.serverDefaults,
          ...preferences,
        };
        merged.defaultStartupView = normalizeStartupView(
          merged.defaultStartupView,
        );
        return merged;
      }
    } catch (error) {
      console.error("Error reading preferences", error);
    }
    // Merge server defaults with hardcoded defaults
    const fallback = { ...DEFAULT_PREFERENCES, ...this.serverDefaults };
    fallback.defaultStartupView = normalizeStartupView(
      fallback.defaultStartupView,
    );
    return fallback;
  }

  clearAllPreferences(): void {
    try {
      localStorage.removeItem(PREFERENCES_STORAGE_KEY);
      localStorage.removeItem(LEGACY_PREFERENCES_STORAGE_KEY);
    } catch (error) {
      console.error("Error clearing preferences:", error);
      throw error;
    }
  }
}

export const preferencesService = new PreferencesService();
