import { useId } from "react";
import { CircleAlert } from "lucide-react";
import { cx } from "../../lib/cx.js";
import { useT } from "../../lib/i18n.js";

const control =
  "block w-full rounded-lg border bg-surface shadow-raised transition-shadow focus-visible:shadow-glow px-3 text-base text-ink placeholder:text-ink-muted " +
  "min-h-11 transition-colors duration-(--duration-fast) " +
  "focus-visible:border-action disabled:cursor-not-allowed disabled:bg-sunken disabled:text-ink-muted";

function FieldShell({ id, label, hint, error, required, children }) {
  const { t } = useT();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-ink-strong">
        {label}
        {required && (
          <span className="text-ink-muted">
            {" "}
            <span aria-hidden="true">*</span>
            <span className="sr-only">{t("(required)")}</span>
          </span>
        )}
      </label>
      {hint && (
        <p id={hintId} className="text-sm text-ink-muted">
          {hint}
        </p>
      )}
      {children({ describedBy: cx(hintId, errorId) || undefined, invalid: Boolean(error) })}
      {error && (
        <p id={errorId} className="flex items-start gap-1.5 text-sm font-medium text-danger">
          <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}

/** Text input with a visible label, optional hint, and an error tied by aria-describedby. */
export function TextField({ label, hint, error, required, className, id: idProp, ...props }) {
  const autoId = useId();
  const id = idProp || autoId;
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} required={required}>
      {({ describedBy, invalid }) => (
        <input
          id={id}
          required={required}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          className={cx(control, invalid ? "border-danger" : "border-line-strong", className)}
          {...props}
        />
      )}
    </FieldShell>
  );
}

/** Native select (keyboard and screen-reader friendly by default). `options`: [{ value, label }]. */
export function SelectField({ label, hint, error, required, options, className, id: idProp, ...props }) {
  const autoId = useId();
  const id = idProp || autoId;
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} required={required}>
      {({ describedBy, invalid }) => (
        <select
          id={id}
          required={required}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          className={cx(control, "pr-8", invalid ? "border-danger" : "border-line-strong", className)}
          {...props}
        >
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      )}
    </FieldShell>
  );
}

/** Multi-line text input with the same label, hint and error wiring as TextField. */
export function TextAreaField({ label, hint, error, required, className, id: idProp, rows = 3, ...props }) {
  const autoId = useId();
  const id = idProp || autoId;
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} required={required}>
      {({ describedBy, invalid }) => (
        <textarea
          id={id}
          rows={rows}
          required={required}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          className={cx(
            control,
            "resize-y py-2.5",
            invalid ? "border-danger" : "border-line-strong",
            className,
          )}
          {...props}
        />
      )}
    </FieldShell>
  );
}
