import type {
  CloudProvider,
  ConnectedAccount,
  ConnectOutcome,
} from "@editor/services/connectedAccountsService";
import type { AppConfig } from "@editor/types/appConfig";

/** DocWize: no cloud accounts, ever. Everything here reports "none". */
export function accountConnectionsOffered(
  _config: AppConfig | null | undefined,
): boolean {
  return false;
}

export function refreshConnectedAccounts(): Promise<void> {
  return Promise.resolve();
}

export function clearConnectedAccounts() {}

export function connectedAccountFor(
  _provider: CloudProvider,
): ConnectedAccount | undefined {
  return undefined;
}

export function latestConnectedAccounts(): ConnectedAccount[] {
  return [];
}

export async function ensureConnectedAccount(
  _provider: CloudProvider,
  _connect: (provider: CloudProvider) => Promise<ConnectOutcome>,
): Promise<{ account?: ConnectedAccount; outcome?: ConnectOutcome }> {
  return { outcome: "error" };
}

export interface UseConnectedAccounts {
  available: (provider: CloudProvider) => boolean;
  accounts: ConnectedAccount[];
  accountFor: (provider: CloudProvider) => ConnectedAccount | undefined;
  loaded: boolean;
  connect: (provider: CloudProvider) => Promise<ConnectOutcome>;
  disconnect: (id: number) => Promise<void>;
  refresh: () => Promise<void>;
}

const NONE: UseConnectedAccounts = {
  available: () => false,
  accounts: [],
  accountFor: () => undefined,
  loaded: true,
  connect: async () => "error",
  disconnect: async () => {},
  refresh: async () => {},
};

export function useConnectedAccounts(): UseConnectedAccounts {
  return NONE;
}
