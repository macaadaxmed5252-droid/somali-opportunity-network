import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { Bot, FileSearch, Info, Link2, Send, ShieldQuestion, Trash2, UserRound } from "lucide-react";
import { Alert, Badge, Button, Card, TextAreaField } from "../components/ui";
import { MAX_QUERY_LENGTH } from "../components/opportunity";
import { PageBody, PageHeader } from "../components/layout/PageHeader.jsx";

const MAX_MESSAGE = 500;

const AGENTS = [
  {
    name: "Opportunity Concierge",
    role: "Understands your request and decides what to search for.",
  },
  {
    name: "Opportunity Researcher",
    role: "Searches and compares this site's verified records through its published actions.",
  },
];

// Marks a panel whose content is a layout preview, not a working feature.
function PlaceholderBadge({ children = "Not connected yet" }) {
  return <Badge tone="accent">{children}</Badge>;
}

function Panel({ id, title, icon: Icon, badge, children }) {
  return (
    <Card as="section" aria-labelledby={id} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={id} className="flex items-center gap-2 text-lg">
          <Icon aria-hidden="true" className="size-5 text-ink-accent" />
          {title}
        </h2>
        {badge}
      </div>
      {children}
    </Card>
  );
}

function Message({ message }) {
  if (message.from === "user")
    return (
      <li className="flex flex-col items-end gap-1">
        <span className="flex items-center gap-1 text-xs font-medium text-ink-muted">
          <UserRound aria-hidden="true" className="size-3.5" />
          You
        </span>
        <p className="max-w-[85%] rounded-md bg-action px-4 py-2.5 break-words whitespace-pre-wrap text-on-action">
          {message.text}
        </p>
      </li>
    );
  const query = message.text.replace(/\s+/g, " ").trim().slice(0, MAX_QUERY_LENGTH);
  return (
    <li className="flex flex-col items-start gap-1">
      <span className="flex items-center gap-1 text-xs font-medium text-ink-muted">
        <Info aria-hidden="true" className="size-3.5" />
        Site notice, not an assistant reply
      </span>
      <div className="max-w-[85%] rounded-md border border-line bg-sunken px-4 py-2.5 text-sm">
        <p>Not sent: the assistant is not connected yet. Your message stayed in this browser tab.</p>
        <p className="mt-1">
          You can{" "}
          <Link to={`/opportunities?q=${encodeURIComponent(query)}`}>
            search the opportunities for these words
          </Link>{" "}
          instead.
        </p>
      </div>
    </li>
  );
}

function Conversation() {
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const logRef = useRef(null);
  const nextId = useRef(1);

  useEffect(() => {
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [messages]);

  const send = () => {
    const text = draft.trim();
    if (!text) {
      setError("Write a message first.");
      return;
    }
    const id = nextId.current;
    nextId.current += 2;
    setMessages((list) => [...list, { id, from: "user", text }, { id: id + 1, from: "notice", text }]);
    setDraft("");
    setError("");
  };

  return (
    <section aria-labelledby="conversation-title" className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="conversation-title" className="text-2xl">
          Conversation
        </h2>
        {messages.length > 0 && (
          <Button variant="ghost" size="sm" icon={Trash2} onClick={() => setMessages([])}>
            Clear conversation
          </Button>
        )}
      </div>
      <div
        ref={logRef}
        role="log"
        aria-label="Conversation messages"
        tabIndex={0}
        className="flex max-h-[28rem] min-h-48 flex-col overflow-y-auto rounded-md border border-line bg-surface p-4"
      >
        {messages.length === 0 ? (
          <p className="m-auto max-w-sm text-center text-sm text-ink-muted">
            Your messages appear here. Assistant replies will appear here too once the assistant is connected.
            Nothing you type is stored or sent anywhere.
          </p>
        ) : (
          <ol className="flex flex-col gap-4" aria-label="Messages">
            {messages.map((message) => (
              <Message key={message.id} message={message} />
            ))}
          </ol>
        )}
      </div>
      <form
        noValidate
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          send();
        }}
      >
        <TextAreaField
          label="Your message"
          hint={`Describe what you are looking for, up to ${MAX_MESSAGE} characters. Enter sends; Shift+Enter starts a new line.`}
          error={error}
          value={draft}
          maxLength={MAX_MESSAGE}
          placeholder="For example: free online courses in data science for beginners"
          onChange={(event) => {
            setDraft(event.target.value);
            if (error) setError("");
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              send();
            }
          }}
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm text-ink-muted" aria-hidden="true">
            {draft.length} / {MAX_MESSAGE}
          </span>
          <Button type="submit" icon={Send}>
            Send
          </Button>
        </div>
      </form>
    </section>
  );
}

export default function AssistantPage() {
  return (
    <>
      <PageHeader
        title="Opportunity assistant"
        lead="Ask for opportunities in your own words. The assistant will search and compare the same verified records you can browse."
      />
      <PageBody className="flex flex-col gap-8">
        <Alert tone="info" title="The assistant is not connected yet">
          <p>
            <strong>Works now:</strong> writing a message, and searching the opportunities for its words.
          </p>
          <p className="mt-1">
            <strong>Not connected yet:</strong> assistant replies, agent status, results, sources and partner
            permissions. Those panels show the layout only, and are marked “Not connected yet” or “Preview”.
          </p>
        </Alert>

        <div className="grid gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start">
          <Conversation />

          <div className="flex flex-col gap-4">
            <Panel id="status-title" title="Agent status" icon={Bot} badge={<PlaceholderBadge />}>
              <ul className="flex flex-col gap-3">
                {AGENTS.map((agent) => (
                  <li
                    key={agent.name}
                    className="flex flex-col gap-1 border-b border-line pb-3 last:border-b-0 last:pb-0"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-sans text-base font-semibold">{agent.name}</h3>
                      <Badge>Not running</Badge>
                    </div>
                    <p className="text-sm text-ink-muted">{agent.role}</p>
                  </li>
                ))}
              </ul>
              <p className="text-sm text-ink-muted">
                When connected, each step the agents take (searching, comparing, asking you) is listed here as
                it happens.
              </p>
            </Panel>

            <Panel id="results-title" title="Results" icon={FileSearch} badge={<PlaceholderBadge />}>
              <p className="text-sm text-ink-muted">
                No results yet. Opportunities the assistant finds will be listed here, each linked to its full
                record.
              </p>
            </Panel>

            <Panel id="sources-title" title="Sources" icon={Link2} badge={<PlaceholderBadge />}>
              <p className="text-sm text-ink-muted">
                Every answer will list the records and official pages it is based on, so you can check them.
              </p>
            </Panel>

            <Panel
              id="permissions-title"
              title="Partner sharing"
              icon={ShieldQuestion}
              badge={<PlaceholderBadge>Preview</PlaceholderBadge>}
            >
              <p className="text-sm">
                Before the assistant asks another website for help, you will see a request like this one.
                Nothing is sent unless you allow it.
              </p>
              <figure className="rounded-md border border-dashed border-line-strong bg-canvas p-4">
                <figcaption className="text-xs font-medium tracking-wide text-ink-muted uppercase">
                  Preview: example request, not interactive
                </figcaption>
                <p className="mt-2 text-sm font-semibold text-ink-strong">
                  Share your question with <span className="font-mono font-normal">partner.example</span>?
                </p>
                <dl className="mt-2 grid gap-1 text-sm">
                  <div className="flex gap-2">
                    <dt className="text-ink-muted">Will be sent:</dt>
                    <dd>your question only</dd>
                  </div>
                  <div className="flex gap-2">
                    <dt className="text-ink-muted">Never sent:</dt>
                    <dd>your API key, saved list or other messages</dd>
                  </div>
                </dl>
                <div className="mt-3 flex flex-wrap gap-2" aria-hidden="true">
                  <span className="rounded-md border border-line-strong px-3 py-1.5 text-sm text-ink-muted">
                    Allow once
                  </span>
                  <span className="rounded-md border border-line-strong px-3 py-1.5 text-sm text-ink-muted">
                    Don’t allow
                  </span>
                </div>
              </figure>
            </Panel>
          </div>
        </div>
      </PageBody>
    </>
  );
}
