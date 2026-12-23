import { Link } from "react-router";
import { CircleCheck, CircleHelp, CircleX, ExternalLink, FileText, UserRound } from "lucide-react";
import { Badge } from "../ui";
import { useProfile } from "../../hooks/useProfile.js";
import { useT } from "../../lib/i18n.js";

// One status per requirement. The meaning is in the words, never in colour alone.
const READINESS_LABELS = {
  met: { label: "Met", tone: "success", icon: CircleCheck },
  not_met: { label: "Not met", tone: "danger", icon: CircleX },
  unknown: { label: "Check yourself", tone: "neutral", icon: CircleHelp },
};

const VERDICT_LABELS = {
  meets_all_listed: { label: "Meets every listed requirement", tone: "success", icon: CircleCheck },
  partly_known: { label: "Some to check yourself", tone: "neutral", icon: CircleHelp },
  misses_some: { label: "Misses a listed requirement", tone: "danger", icon: CircleX },
};

function Source({ url, demo }) {
  const { t } = useT();
  if (demo) return <span className="text-sm text-ink-muted">{t("Example address, not a real page")}</span>;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="text-sm">
      {t("Provider's page")}
      <ExternalLink aria-hidden="true" className="ml-1 inline size-3.5" />
      <span className="sr-only"> {t("(opens in a new tab)")}</span>
    </a>
  );
}

/** A short line for cards and lists: how the profile compares, or nothing. */
export function ReadinessSummary({ readiness }) {
  const { t } = useT();
  if (!readiness || readiness.verdict === "none_recorded") return null;
  const verdict = VERDICT_LABELS[readiness.verdict];
  return (
    <p className="flex flex-wrap items-center gap-2 text-sm">
      <Badge tone={verdict.tone} icon={verdict.icon}>
        {t(verdict.label)}
      </Badge>
      <span>
        {t("{met} of {total} met", { met: readiness.met, total: readiness.total })}
        {readiness.notMet > 0 && t(", {n} not met", { n: readiness.notMet })}
        {readiness.unknown > 0 && t(", {n} to check", { n: readiness.unknown })}
      </span>
    </p>
  );
}

/**
 * The opportunity's published entry requirements, each with the provider's wording and page.
 * With a saved profile, each one also shows whether the profile meets it (T18).
 */
export function ReadinessPanel({ record, demo = false }) {
  const { t } = useT();
  const { profile, api } = useProfile();
  if (!record.requirements?.length) return null;
  const readiness = api && profile ? api.evaluateReadiness(record, profile) : null;
  return (
    <section aria-labelledby="requirements-title" data-testid="readiness-panel">
      <h2 id="requirements-title" className="text-2xl">
        {t("Entry requirements")}
      </h2>
      {readiness ? (
        <div className="mt-3 flex flex-col gap-2">
          <ReadinessSummary readiness={readiness} />
          <p className="max-w-prose text-sm">
            {t("Compared with")} <Link to="/profile">{t("your profile")}</Link>.{" "}
            {t("This is not a decision: only the provider decides who is accepted.")}
          </p>
        </div>
      ) : (
        <p className="mt-3 max-w-prose text-sm">
          <UserRound aria-hidden="true" className="mr-1 inline size-4" />
          <Link to="/profile">{t("Fill in your profile")}</Link>{" "}
          {t("to see which of these you meet. It stays in this browser.")}
        </p>
      )}
      <ul className="mt-4 flex flex-col gap-3">
        {record.requirements.map((q, index) => {
          const item = readiness?.items[index];
          const status = item ? READINESS_LABELS[item.status] : null;
          return (
            <li
              key={`${q.kind}-${index}`}
              className="rounded-xl border border-line/60 bg-surface p-4 shadow-card"
            >
              {status && (
                <Badge tone={status.tone} icon={status.icon} className="mb-2">
                  {t(status.label)}
                </Badge>
              )}
              <p className="max-w-prose">“{q.text}”</p>
              {item && <p className="mt-1 max-w-prose text-sm">{t(item.reason)}</p>}
              <p className="mt-1">
                <Source url={q.sourceUrl} demo={demo} />
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** The application documents the provider names, each with its page. */
export function DocumentsList({ record, demo = false }) {
  const { t } = useT();
  if (!record.documents?.length) return null;
  return (
    <section aria-labelledby="documents-title">
      <h2 id="documents-title" className="text-2xl">
        {t("Documents to prepare")}
      </h2>
      <p className="mt-3 max-w-prose text-sm">
        {t("The documents the provider names. Its own list may be longer: check it before you apply.")}
      </p>
      <ul className="mt-4 flex flex-col gap-3">
        {record.documents.map((d) => (
          <li key={d.name} className="flex gap-3">
            <FileText aria-hidden="true" className="mt-1 size-4 shrink-0 text-ink-muted" />
            <div>
              <p className="font-medium text-ink-strong">{d.name}</p>
              {d.note && <p className="max-w-prose text-sm">{d.note}</p>}
              <Source url={d.sourceUrl} demo={demo} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
