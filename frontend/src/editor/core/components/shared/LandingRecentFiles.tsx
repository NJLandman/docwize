import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useFilesPage } from "@editor/contexts/FilesPageContext";
import { useFileActions } from "@editor/contexts/file/fileHooks";
import { useViewer } from "@editor/contexts/ViewerContext";
import { useNavigationActions } from "@editor/contexts/NavigationContext";
import { alert } from "@editor/components/toast";
import type { StirlingFileStub } from "@editor/types/fileContext";

const RECENT_LIMIT = 8;

export function LandingRecentFiles() {
  const { t } = useTranslation();
  const { allFiles, loading } = useFilesPage();
  const { actions: fileActions } = useFileActions();
  const { setActiveFileId } = useViewer();
  const { actions: navActions } = useNavigationActions();

  const recent = useMemo(() => {
    return allFiles
      .filter((file) => file.isLeaf)
      .slice()
      .sort((a, b) => b.lastModified - a.lastModified)
      .slice(0, RECENT_LIMIT);
  }, [allFiles]);

  if (loading || recent.length === 0) {
    return null;
  }

  const openFile = async (file: StirlingFileStub) => {
    try {
      await fileActions.addStirlingFileStubs([file], { selectFiles: true });
      setActiveFileId(file.id);
      navActions.setWorkbench("viewer");
    } catch (cause) {
      alert({
        alertType: "error",
        title: t("docwize.home.openRecentError", "Couldn't open that file"),
        body:
          cause instanceof Error
            ? cause.message
            : t(
                "docwize.home.openRecentErrorHint",
                "Try opening it again from this computer.",
              ),
        expandable: false,
        durationMs: 5000,
      });
    }
  };

  return (
    <section className="landing-recent" aria-label={t("docwize.home.recent", "Recent files")}>
      <h2 className="landing-recent-title">
        {t("docwize.home.recent", "Recent files")}
      </h2>
      <p className="landing-recent-hint">
        {t("docwize.home.recentHint", "Stored only on this computer.")}
      </p>
      <ul className="landing-recent-list">
        {recent.map((file) => (
          <li key={file.id}>
            <button
              type="button"
              className="landing-recent-item"
              onClick={() => void openFile(file)}
            >
              {file.name}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
