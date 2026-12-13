import { useCallback, useEffect, useState } from "react";
import { loadApproval } from "../services/approvalClient.js";

/**
 * Installs the page as the approver for website actions that change something (see
 * public/core/action-approval.js). Returns the request waiting for the visitor, or null, and
 * answer(approved). The runtime's timeout aborts the request and closes the dialog. While no
 * page component is mounted, the approval module declines every request.
 */
export function useActionApproval() {
  const [pending, setPending] = useState(null); // { request, resolve }

  useEffect(() => {
    let uninstall = null;
    let active = true;
    loadApproval().then(
      (module) => {
        if (!active) return;
        uninstall = module.setApprover(
          (request, signal) =>
            new Promise((resolve) => {
              const finish = (approved) => {
                setPending(null);
                resolve(approved);
              };
              signal.addEventListener("abort", () => finish(false), { once: true });
              setPending({ request, resolve: finish });
            }),
        );
      },
      () => {}, // without the module the save action cannot run, so there is nothing to approve
    );
    return () => {
      active = false;
      uninstall?.();
    };
  }, []);

  const answer = useCallback((approved) => pending?.resolve(approved === true), [pending]);
  return { request: pending?.request ?? null, answer };
}
