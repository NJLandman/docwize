import { describe, expect, test, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MantineProvider } from "@mantine/core";
import ManualRedactionControls from "@editor/components/tools/redact/ManualRedactionControls";

const applyChanges = vi.fn();

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (_k: string, fallback: string) => fallback }),
}));
vi.mock("@editor/contexts/RedactionContext", () => ({
  useRedaction: () => ({
    activateManualRedact: vi.fn(),
    redactionsApplied: true,
    commitAllPending: vi.fn(),
    setActiveType: vi.fn(),
    setManualRedactColor: vi.fn(),
  }),
  useRedactionMode: () => ({
    pendingCount: 1,
    activeType: "redactSelection",
    isBridgeReady: true,
    isRedacting: true,
    manualRedactColor: "#000000",
  }),
}));
vi.mock("@editor/contexts/ViewerContext", () => ({
  useViewer: () => ({
    isAnnotationMode: false,
    setAnnotationMode: vi.fn(),
    applyChanges,
    activeFileIndex: 0,
  }),
}));
vi.mock("@editor/contexts/SignatureContext", () => ({
  useSignature: () => ({ signatureApiRef: { current: null } }),
}));
vi.mock("@editor/contexts/NavigationContext", () => ({
  useNavigationGuard: () => ({
    showNavigationWarning: false,
    hasUnsavedChanges: true,
  }),
}));

describe("ManualRedactionControls save", () => {
  test("Save is usable again after the redaction check blocks the save", async () => {
    applyChanges.mockRejectedValueOnce(new Error("Text can still be read"));
    render(
      <MantineProvider>
        <ManualRedactionControls />
      </MantineProvider>,
    );
    const save = screen.getByRole("button", { name: /Save Changes/ });
    fireEvent.click(save);
    expect(applyChanges).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(save).not.toHaveAttribute("data-loading"));
    expect(save).not.toBeDisabled();

    applyChanges.mockResolvedValueOnce(undefined);
    fireEvent.click(save);
    await waitFor(() => expect(applyChanges).toHaveBeenCalledTimes(2));
  });
});
