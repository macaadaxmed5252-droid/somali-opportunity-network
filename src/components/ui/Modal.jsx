import { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";
import { cx } from "../../lib/cx.js";
import { useT } from "../../lib/i18n.js";

/**
 * Modal dialog on the native <dialog> element: the browser provides the focus trap, Escape,
 * inert background and top layer. On open, focus goes to the heading (so a stray Enter cannot
 * trigger an action, as in the official runtime's own dialog); on close, focus returns to
 * where it was.
 *
 * Props: open, onClose, title, description, children (body), footer (actions).
 */
export function Modal({ open, onClose, title, description, footer, children, className }) {
  const { t } = useT();
  const ref = useRef(null);
  const headingRef = useRef(null);
  const returnFocus = useRef(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      returnFocus.current = document.activeElement;
      dialog.showModal();
      headingRef.current?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const handleClose = () => {
      // The browser sends "close" a moment later. If the dialog has been opened again by then,
      // the event belongs to the earlier opening and must not answer this one (T14, QA-05).
      if (dialog.open) return;
      returnFocus.current?.focus?.();
      if (open) onClose?.();
    };
    dialog.addEventListener("close", handleClose);
    return () => dialog.removeEventListener("close", handleClose);
  }, [open, onClose]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      className={cx(
        "m-auto w-[min(32rem,calc(100%-2rem))] rounded-2xl border border-line bg-surface p-0 text-ink shadow-overlay",
        "backdrop:bg-charcoal/80",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-4 border-b border-line px-6 pt-5 pb-4">
        <div className="flex flex-col gap-1">
          <h2 id={titleId} ref={headingRef} tabIndex={-1} className="text-2xl outline-none">
            {title}
          </h2>
          {description && (
            <p id={descId} className="text-sm text-ink-muted">
              {description}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => ref.current?.close()}
          className="-mt-1 -mr-2 inline-flex size-11 shrink-0 items-center justify-center rounded-md text-ink-strong hover:bg-sunken"
        >
          <X aria-hidden="true" className="size-5" />
          <span className="sr-only">{t("Close dialog")}</span>
        </button>
      </div>
      {children && <div className="px-6 py-5">{children}</div>}
      {footer && (
        <div className="flex flex-wrap justify-end gap-3 border-t border-line bg-canvas px-6 py-4">
          {footer}
        </div>
      )}
    </dialog>
  );
}
