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
import { formatDate, todayIso } from "../lib/dates.js";

/** The plan's top line: what is coming up, what to prepare, and the calendar file. */
function PlanSummary({ plan, upcoming }) {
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
      `Downloaded with ${upcoming.length} ${upcoming.length === 1 ? "deadline" : "deadlines"}. Open the file (opportunity-deadlines.ics) in your downloads and choose Add or Save in your calendar.`,
    );
  }
  return (
    <section className="plan-summary" aria-labelledby="plan-title" data-testid="plan-summary">
      <div className="min-w-0">
        <h2 id="plan-title" className="text-2xl">
          Your application plan
        </h2>
        <dl className="plan-stats">
          <div>
            <dt>Saved</dt>
            <dd>{plan.length}</dd>
          </div>
          <div>
            <dt>Next deadline</dt>
            <dd>
              {next ? (
                <time dateTime={next.deadline.date}>{formatDate(next.deadline.date)}</time>
              ) : (
                "None confirmed"
              )}
            </dd>
          </div>
          <div>
            <dt>Documents to prepare</dt>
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
          Get deadline reminders
        </Button>
        <p className="text-xs text-ink-muted">
          {upcoming.length
            ? `Downloads a calendar file. Open it to add each deadline to your phone or computer calendar, with reminders ${REMINDER_DAYS.join(" and ")} days before.`
            : "Reminders need a confirmed closing date. None of your saved opportunities has one yet."}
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
  const { profile } = useProfile();
  const plan = usePlan();
  if (status === "loading") return <Spinner label="Loading saved opportunities" />;
  if (status === "error")
    return (
      <Alert
        tone="error"
        title="Saved opportunities could not load"
        action={
          <Button variant="secondary" icon={RotateCcw} onClick={retry}>
            Try again
          </Button>
        }
      >
        Your saved list is still stored in this browser. Check your connection, then try again.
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
          {items.length} saved {items.length === 1 ? "opportunity" : "opportunities"}
        </h2>
        <Button variant="secondary" size="sm" icon={Trash2} onClick={onClear}>
          Clear saved list
        </Button>
      </div>
      {missing > 0 && (
        <Alert
          tone="info"
          title={`${missing} saved ${missing === 1 ? "item is" : "items are"} no longer listed`}
          className="mb-4"
        >
          They may have been removed after a check.{" "}
          <button
            type="button"
            className="font-medium text-action underline"
            onClick={() => store.removeMissing()}
          >
            Remove {missing === 1 ? "it" : "them"} from the list
          </button>
        </Alert>
      )}
      {plan.status === "error" ? (
        <Alert
          tone="error"
          title="Your plan could not load"
          action={
            <Button variant="secondary" icon={RotateCcw} onClick={plan.retry}>
              Try again
            </Button>
          }
        >
          Your saved list and ticks are still stored in this browser.
        </Alert>
      ) : !plan.api ? (
        <Spinner label="Loading your plan" />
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
  const { store, snapshot, status, retry } = useOpportunityStore();
  // Saved ids come from browser storage, so they are known as soon as the store module loads,
  // before the records arrive.
  const ids = snapshot?.saved.ids ?? null;
  const [confirming, setConfirming] = useState(false);
  return (
    <>
      <PageHeader
        title="Saved opportunities"
        lead="Your application plan: deadlines, the documents each provider names, and one next step for every opportunity you save. Kept in this browser; if you sign in, it follows you to other devices."
      />
      <PageBody>
        {ids === null ? (
          status === "error" ? (
            <Alert
              tone="error"
              title="Saved opportunities could not load"
              action={
                <Button variant="secondary" icon={RotateCcw} onClick={retry}>
                  Try again
                </Button>
              }
            >
              Check your connection, then try again.
            </Alert>
          ) : (
            <Spinner label="Loading saved opportunities" />
          )
        ) : ids.length === 0 ? (
          <EmptyState
            icon={Bookmark}
            title="Nothing saved yet"
            action={
              <Link to="/opportunities" className={buttonClasses({ variant: "primary" })}>
                Browse opportunities
              </Link>
            }
          >
            Use the Save button on any opportunity to keep it here and come back to it later.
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
          title="Clear your saved list?"
          description="This removes every saved opportunity from this browser. It cannot be undone."
          footer={
            <>
              <Button variant="secondary" onClick={() => setConfirming(false)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  setConfirming(false);
                  store.clearSaved();
                  requestAnimationFrame(focusHeading);
                }}
              >
                Clear saved list
              </Button>
            </>
          }
        />
      </PageBody>
    </>
  );
}
