import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useEndpointEnabled } from "@editor/hooks/useEndpointConfig";
import { Text } from "@mantine/core";
import { useAllFiles } from "@editor/contexts/FileContext";
import { useViewScopedFiles } from "@editor/hooks/tools/shared/useViewScopedFiles";

import { createToolFlow } from "@editor/components/tools/shared/createToolFlow";

import { useConvertParameters } from "@editor/hooks/tools/convert/useConvertParameters";
import { useConvertOperation } from "@editor/hooks/tools/convert/useConvertOperation";
import { BaseToolProps, ToolComponent } from "@editor/types/tool";

const Convert = ({ onPreviewFile, onComplete, onError }: BaseToolProps) => {
  const { t } = useTranslation();
  const { files: activeFiles } = useAllFiles();
  const selectedFiles = useViewScopedFiles();

  const convertParams = useConvertParameters();
  const convertOperation = useConvertOperation(convertParams.parameters);

  // DocWize has one conversion: PDF to Word (.docx). Keep the pair pinned, so
  // the leftover format pickers never need to show.
  const { fromExtension, toExtension } = convertParams.parameters;
  useEffect(() => {
    if (fromExtension !== "pdf") convertParams.updateParameter("fromExtension", "pdf");
    if (toExtension !== "docx") convertParams.updateParameter("toExtension", "docx");
  }, [fromExtension, toExtension]);

  const { enabled: endpointEnabled } = useEndpointEnabled(convertParams.getEndpointName());

  // Prevent reset immediately after operation completes (when consumeFiles auto-selects outputs)
  const skipNextSelectionResetRef = useRef(false);
  const previousSelectionRef = useRef<string>("");

  const hasResults =
    convertOperation.files.length > 0 || convertOperation.downloadUrl !== null || !!convertOperation.errorMessage;
  const settingsCollapsed = hasResults;

  // When operation completes, flag the next selection change to skip reset
  useEffect(() => {
    if (hasResults) {
      skipNextSelectionResetRef.current = true;
    }
  }, [hasResults]);

  // Reset results when user manually changes file selection
  useEffect(() => {
    const currentSelection = selectedFiles
      .map((f) => f.fileId)
      .sort()
      .join(",");

    if (currentSelection === previousSelectionRef.current) return; // No change

    // Skip reset if this is the auto-selection after operation completed
    // Don't analyze file types - would change parameters and trigger another reset
    if (skipNextSelectionResetRef.current) {
      skipNextSelectionResetRef.current = false;
      previousSelectionRef.current = currentSelection;
      return;
    }

    // User manually selected different files
    if (selectedFiles.length > 0) {
      previousSelectionRef.current = currentSelection;
      convertParams.analyzeFileTypes(selectedFiles);
      if (hasResults) {
        convertOperation.resetResults();
        onPreviewFile?.(null);
      }
    } else {
      previousSelectionRef.current = "";
      if (activeFiles.length === 0) {
        convertParams.resetParameters();
      }
    }
  }, [selectedFiles]);

  useEffect(() => {
    // Reset when user changes conversion parameters (but not during operation)
    if (!convertOperation.isLoading && !skipNextSelectionResetRef.current) {
      convertOperation.resetResults();
      onPreviewFile?.(null);
    }
  }, [convertParams.parameters.fromExtension, convertParams.parameters.toExtension]);

  const handleConvert = async () => {
    try {
      await convertOperation.executeOperation(convertParams.parameters, selectedFiles);
      if (convertOperation.files && onComplete) {
        onComplete(convertOperation.files);
      }
    } catch (error) {
      if (onError) {
        onError(error instanceof Error ? error.message : "Convert operation failed");
      }
    }
  };

  const handleThumbnailClick = (file: File) => {
    onPreviewFile?.(file);
    sessionStorage.setItem("previousMode", "convert");
  };

  const handleSettingsReset = () => {
    skipNextSelectionResetRef.current = false;
    convertOperation.resetResults();
    onPreviewFile?.(null);
  };

  const handleUndo = async () => {
    await convertOperation.undoOperation();
    onPreviewFile?.(null);
  };

  const eligibleFiles = convertOperation.getEligibleFiles?.(convertParams.parameters, selectedFiles) ?? selectedFiles;

  return createToolFlow({
    files: {
      selectedFiles: eligibleFiles,
      isCollapsed: hasResults,
    },
    steps: [
      {
        title: t("convert.settings", "Settings"),
        isCollapsed: settingsCollapsed,
        onCollapsedClick: settingsCollapsed ? handleSettingsReset : undefined,
        content: (
          <Text size="sm" data-testid="docwize-pdf-to-word">
            {t("docwize.convert.pdfToWordHint", "Turns each selected PDF into a Word document (.docx) on this computer.")}
          </Text>
        ),
      },
    ],
    executeButton: {
      text: t("docwize.convert.pdfToWord", "PDF to Word"),
      loadingText: t("convert.converting", "Converting..."),
      onClick: handleConvert,
      isVisible: !hasResults,
      endpointEnabled: endpointEnabled,
      paramsValid: convertParams.validateParameters(),
      testId: "convert-button",
    },
    review: {
      isVisible: hasResults,
      operation: convertOperation,
      title: t("convert.conversionResults", "Conversion Results"),
      onFileClick: handleThumbnailClick,
      onUndo: handleUndo,
      testId: "conversion-results",
    },
  });
};

// Static method to get the operation hook for automation
Convert.tool = () => useConvertOperation;

export default Convert as ToolComponent;
