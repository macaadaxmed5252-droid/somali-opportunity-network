import { useState } from "react";
import { Link } from "react-router";
import { ArrowUpRight, CircleCheck, CircleHelp, CircleX, Target } from "lucide-react";
import { useOpportunityStore } from "../../hooks/useOpportunityStore.js";
import { Alert, Button, Spinner } from "../ui";
import { ReadinessSummary } from "./ReadinessPanel.jsx";
import { useT } from "../../lib/i18n.js";

const GROUPS = [
  { key: "meets_all_listed", label: "Meets all", detail: "Every listed requirement met", icon: CircleCheck },
  { key: "partly_known", label: "To check", detail: "More information needed", icon: CircleHelp },
  {
    key: "misses_some",
    label: "Missing requirements",
    detail: "At least one requirement not met",
    icon: CircleX,
  },
];

export function ProfileComparison({ api, profile, hasAnswers }) {
  const { t } = useT();
  const { store, status, retry } = useOpportunityStore();
  const [filter, setFilter] = useState("all");
  const [expanded, setExpanded] = useState(false);
  const rows =
    status === "ready" && hasAnswers
      ? store
          .search({})
          .items.map((record) => ({ record, readiness: api.evaluateReadiness(record, profile) }))
          .filter(({ readiness }) => readiness.verdict !== "none_recorded")
          .sort((a, b) => api.compareReadiness(a.readiness, b.readiness))
      : [];
  const filtered = filter === "all" ? rows : rows.filter(({ readiness }) => readiness.verdict === filter);
  const shown = expanded ? filtered : filtered.slice(0, 6);
  function changeFilter(key) {
    setFilter(key);
    setExpanded(false);
  }
  return (
    <section className="profile-comparison" aria-labelledby="fit-title">
      <div className="comparison-heading">
        <span className="comparison-icon">
          <Target aria-hidden="true" className="size-6" />
        </span>
        <div>
          <p className="profile-kicker">{t("Opportunity insights")}</p>
          <h2 id="fit-title" className="text-3xl md:text-4xl">
            {t("How you compare")}
          </h2>
          <p className="mt-2 max-w-prose text-sm text-ink-muted">
            {t(
              "See how your saved details match published entry requirements. Providers make the final selection.",
            )}
          </p>
        </div>
      </div>
      {!hasAnswers ? (
        <div className="comparison-empty">
          <CircleHelp aria-hidden="true" className="size-6 text-ink-accent" />
          <div>
            <h3 className="text-lg">{t("Add your details to see comparisons")}</h3>
            <p className="mt-1 text-sm text-ink-muted">
              {t("Save any education, experience or English details to get started.")}
            </p>
            <a href="#profile-details" className="profile-side-link mt-3">
              {t("Edit profile details")} <ArrowUpRight aria-hidden="true" className="size-4" />
            </a>
          </div>
        </div>
      ) : status === "loading" ? (
        <Spinner label={t("Loading comparisons")} />
      ) : status === "error" ? (
        <Alert
          tone="error"
          title={t("Comparisons could not load")}
          action={
            <Button variant="secondary" onClick={retry}>
              {t("Try again")}
            </Button>
          }
        >
          {t("Check your connection and try again.")}
        </Alert>
      ) : (
        <>
          <div className="comparison-stats">
            {GROUPS.map(({ key, label, detail, icon: Icon }) => (
              <button
                type="button"
                key={key}
                className="comparison-stat"
                data-tone={key}
                aria-pressed={filter === key}
                onClick={() => changeFilter(filter === key ? "all" : key)}
              >
                <span className="comparison-stat-top">
                  <span className="comparison-stat-icon">
                    <Icon aria-hidden="true" className="size-5" />
                  </span>
                  <strong>{rows.filter(({ readiness }) => readiness.verdict === key).length}</strong>
                </span>
                <span className="font-semibold text-ink-strong">{t(label)}</span>
                <span className="text-xs text-ink-muted">{t(detail)}</span>
              </button>
            ))}
          </div>
          <div className="comparison-list-head">
            <h3 className="text-xl">{t("Opportunity results")}</h3>
            <button
              type="button"
              className="comparison-reset"
              aria-pressed={filter === "all"}
              onClick={() => changeFilter("all")}
            >
              {t("All results ({n})", { n: rows.length })}
            </button>
          </div>
          {shown.length ? (
            <ul className="comparison-list" data-testid="readiness-list">
              {shown.map(({ record, readiness }) => (
                <li key={record.id} className="comparison-result">
                  <div className="min-w-0 flex-1">
                    <p className="profile-kicker">{record.provider}</p>
                    <Link to={`/opportunities/${record.id}`} className="comparison-title">
                      {record.title}
                    </Link>
                    <div className="mt-3">
                      <ReadinessSummary readiness={readiness} />
                    </div>
                  </div>
                  <div className="comparison-result-end">
                    <span className="text-xs text-ink-muted">
                      {t("{met} of {total} met", { met: readiness.met, total: readiness.total })}
                    </span>
                    <div className="comparison-progress" aria-hidden="true">
                      <span
                        style={{ width: `${readiness.total ? (readiness.met / readiness.total) * 100 : 0}%` }}
                      />
                    </div>
                    <Link
                      to={`/opportunities/${record.id}`}
                      className="comparison-open"
                      aria-label={t("View {title}", { title: record.title })}
                    >
                      <ArrowUpRight aria-hidden="true" className="size-5" />
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="comparison-empty text-sm text-ink-muted">{t("No results in this category.")}</p>
          )}
          {filtered.length > 6 && (
            <Button variant="secondary" className="mt-4" onClick={() => setExpanded(!expanded)}>
              {expanded ? t("Show fewer") : t("Show all {n} results", { n: filtered.length })}
            </Button>
          )}
        </>
      )}
    </section>
  );
}
