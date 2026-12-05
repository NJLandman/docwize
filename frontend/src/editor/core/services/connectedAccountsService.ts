/**
 * DocWize: there are no cloud accounts. Google Drive and OneDrive links were
 * removed; these types stay so the file screens still compile.
 */
export type CloudProvider = "microsoft" | "google";

export interface ConnectedAccount {
  id: number;
  provider: CloudProvider;
  email: string | null;
  displayName: string | null;
  status: "CONNECTED" | "NEEDS_RECONNECT";
  personal: boolean;
}

export interface ConnectedAccountsState {
  providers: Record<CloudProvider, boolean>;
  accounts: ConnectedAccount[];
}

export type ConnectOutcome = "connected" | "cancelled" | "error" | "closed";
