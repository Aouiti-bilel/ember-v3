import type { ReactNode } from "react";
import { PrimaryNavigation } from "./primary-navigation";
import { CustomizerProvider } from "./customizer-provider";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="app-shell">
      <a className="app-skip-link" href="#main-content">Skip to content</a>
      <CustomizerProvider>
        <PrimaryNavigation>{children}</PrimaryNavigation>
      </CustomizerProvider>
    </div>
  );
}
