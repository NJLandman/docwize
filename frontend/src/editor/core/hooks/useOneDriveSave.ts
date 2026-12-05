import type { SaveTarget } from "@editor/services/saveTargets";
import type { StirlingFileStub } from "@editor/types/fileContext";
import type { FileId } from "@editor/types/file";

export interface OneDriveSave {
  available: boolean;
  saving: FileId | null;
  /** Save's view of OneDrive; null when editor saves to OneDrive are off. */
  target: SaveTarget | null;
  save: (stub: StirlingFileStub, file?: File) => Promise<boolean>;
  saveCopy: (stub: StirlingFileStub, file?: File) => Promise<boolean>;
  canSaveToFolder: boolean;
  saveToFolder: (stub: StirlingFileStub, file?: File) => Promise<void>;
  openInOneDrive: (stub: StirlingFileStub) => void;
}

export const CONNECTED_ACCOUNTS_SETTINGS_PATH = "/settings/connectedAccounts";

const OFF: OneDriveSave = {
  available: false,
  saving: null,
  target: null,
  save: async () => false,
  saveCopy: async () => false,
  canSaveToFolder: false,
  saveToFolder: async () => {},
  openInOneDrive: () => {},
};

/** DocWize: no OneDrive. */
export function useOneDriveSave(): OneDriveSave {
  return OFF;
}
