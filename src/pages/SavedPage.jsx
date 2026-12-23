import { useState } from "react";
import { Link } from "react-router";
import { BellRing, Bookmark, RotateCcw, Trash2 } from "lucide-react";
import { Alert, Button, buttonClasses, EmptyState, Modal, Spinner } from "../components/ui";
import { DemoNotice, PlanItem } from "../components/opportunity";
import { PageBody, PageHeader } from "../components/layout/PageHeader.jsx";
import { useOpportunityStore } from "../hooks/useOpportunityStore.js";
import { usePlan } from "../hooks/usePlan.js";
import { useProfile } from "../hooks/useProfile.js";
import { buildCalendar, downloadCalendar, REMINDER_DAYS } from "../lib/ics.js";
import { todayIso } from "../lib/dates.js";
import { useT } from "../lib/i18n.js";

/** The plan's top line: what is coming up, what to prepare, and the calendar file. */
function PlanSummary({ plan, upcoming }) {
  const { t, formatDate } = useT();
  const [message, setMessage] = useState("");
  const docsLeft = plan.reduce((n, item) => n + item.documents.length - item.documentsDone, 0);
  const next = upcoming[0];
  function addToCalendar() {
    const file = buildCalendar(
      upcoming.map((item) => ({
        id: item.id,
        title: item.title,
        date: item.deadline.date,
        url: item.record.status === "verified" ? item.record.officialUrl : null,
        note: item.record.deadline?.note,
      })),
    );
    if (!file) return;
    downloadCalendar(file);
    setMessage(
      t(
        upcoming.length === 1
          ? "Downloaded with 1 deadline. Open the file (opportunity-deadlines.ics) in your downloads and choose Add or Save in your calendar."
          : "Downloaded with {n} deadlines. Open the file (opportunity-deadlines.ics) in your downloads and choose Add or Save in your calendar.",
        { n: upcoming.length },
      ),
    );
  }
  return (
    <section className="plan-summary" aria-labelledby="plan-title" data-testid="plan-summary">
      <div className="min-w-0">
        <h2 id="plan-title" className="text-2xl">
          {t("Your application plan")}
        </h2>
        <dl className="plan-stats">
          <div>
            <dt>{t("Saved")}</dt>
            <dd>{plan.length}</dd>
          </div>
          <div>
            <dt>{t("Next deadline")}</dt>
            <dd>
              {next ? (
                <time dateTime={next.deadline.date}>{formatDate(next.deadline.date)}</time>
              ) : (
                t("None confirmed")
              )}
            </dd>
          </div>
          <div>
            <dt>{t("Documents to prepare")}</dt>
            <dd>{docsLeft}</dd>
          </div>
        </dl>
      </div>
      <div className="plan-calendar">
        <Button
          variant="secondary"
          icon={BellRing}
          onClick={addToCalendar}
          disabled={!upcoming.length}
          data-testid="plan-calendar"
        >
          {t("Get deadline reminders")}
        </Button>
        <p className="text-xs text-ink-muted">
          {upcoming.length
            ? t(
                "Downloads a calendar file. Open it to add each deadline to your phone or computer calendar, with reminders {first} and {second} days before.",
                { first: REMINDER_DAYS[0], second: REMINDER_DAYS[1] },
              )
            : t("Reminders need a confirmed closing date. None of your saved opportunities has one yet.")}
        </p>
        {message && (
          <p role="status" className="text-xs text-ink-muted">
            {message}
          </p>
        )}
      </div>
    </section>
  );
}

function SavedList({ store, status, notice, retry, onClear }) {
  const { t } = useT();
  const { profile } = useProfile();
  const plan = usePlan();
  if (status === "loading") return <Spinner label={t("Loading saved opportunities")} />;
  if (status === "error")
    return (
      <Alert
        tone="error"
        title={t("Saved opportunities could not load")}
        action={
          <Button variant="secondary" icon={RotateCcw} onClick={retry}>
            {t("Try again")}
          </Button>
        }
      >
        {t("Your saved list is still stored in this browser. Check your connection, then try again.")}
      </Alert>
    );
  const { items, missingIds } = store.listSaved();
  const missing = missingIds.length;
  const today = todayIso();
  const planItems = plan.api ? plan.api.buildPlan(items, profile, plan.done, today) : [];
  const upcoming = plan.api ? plan.api.upcomingDeadlines(planItems) : [];
  const toggle = (id, name, done) => plan.api?.planStore.setDone(id, name, done);
  return (
    <>
      <DemoNotice notice={items.some((r) => r.status !== "verified") ? notice : null} className="mb-6" />
      {plan.api && <PlanSummary plan={planItems} upcoming={upcoming} />}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl">
          {items.length === 1 ? t("1 saved opportunity") : t("{n} saved opportunities", { n: items.length })}
        </h2>
        <Button variant="secondary" size="sm" icon={Trash2} onClick={onClear}>
          {t("Clear saved list")}
        </Button>
      </div>
      {missing > 0 && (
        <Alert
          tone="info"
          title={
            missing === 1
              ? t("1 saved item is no longer listed")
              : t("{n} saved items are no longer listed", { n: missing })
          }
          className="mb-4"
        >
          {t("They may have been removed after a check.")}{" "}
          <button
            type="button"
            className="font-medium text-action underline"
            onClick={() => store.removeMissing()}
          >
            {missing === 1 ? t("Remove it from the list") : t("Remove them from the list")}
          </button>
        </Alert>
      )}
      {plan.status === "error" ? (
        <Alert
          tone="error"
          title={t("Your plan could not load")}
          action={
            <Button variant="secondary" icon={RotateCcw} onClick={plan.retry}>
              {t("Try again")}
            </Button>
          }
        >
          {t("Your saved list and ticks are still stored in this browser.")}
        </Alert>
      ) : !plan.api ? (
        <Spinner label={t("Loading your plan")} />
      ) : (
        <ul className="grid gap-6 lg:grid-cols-2">
          {planItems.map((item) => (
            <li key={item.id} className="reveal">
              <PlanItem item={item} onToggle={toggle} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

// After clearing, the list (and the button that opened the dialog) is gone, so focus moves
// to the page heading instead of being lost.
function focusHeading() {
  const heading = document.querySelector("main h1");
  heading?.setAttribute("tabindex", "-1");
  heading?.focus();
}

export default function SavedPage() {
  const { t } = useT();
  const { store, snapshot, status, retry } = useOpportunityStore();
  // Saved ids come from browser storage, so they are known as soon as the store module loads,
  // before the records arrive.
  const ids = snapshot?.saved.ids ?? null;
  const [confirming, setConfirming] = useState(false);
  return (
    <>
      <PageHeader
        title={t("Saved opportunities")}
        lead={t(
          "Your application plan: deadlines, the documents each provider names, and one next step for every opportunity you save. Kept in this browser; if you sign in, it follows you to other devices.",
        )}
      />
      <PageBody>
        {ids === null ? (
          status === "error" ? (
            <Alert
              tone="error"
              title={t("Saved opportunities could not load")}
              action={
                <Button variant="secondary" icon={RotateCcw} onClick={retry}>
                  {t("Try again")}
                </Button>
              }
            >
              {t("Check your connection, then try again.")}
            </Alert>
          ) : (
            <Spinner label={t("Loading saved opportunities")} />
          )
        ) : ids.length === 0 ? (
          <EmptyState
            icon={Bookmark}
            title={t("Nothing saved yet")}
            action={
              <Link to="/opportunities" className={buttonClasses({ variant: "primary" })}>
                {t("Browse opportunities")}
              </Link>
            }
          >
            {t("Use the Save button on any opportunity to keep it here and come back to it later.")}
          </EmptyState>
        ) : (
          <SavedList
            store={store}
            status={status}
            notice={snapshot.records.notice}
            retry={retry}
            onClear={() => setConfirming(true)}
          />
        )}
        <Modal
          open={confirming}
          onClose={() => setConfirming(false)}
          title={t("Clear your saved list?")}
          description={t("This removes every saved opportunity from this browser. It cannot be undone.")}
          footer={
            <>
              <Button variant="secondary" onClick={() => setConfirming(false)}>
                {t("Cancel")}
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  setConfirming(false);
                  store.clearSaved();
                  requestAnimationFrame(focusHeading);
                }}
              >
                {t("Clear saved list")}
              </Button>
            </>
          }
        />
      </PageBody>
    </>
  );
}
