import {
  Code,
  Stack,
  Text,
  Title,
  useMantineColorScheme,
} from "@mantine/core";
import { useTranslation } from "react-i18next";
import { useAppConfig } from "@editor/contexts/AppConfigContext";
import { useLogoAssets } from "@editor/hooks/useLogoAssets";

/**
 * DocWize: who made this app and the licence notices that must travel with it.
 * The two dependency lists below this card cover the libraries; this card covers
 * the core it is built on and the parts that are not libraries (fonts, runtime).
 */
const STIRLING_MIT = `MIT License

Copyright (c) 2025 Stirling PDF Inc.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.`;

const OTHER_PARTS: Array<{ name: string; licence: string }> = [
  {
    name: "PDFium (PDF engine inside JPDFium and EmbedPDF)",
    licence: "BSD 3-Clause, with its bundled FreeType, libjpeg-turbo, OpenJPEG, Little CMS, zlib and ICU notices",
  },
  { name: "Apache PDFBox and Apache POI", licence: "Apache License 2.0" },
  { name: "pdf.js", licence: "Apache License 2.0" },
  { name: "EmbedPDF", licence: "MIT License" },
  { name: "signature_pad", licence: "MIT License" },
  {
    name: "Logback",
    licence: "GNU LGPL 2.1 (shipped unchanged; you may swap in your own build of it)",
  },
  {
    name: "Jakarta EE and JAXB parts",
    licence: "GNU GPL 2 with the Classpath Exception",
  },
  { name: "Noto fonts", licence: "SIL Open Font License 1.1" },
  {
    name: "Eclipse Temurin Java runtime (Windows app)",
    licence: "GNU GPL 2 with the Classpath Exception",
  },
  {
    name: "Tauri and the Rust libraries in the DocWize window (Windows app)",
    licence: "MIT License or Apache License 2.0",
  },
  {
    name: "Microsoft WebView2 loader, WebView2Loader.dll (Windows app)",
    licence: "BSD 3-Clause style licence, Copyright Microsoft Corporation",
  },
];

export default function DocWizeNoticesSection() {
  const { t } = useTranslation();
  const { config } = useAppConfig();
  const { colorScheme } = useMantineColorScheme();
  const { getAssetPath } = useLogoAssets();
  // The NJ Landman publisher mark (the "Ligature" lockup), not DocWize's own logo.
  const publisherLockup = getAssetPath(
    colorScheme === "dark"
      ? "nj-landman-lockup-dark.svg"
      : "nj-landman-lockup-light.svg",
  );
  return (
    <Stack gap="sm">
      <div>
        <Title order={4}>DocWize</Title>
        <img
          src={publisherLockup}
          alt="NJ Landman"
          data-testid="publisher-mark"
          style={{ height: 30, width: "auto", display: "block", margin: "6px 0" }}
        />
        <Text size="sm">
          {t("docwize.about.madeBy", "Made by NJ Landman.")}{" "}
          {config?.appVersion
            ? t("docwize.about.coreVersion", "Core version {{v}}.", {
                v: config.appVersion,
              })
            : null}
        </Text>
        <Text size="sm" c="dimmed">
          {t(
            "docwize.about.offline",
            "Everything runs on this computer. DocWize sends nothing over the internet.",
          )}
        </Text>
      </div>
      <div>
        <Text fw={600} size="sm">
          {t("docwize.about.coreTitle", "Open-source core")}
        </Text>
        <Text size="sm">
          {t(
            "docwize.about.coreBody",
            "DocWize is built on the MIT-licensed open-source core of Stirling PDF (github.com/Stirling-Tools/Stirling-PDF). DocWize is not made or endorsed by Stirling PDF Inc. Their licence notice:",
          )}
        </Text>
        <Code block mt={6} style={{ whiteSpace: "pre-wrap", fontSize: 11 }}>
          {STIRLING_MIT}
        </Code>
      </div>
      <div>
        <Text fw={600} size="sm">
          {t("docwize.about.partsTitle", "Other parts and their licences")}
        </Text>
        <Stack gap={2} mt={4}>
          {OTHER_PARTS.map((p) => (
            <Text size="sm" key={p.name}>
              <strong>{p.name}</strong>: {p.licence}
            </Text>
          ))}
        </Stack>
        <Text size="xs" c="dimmed" mt={6}>
          {t(
            "docwize.about.listsBelow",
            "The full lists of libraries in the screens and the engine, with versions and licences, are in the two cards below.",
          )}
        </Text>
      </div>
    </Stack>
  );
}
