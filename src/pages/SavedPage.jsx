import { useState } from "react";
import { Link } from "react-router";
import { Bookmark, RotateCcw, Trash2 } from "lucide-react";
import { Alert, Button, buttonClasses, EmptyState, Modal, Spinner } from "../components/ui";
import { DemoNotice, OpportunityCard } from "../components/opportunity";
import { PageBody, PageHeader } from "../components/layout/PageHeader.jsx";
import { useOpportunityStore } from "../hooks/useOpportunityStore.js";

function SavedList({ store, status, notice, retry, onClear }) {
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
  return (
    <>
      <DemoNotice notice={items.some((r) => r.status !== "verified") ? notice : null} className="mb-6" />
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
      <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {items.map((record) => (
          <li key={record.id} className="reveal">
            <OpportunityCard record={record} />
          </li>
        ))}
      </ul>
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
        lead="Opportunities you save are kept in this browser, with no account needed. If you sign in, they also follow you to other devices."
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
