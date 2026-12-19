import { useRef } from "react";
import { Outlet, ScrollRestoration } from "react-router";
import { ActionApprovalDialog } from "../components/layout/ActionApprovalDialog.jsx";
import { RouteProgress } from "../components/layout/RouteProgress.jsx";
import { SiteFooter } from "../components/layout/SiteFooter.jsx";
import { SiteHeader } from "../components/layout/SiteHeader.jsx";
import { useAccountSync } from "../hooks/useAccount.js";
import { useRouteFocus } from "../hooks/useRouteFocus.js";

// Shell shared by every page: header, route progress, main content, footer.
// The assistant dock (T9) will mount here, so it survives route changes.
export function RootLayout() {
  const mainRef = useRef(null);
  useRouteFocus(mainRef);
  useAccountSync(); // optional accounts: keeps this browser in step with the visitor's account
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <RouteProgress />
      <main id="main" ref={mainRef} tabIndex={-1} className="flex-1 outline-none">
        <Outlet />
      </main>
      <SiteFooter />
      <ActionApprovalDialog />
      <ScrollRestoration />
    </div>
  );
}
