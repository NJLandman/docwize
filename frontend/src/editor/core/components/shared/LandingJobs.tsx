import { useTranslation } from "react-i18next";
import { Icon, type IconName } from "@editor/ui/Icon";
import { useToolWorkflow } from "@editor/contexts/ToolWorkflowContext";
import type { ToolId } from "@editor/types/toolId";

const JOBS: {
  id: ToolId;
  icon: IconName;
  labelKey: string;
  fallback: string;
}[] = [
  {
    id: "pdfTextEditor",
    icon: "square-pen",
    labelKey: "docwize.home.editPdf",
    fallback: "Edit PDF",
  },
  {
    id: "sign",
    icon: "signature",
    labelKey: "docwize.home.sign",
    fallback: "Sign",
  },
  {
    id: "formFill",
    icon: "clipboard-pen-line",
    labelKey: "docwize.home.fillAndSign",
    fallback: "Fill & Sign",
  },
  {
    id: "redact",
    icon: "redact",
    labelKey: "docwize.home.redact",
    fallback: "Redact",
  },
  {
    id: "compress",
    icon: "shrink",
    labelKey: "docwize.home.compress",
    fallback: "Compress",
  },
  {
    id: "convert",
    icon: "file-convert",
    labelKey: "docwize.home.pdfToWord",
    fallback: "PDF to Word",
  },
];

export function LandingJobs() {
  const { t } = useTranslation();
  const { handleToolSelect } = useToolWorkflow();

  return (
    <div className="landing-jobs" role="list">
      {JOBS.map((job) => (
        <button
          key={job.id}
          type="button"
          role="listitem"
          className="landing-job"
          onClick={() => handleToolSelect(job.id)}
        >
          <Icon name={job.icon} size="1.5rem" />
          <span>{t(job.labelKey, job.fallback)}</span>
        </button>
      ))}
    </div>
  );
}
