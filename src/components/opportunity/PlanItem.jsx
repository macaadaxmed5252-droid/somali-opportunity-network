import { Link } from "react-router";
import { ArrowRight, CalendarClock, ExternalLink } from "lucide-react";
import { Badge } from "../ui";
import { categoryLabel, isDemo } from "./format.js";
import { DemoBadge } from "./OpportunityMeta.jsx";
import { ReadinessSummary } from "./ReadinessPanel.jsx";
import { SaveButton } from "./SaveButton.jsx";
import { formatDate } from "../../lib/dates.js";
import { tr, useT } from "../../lib/i18n.js";

const DEADLINE_TONE = { soon: "warning", open: "success", closed: "danger", no_date: "neutral" };
const NO_DATE_TEXT = {
  rolling: "Rolling: apply any time",
  none: "No deadline",
  varies: "Deadline varies by programme",
  not_announced: "Next deadline not announced",
  not_stated: "Deadline not stated",
};

function deadlineLabel(deadline) {
  if (deadline.status === "closed")
    return deadline.date
      ? tr("Closed on {date}", { date: formatDate(deadline.date) })
      : tr("Closed for this round");
  if (deadline.status === "no_date") return tr(NO_DATE_TEXT[deadline.type] ?? NO_DATE_TEXT.not_stated);
  const days =
    deadline.daysLeft === 0
      ? tr("closes today")
      : deadline.daysLeft === 1
        ? tr("1 day left")
        : tr("{n} days left", { n: deadline.daysLeft });
  return `${formatDate(deadline.date)} · ${days}`;
}

/**
 * One saved opportunity as a plan: deadline, how the profile compares, the documents the
 * provider names (the visitor ticks what is ready) and one next step.
 */
export function PlanItem({ item, onToggle, disabled = false }) {
  const { t } = useT();
  const { record, deadline, documents, documentsDone, readiness, nextStep } = item;
  const demo = isDemo(record);
  const docsId = `plan-docs-${record.id}`;
  return (
    <article className="plan-item" data-testid="plan-item" data-deadline={deadline.status}>
      <div className="plan-item-head">
        <div className="min-w-0">
          <p className="plan-item-kicker">
            {categoryLabel(record.category)} · {record.provider}
          </p>
          <h3 className="mt-1 text-xl">
            <Link to={`/opportunities/${record.id}`} className="no-underline hover:underline">
              {record.title}
            </Link>
          </h3>
        </div>
        <Badge tone={DEADLINE_TONE[deadline.status]} icon={CalendarClock}>
          {deadline.date && deadline.status !== "no_date" ? (
            <time dateTime={deadline.date}>{deadlineLabel(deadline)}</time>
          ) : (
            deadlineLabel(deadline)
          )}
        </Badge>
      </div>
      {demo && <DemoBadge />}
      <ReadinessSummary readiness={readiness} />

      {documents.length > 0 ? (
        <fieldset className="plan-docs" aria-describedby={`${docsId}-count`}>
          <legend className="plan-docs-legend">
            {t("Documents to prepare")}
            <span id={`${docsId}-count`} className="plan-docs-count">
              {t("{done} of {total} ready", { done: documentsDone, total: documents.length })}
            </span>
          </legend>
          <div
            className="plan-progress"
            role="progressbar"
            aria-label={t("Documents ready for {title}", { title: record.title })}
            aria-valuemin={0}
            aria-valuemax={documents.length}
            aria-valuenow={documentsDone}
          >
            <span style={{ width: `${(documentsDone / documents.length) * 100}%` }} />
          </div>
          <ul className="mt-3 flex flex-col gap-2">
            {documents.map((d) => (
              <li key={d.name}>
                <label className="plan-doc">
                  <input
                    type="checkbox"
                    checked={d.done}
                    disabled={disabled}
                    onChange={(event) => onToggle(record.id, d.name, event.target.checked)}
                  />
                  <span>
                    <span className="plan-doc-name">{d.name}</span>
                    {d.note && <span className="plan-doc-note">{d.note}</span>}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
      ) : (
        <p className="text-sm text-ink-muted">
          {t("No document list is recorded here. The official page lists what to send.")}
        </p>
      )}

      <p className="plan-next" data-testid="plan-next" data-kind={nextStep.kind}>
        <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
        <span>
          <span className="font-semibold text-ink-strong">{t("Next step:")} </span>
          {t(nextStep.text)}
        </span>
      </p>

      <div className="plan-item-actions">
        {demo ? (
          <span className="text-sm text-ink-muted">{t("Example address, not a real page")}</span>
        ) : (
          <a
            href={record.officialUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm font-medium"
          >
            {t("Official page")}
            <ExternalLink aria-hidden="true" className="ml-1 inline size-3.5" />
            <span className="sr-only"> {t("for {title} (opens in a new tab)", { title: record.title })}</span>
          </a>
        )}
        <SaveButton id={record.id} title={record.title} />
      </div>
    </article>
  );
}
