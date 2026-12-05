import { type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { SettingsCard } from "@editor/components/shared/config/SettingsCard";
import { AppearanceCard } from "@editor/components/shared/config/configSections/preferences/AppearanceCard";
import { EditorDefaultsCard } from "@editor/components/shared/config/configSections/preferences/EditorDefaultsCard";
import { HotkeysCard } from "@editor/components/shared/config/configSections/preferences/HotkeysCard";
import "@editor/components/shared/config/configSections/preferences/PreferencesSection.css";

export interface PreferencesSectionProps {
  /** SaaS: login is always on, so the "turn login on" banner never applies. */
  hideAdminBanner?: boolean;
  /**
   * The Account and Two-factor cards. Core has no accounts, so the flavors that
   * do pass them in (AccountCards) rather than core reaching into proprietary.
   * The slot supplies its own `<section>` wrappers and anchors.
   */
  accountSlot?: ReactNode;
  /** Extra rows under Editor defaults: login landing, desktop file defaults. */
  editorDefaultsSlot?: ReactNode;
}

/** True when the URL deep-links at the shortcuts card, which starts collapsed. */
function focusIsHotkeys(): boolean {
  const anchor = window.location.hash.replace(/^#/, "");
  return anchor === "hotkeys" || anchor.startsWith("setting-hotkeys");
}

/**
 * Local preferences: appearance, language, editor defaults and shortcuts.
 * Nothing here saves through an admin API, so this page has no draft and no
 * save footer: every control writes as you touch it.
 *
 * Shortcuts stays last and collapsed: it renders a row per registered tool
 * and would otherwise bury everything above it.
 */
export default function PreferencesSection({
  accountSlot,
  editorDefaultsSlot,
}: PreferencesSectionProps) {
  const { t } = useTranslation();
  const startHotkeysOpen = focusIsHotkeys();


  return (
    <div className="settings-section-container">
      <div className="preferences-section">
        {accountSlot}

        <SettingsCard
          id="appearance"
          title={t("settings.preferences.appearance", "Appearance")}
        >
          <AppearanceCard />
        </SettingsCard>

        <SettingsCard
          id="editorDefaults"
          title={t("settings.preferences.editorDefaults", "Editor defaults")}
        >
          <EditorDefaultsCard />
          {editorDefaultsSlot}
        </SettingsCard>

        <SettingsCard
          id="hotkeys"
          title={t("settings.hotkeys.title", "Keyboard Shortcuts")}
          description={t(
            "settings.hotkeys.description",
            'Customize keyboard shortcuts for quick tool access. Click "Change shortcut" and press a new key combination. Press Esc to cancel.',
          )}
          // A row per registered tool, so it stays shut and unmounted until asked for.
          defaultCollapsed={!startHotkeysOpen}
          lazy
        >
          <HotkeysCard />
        </SettingsCard>
      </div>
    </div>
  );
}
