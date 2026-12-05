import { useTranslation } from "react-i18next";
import { createToolFlow } from "@editor/components/tools/shared/createToolFlow";
import { Stack, Text } from "@mantine/core";
import { SegmentedControl } from "@editor/ui/SegmentedControl";
import { formatFileSize } from "@editor/utils/fileUtils";
import { useCompressParameters, usedStrongestCompression } from "@editor/hooks/tools/compress/useCompressParameters";
import { useCompressOperation } from "@editor/hooks/tools/compress/useCompressOperation";
import { useBaseTool } from "@editor/hooks/tools/shared/useBaseTool";
import { BaseToolProps, ToolComponent } from "@editor/types/tool";
import { useCompressTips } from "@editor/components/tooltips/useCompressTips";
import { useUnreducedOutputs } from "@editor/hooks/tools/compress/useUnreducedOutputs";
import { NoReductionNotice } from "@editor/components/tools/compress/NoReductionNotice";

/** DocWize offers three strengths. All run in the built-in PDF engine (no Ghostscript). */
/** Light: pictures kept as they are. Medium: about 200 dpi, JPEG 80%. Strong: about 120 dpi, JPEG 50%. */
export const DOCWIZE_COMPRESS_LEVELS = { light: 3, medium: 4, strong: 7 } as const;
type Strength = keyof typeof DOCWIZE_COMPRESS_LEVELS;

function strengthFor(level: number): Strength {
  if (level >= DOCWIZE_COMPRESS_LEVELS.strong) return "strong";
  if (level >= DOCWIZE_COMPRESS_LEVELS.medium) return "medium";
  return "light";
}

const Compress = (props: BaseToolProps) => {
  const { t } = useTranslation();
  const compressTips = useCompressTips();

  const base = useBaseTool("compress", useCompressParameters, useCompressOperation, props);

  const { unreduced, total, bytesBefore, bytesAfter, recordInputs } = useUnreducedOutputs(base.operation.outputFileIds);

  const handleExecute = () => {
    recordInputs(base.selectedFiles);
    return base.handleExecute();
  };

  const sizeLine = total > 0 && bytesBefore !== undefined && bytesAfter !== undefined && (
    <Text size="sm" fw={600} data-testid="docwize-compress-sizes">
      {t("docwize.compress.sizes", "Before {{before}}, after {{after}}", {
        before: formatFileSize(bytesBefore),
        after: formatFileSize(bytesAfter),
      })}
      {bytesBefore > 0 && bytesAfter < bytesBefore
        ? ` (${Math.round((1 - bytesAfter / bytesBefore) * 100)}% ${t("docwize.compress.smaller", "smaller")})`
        : ""}
    </Text>
  );

  // Changing a parameter clears the results, so these are the parameters the run used.
  const noReductionNotice = unreduced > 0 && (
    <NoReductionNotice unreduced={unreduced} total={total} atStrongest={usedStrongestCompression(base.params.parameters)} />
  );

  return createToolFlow({
    files: {
      selectedFiles: base.selectedFiles,
      isCollapsed: base.hasResults,
    },
    steps: [
      {
        title: t("compress.settings.title", "Settings"),
        isCollapsed: base.settingsCollapsed,
        onCollapsedClick: base.settingsCollapsed ? base.handleSettingsReset : undefined,
        tooltip: compressTips,
        content: (
          <Stack gap="xs">
            <SegmentedControl
              value={strengthFor(base.params.parameters.compressionLevel)}
              onChange={(value: string) => {
                base.params.updateParameter("compressionMethod", "quality");
                base.params.updateParameter("compressionLevel", DOCWIZE_COMPRESS_LEVELS[value as Strength]);
              }}
              options={[
                { label: t("docwize.compress.light", "Light"), value: "light" },
                { label: t("docwize.compress.medium", "Medium"), value: "medium" },
                { label: t("docwize.compress.strong", "Strong"), value: "strong" },
              ]}
            />
            <Text size="xs" c="dimmed">
              {t(
                "docwize.compress.hint",
                "Light keeps pictures as they are. Medium and Strong make pictures smaller, Strong the most.",
              )}
            </Text>
          </Stack>
        ),
      },
    ],
    executeButton: {
      text: t("compress.submit", "Compress"),
      isVisible: !base.hasResults,
      loadingText: t("loading"),
      onClick: handleExecute,
      endpointEnabled: base.endpointEnabled,
      paramsValid: base.params.validateParameters(),
    },
    review: {
      isVisible: base.hasResults,
      operation: base.operation,
      title: t("compress.title", "Compression Results"),
      onFileClick: base.handleThumbnailClick,
      onUndo: base.handleUndo,
      notice: (
        <>
          {sizeLine}
          {noReductionNotice}
        </>
      ),
    },
  });
};

export default Compress as ToolComponent;
