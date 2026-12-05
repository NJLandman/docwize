import type { ReactNode } from "react";
import { useAppConfig } from "@editor/contexts/AppConfigContext";

/**
 * Mount once in each app's main routes, below its config and theme providers.
 * DocWize has no accounts and no analytics, so there is no login wait, no login
 * agreement, no password or two-factor setup and no analytics question.
 */
export function StartupPrompts({ children }: { children?: ReactNode } = {}) {
  const { config } = useAppConfig();

  if (!config) {
    return null;
  }

  return <>{children}</>;
}
