import apiClient from "@editor/services/apiClient";

/**
 * DocWize: areas redacted in the screens are removed by the PDF engine in this
 * window. Before the saved result replaces the file, the server reopens it and
 * checks that no text can still be read inside any of those areas.
 */
export interface RedactedArea {
  /** 0-based page index. */
  page: number;
  /** Top-left origin, PDF points. */
  x: number;
  y: number;
  width: number;
  height: number;
}

interface PendingRect {
  origin: { x: number; y: number };
  size: { width: number; height: number };
}

interface PendingItem {
  page: number;
  rect: PendingRect;
  kind: string;
  rects?: PendingRect[];
}

let committed: RedactedArea[] = [];

function toArea(page: number, r: PendingRect): RedactedArea {
  return {
    page,
    x: r.origin.x,
    y: r.origin.y,
    width: r.size.width,
    height: r.size.height,
  };
}

/** Call with the pending marks just before they are committed. */
export function rememberCommittedRedactions(
  pending: Record<number, PendingItem[]> | undefined | null,
): void {
  if (!pending) return;
  for (const items of Object.values(pending)) {
    for (const item of items ?? []) {
      const rects =
        item.kind === "text" && item.rects?.length ? item.rects : [item.rect];
      for (const r of rects) {
        if (r) committed.push(toArea(item.page, r));
      }
    }
  }
}

/**
 * Throws (and keeps the list) when the saved file still has readable text in a
 * redacted area; clears the list once the file is clean.
 */
export async function verifyRedactedFile(file: File): Promise<void> {
  if (committed.length === 0) return;
  const form = new FormData();
  form.append("fileInput", file);
  form.append("areas", JSON.stringify(committed));
  try {
    await apiClient.post("/api/v1/security/verify-redaction", form);
  } catch (err: unknown) {
    const message =
      (err as { response?: { data?: { message?: string } } })?.response?.data
        ?.message ??
      "DocWize could not check the redaction, so the file was not changed.";
    throw new Error(message);
  }
  committed = [];
}
