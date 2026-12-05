import type { FileId } from "@editor/types/file";
import type { StirlingFileStub } from "@editor/types/fileContext";

/**
 * DocWize keeps every file on this computer. Uploading to a server was
 * removed; these stay only so older call sites fail with a clear message.
 */
const LOCAL_ONLY = "DocWize keeps your files on this computer only.";

export async function uploadHistoryChain(
  _originalFileId: FileId,
  _existingRemoteId?: number,
): Promise<{ remoteId: number; updatedAt: number; chain: StirlingFileStub[] }> {
  throw new Error(LOCAL_ONLY);
}

export async function uploadHistoryChains(
  _originalFileIds: FileId[],
  _existingRemoteId?: number,
): Promise<{ remoteId: number; updatedAt: number; chain: StirlingFileStub[] }> {
  throw new Error(LOCAL_ONLY);
}
