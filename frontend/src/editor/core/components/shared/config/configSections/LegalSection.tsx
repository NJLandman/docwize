import React from "react";
import { Anchor, Group, Stack, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { Icon } from "@editor/ui/Icon";
import { useAppConfig } from "@editor/contexts/AppConfigContext";
import { useFooterInfo } from "@editor/hooks/useFooterInfo";
import { SettingsCard } from "@editor/components/shared/config/SettingsCard";

interface LegalLink {
  key: string;
  label: string;
  href: string;
}

const LegalSection: React.FC = () => {
  const { t } = useTranslation();
  const { config } = useAppConfig();
  const { footerInfo } = useFooterInfo();

  const privacyPolicy = config?.privacyPolicy ?? footerInfo?.privacyPolicy;
  const termsAndConditions =
    config?.termsAndConditions ?? footerInfo?.termsAndConditions;
  const accessibilityStatement =
    config?.accessibilityStatement ?? footerInfo?.accessibilityStatement;
  const cookiePolicy = config?.cookiePolicy ?? footerInfo?.cookiePolicy;
  const impressum = config?.impressum ?? footerInfo?.impressum;

  const isValidLink = (link?: string) => Boolean(link && link.trim().length > 0);

  // DocWize has no web links of its own: each legal link shows only when set.
  const legalLinks: LegalLink[] = [
    ...(isValidLink(privacyPolicy)
      ? [
          {
            key: "privacy",
            label: t("legal.privacy", "Privacy Policy"),
            href: privacyPolicy!,
          },
        ]
      : []),
    ...(isValidLink(termsAndConditions)
      ? [
          {
            key: "terms",
            label: t("legal.terms", "Terms and Conditions"),
            href: termsAndConditions!,
          },
        ]
      : []),
    ...(isValidLink(accessibilityStatement)
      ? [
          {
            key: "accessibility",
            label: t("legal.accessibility", "Accessibility"),
            href: accessibilityStatement!,
          },
        ]
      : []),
    ...(isValidLink(cookiePolicy)
      ? [
          {
            key: "cookie",
            label: t("legal.cookie", "Cookie Policy"),
            href: cookiePolicy!,
          },
        ]
      : []),
    ...(isValidLink(impressum)
      ? [
          {
            key: "impressum",
            label: t("legal.impressum", "Impressum"),
            href: impressum!,
          },
        ]
      : []),
  ];

  if (legalLinks.length === 0) {
    return null;
  }

  return (
    <SettingsCard
      id="legal"
      title={t("settings.legal.label", "Legal")}
      description={t(
        "docwize.legal.description",
        "Terms and privacy links, when your organisation sets them.",
      )}
    >
      <Stack gap="sm">
        <Text size="xs" c="dimmed">
          {t(
            "settings.legal.documents.description",
            "Policies and legal information for this app.",
          )}
        </Text>
        {legalLinks.map((link) => (
          <Anchor
            key={link.key}
            href={link.href}
            target="_blank"
            rel="noopener noreferrer"
            size="sm"
          >
            <Group gap={6} wrap="nowrap">
              {link.label}
              <Icon name="external-link" size="0.9rem" />
            </Group>
          </Anchor>
        ))}
      </Stack>
    </SettingsCard>
  );
};

export default LegalSection;
