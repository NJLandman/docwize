import React from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@editor/ui/Button";
import { Icon } from "@editor/ui/Icon";

type LandingActionsProps = {
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  onOpenClick: () => void;
  onFileSelect: (event: React.ChangeEvent<HTMLInputElement>) => void;
};

export function LandingActions({
  fileInputRef,
  onOpenClick,
  onFileSelect,
}: LandingActionsProps) {
  const { t } = useTranslation();

  return (
    <>
      <div className="landing-open-row">
        <Button
          variant="secondary"
          fat
          leftSection={<Icon name="folder-open" size="1rem" />}
          onClick={(event) => {
            event.stopPropagation();
            onOpenClick();
          }}
        >
          {t("docwize.home.openPdf", "Open a PDF")}
        </Button>
      </div>
      <input
        ref={fileInputRef}
        data-testid="landing-file-input"
        type="file"
        accept="application/pdf,.pdf"
        multiple
        onChange={onFileSelect}
        style={{ display: "none" }}
      />
    </>
  );
}
