import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { useFileHandler } from "@editor/hooks/useFileHandler";
import { useDropzoneFiles } from "@editor/hooks/useDropzoneFiles";
import { openFilesFromDisk } from "@editor/services/openFilesFromDisk";
import { Logo } from "@editor/ui/Logo";
import { LandingActions } from "@editor/components/shared/LandingActions";
import { LandingJobs } from "@editor/components/shared/LandingJobs";
import { LandingRecentFiles } from "@editor/components/shared/LandingRecentFiles";
import "@editor/components/shared/LandingPage.css";

const LandingPage = () => {
  const { t } = useTranslation();
  const { addFiles } = useFileHandler();
  const getDroppedFiles = useDropzoneFiles();
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const addOpenedFiles = async (files: File[]) => {
    if (files.length > 0) {
      await addFiles(files);
    }
  };

  const handleNativeOpenClick = async () => {
    const files = await openFilesFromDisk({
      multiple: true,
      onFallbackOpen: () => fileInputRef.current?.click(),
    });
    await addOpenedFiles(files);
  };

  const handleFileSelect = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    await addOpenedFiles(Array.from(event.target.files || []));
    event.target.value = "";
  };

  return (
    <div
      className={`landing-page${isDragging ? " landing-page--dragging" : ""}`}
      onDragEnter={(event) => {
        event.preventDefault();
        setIsDragging(true);
      }}
      onDragOver={(event) => {
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
      }}
      onDragLeave={(event) => {
        if (event.currentTarget.contains(event.relatedTarget as Node)) return;
        setIsDragging(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setIsDragging(false);
        void getDroppedFiles(event.nativeEvent).then((items) =>
          addOpenedFiles(items.filter((item) => item instanceof File)),
        );
      }}
    >
      <div className="landing-page-inner">
        <Logo
          variant="iconAndText"
          orientation="vertical"
          iconHeight="4.5rem"
          textHeight="2.25rem"
          gap="0.85rem"
          className="landing-logo-enter"
        />

        <p className="landing-subtitle landing-actions-enter">
          {t(
            "docwize.home.dropHint",
            "Drop a PDF here, or open one from this computer.",
          )}
        </p>

        <div className="landing-actions-enter">
          <LandingActions
            fileInputRef={fileInputRef}
            onOpenClick={() => void handleNativeOpenClick()}
            onFileSelect={handleFileSelect}
          />
        </div>

        <div className="landing-actions-enter">
          <LandingJobs />
        </div>

        <div className="landing-actions-enter">
          <LandingRecentFiles />
        </div>
      </div>
    </div>
  );
};

export default LandingPage;
