import { useTranslation } from "react-i18next";
import { SettingsCard } from "@editor/components/shared/config/SettingsCard";
import LegalSection from "@editor/components/shared/config/configSections/LegalSection";
import DocWizeNoticesSection from "@editor/components/shared/config/configSections/DocWizeNoticesSection";
import {
  BackendThirdPartyLicensesSection,
  FrontendThirdPartyLicensesSection,
} from "@editor/components/shared/config/configSections/ThirdPartyLicensesSection";
import "@editor/components/shared/config/configSections/AboutSection.css";

export interface AboutSectionProps {
  isAdmin: boolean;
  /** Tours need the settings page out of the way before they can run. */
  onRequestClose: () => void;
}

/**
 * About DocWize, optional legal links, and bundled licences. Each card's
 * id is the `#slug` that deep links and search results address.
 *
 * Backend licences come last: it is the only card here that fetches, and the
 * only one that can render an error in place of its list.
 */
export default function AboutSection(_props: AboutSectionProps) {
  const { t } = useTranslation();
  return (
    <div className="settings-section-container">
      <div className="about-section">
        <SettingsCard
          id="docwizeLicences"
          title={t("docwize.about.cardTitle", "About DocWize and licences")}
          description={t(
            "docwize.about.cardDescription",
            "Who made this app, the open-source core it is built on, and every licence notice.",
          )}
        >
          <DocWizeNoticesSection />
        </SettingsCard>

        <LegalSection />

        <SettingsCard
          id="frontendThirdPartyLicenses"
          title={t("settings.licenses.frontendLabel", "Frontend Licenses")}
          description={t(
            "settings.licenses.frontendDescription",
            "Licences for frontend libraries bundled into this app.",
          )}
          defaultCollapsed
          lazy
        >
          <FrontendThirdPartyLicensesSection />
        </SettingsCard>

        <SettingsCard
          id="backendThirdPartyLicenses"
          title={t("settings.licenses.backendLabel", "Backend Licenses")}
          description={t(
            "settings.licenses.backendDescription",
            "Licences for the other libraries bundled with this app.",
          )}
          defaultCollapsed
          lazy
        >
          <BackendThirdPartyLicensesSection />
        </SettingsCard>
      </div>
    </div>
  );
}
