export interface SharingEnabledResult {
  sharingEnabled: boolean;
  shareLinksEnabled: boolean;
}

/** DocWize: files never leave this computer, so sharing is always off. */
export function useSharingEnabled(): SharingEnabledResult {
  return { sharingEnabled: false, shareLinksEnabled: false };
}
