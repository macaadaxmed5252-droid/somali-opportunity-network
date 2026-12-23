import { Button, Modal } from "../ui";
import { useActionApproval } from "../../hooks/useActionApproval.js";
import { useT } from "../../lib/i18n.js";

/**
 * The visitor's approval for a website action that changes something, such as the assistant
 * saving an opportunity. Shows what will change, where, and the exact call. Only the approve
 * button approves; closing the dialog any other way declines.
 */
export function ActionApprovalDialog() {
  const { t } = useT();
  const { request, answer } = useActionApproval();
  return (
    <Modal
      open={!!request}
      onClose={() => answer(false)}
      title={request?.title ?? ""}
      description={request?.summary}
      footer={
        request && (
          <>
            <Button variant="secondary" onClick={() => answer(false)}>
              {request.declineLabel || t("Don't allow")}
            </Button>
            <Button onClick={() => answer(true)} data-testid="approve-action">
              {request.approveLabel || t("Allow")}
            </Button>
          </>
        )
      }
    >
      {request && (
        <>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
            {request.details.map((d) => (
              <div key={d.label} className="contents">
                <dt className="font-medium text-ink-strong">{d.label}</dt>
                <dd>{d.value}</dd>
              </div>
            ))}
          </dl>
          <details className="mt-4 text-sm">
            <summary className="cursor-pointer text-ink-muted">{t("Technical details")}</summary>
            <p className="mt-2">
              {t("Action")} <code className="font-mono">{request.action}</code> {t("on")}{" "}
              <span className="font-mono">{request.origin}</span>
            </p>
            <pre className="mt-2 overflow-x-auto rounded-md bg-sunken p-3 font-mono text-xs">
              {JSON.stringify(request.arguments, null, 2)}
            </pre>
          </details>
        </>
      )}
    </Modal>
  );
}
