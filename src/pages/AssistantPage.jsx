import { Link } from "react-router";
import { CircleStop, KeyRound, ShieldCheck, Workflow } from "lucide-react";
import { Alert, Badge, Button, Card, Spinner } from "../components/ui";
import { PageBody, PageHeader } from "../components/layout/PageHeader.jsx";
import { useAssistant } from "../hooks/useAssistant.js";

// What each execution phase (public/site.js) means for the visitor. Text, not colour alone.
const PHASES = {
  loading: { label: "Starting", tone: "neutral" },
  idle: { label: "Starting", tone: "neutral" },
  needs_key: { label: "AI provider needed", tone: "warning" },
  ready: { label: "Ready", tone: "success" },
  running: { label: "Working", tone: "info" },
  done: { label: "Answered", tone: "success" },
  failed: { label: "Could not finish", tone: "danger" },
  stopped: { label: "Stopped", tone: "warning" },
  boot_failed: { label: "Unavailable", tone: "danger" },
  load_failed: { label: "Unavailable", tone: "danger" },
};

function StatusBar({ state, stop }) {
  const phase = PHASES[state.phase] ?? PHASES.loading;
  const running = state.phase === "running";
  const setup = state.setup;
  return (
    <Card as="section" aria-labelledby="assistant-status-title" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h2 id="assistant-status-title" className="font-sans text-base font-semibold">
            Assistant status
          </h2>
          <Badge tone={phase.tone}>{phase.label}</Badge>
          {running && <Spinner size="sm" decorative />}
        </div>
        {running && (
          <Button variant="secondary" size="sm" icon={CircleStop} onClick={stop} data-testid="assistant-stop">
            Stop
          </Button>
        )}
      </div>
      <p
        id="assistant-status"
        role="status"
        className="text-sm"
        data-testid="assistant-status"
        data-phase={state.phase}
      >
        {statusText(state)}
      </p>
      {setup && (
        <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[auto_1fr]">
          <dt className="text-ink-muted">AI provider</dt>
          <dd className="font-mono" data-testid="assistant-router">
            {setup.router || "none"}
          </dd>
          <dt className="text-ink-muted">Model</dt>
          <dd className="font-mono" data-testid="assistant-model">
            {setup.model || "none"}
          </dd>
          <dt className="text-ink-muted">Your key</dt>
          <dd>{setup.keySaved ? "Saved in this browser only (never shown)" : "Not set"}</dd>
        </dl>
      )}
    </Card>
  );
}

function statusText(state) {
  switch (state.phase) {
    case "needs_key":
      return "To start, connect an AI provider in ⚙ AI model settings below. Nothing is sent until you do.";
    case "ready":
      return "Ready. Write your question in the chat below.";
    case "running":
      return `${state.step || "Working"}…`;
    case "done":
      return "Answered. Every fact comes from this site's verified records; check the official links before you apply.";
    case "failed":
      return "The request could not finish. The chat below says why and what to try next.";
    case "stopped":
      return "You stopped the request. Nothing more runs for it. You can ask again.";
    case "boot_failed":
    case "load_failed":
      return "The assistant could not load. You can still browse and search the opportunities yourself.";
    default:
      return "Starting the assistant…";
  }
}

export default function AssistantPage() {
  const { ref, state, limits, stop } = useAssistant();
  const unavailable = state.phase === "boot_failed" || state.phase === "load_failed";

  return (
    <>
      <PageHeader
        title="Opportunity assistant"
        lead="Ask in your own words. Two agents search, compare and explain the same verified records you can browse."
      />
      <PageBody className="flex flex-col gap-6">
        <Alert tone="info" title="What is sent, and where">
          <p>
            Your messages, and the opportunity records the assistant reads, go to the AI provider you choose
            in ⚙ AI model settings. Your key stays in this browser and is sent only to that provider: never to
            this site, partner sites or anyone else. You approve every save before it happens.
          </p>
        </Alert>

        <StatusBar state={state} stop={stop} />

        {unavailable && (
          <Alert
            tone="error"
            title="The assistant is unavailable"
            action={<Link to="/opportunities">Browse opportunities</Link>}
          >
            <p>The page still works: you can browse, search, compare and save opportunities yourself.</p>
          </Alert>
        )}

        <section aria-label="Assistant chat, agents and AI model settings" className="min-w-0">
          <div ref={ref} data-testid="assistant-mount" />
        </section>

        <div className="grid gap-4 md:grid-cols-3">
          <Card as="section" aria-labelledby="agents-title" className="flex flex-col gap-2">
            <h2 id="agents-title" className="flex items-center gap-2 font-sans text-base font-semibold">
              <Workflow aria-hidden="true" className="size-5 text-ink-accent" />
              Two agents
            </h2>
            <p className="text-sm">
              The <strong>Opportunity Concierge</strong> understands your request and explains the answer. It
              hands every search to the <strong>Opportunity Researcher</strong>, which reads this site's
              verified records and changes nothing. The Agents panel shows each step.
            </p>
          </Card>
          <Card as="section" aria-labelledby="limits-title" className="flex flex-col gap-2">
            <h2 id="limits-title" className="flex items-center gap-2 font-sans text-base font-semibold">
              <ShieldCheck aria-hidden="true" className="size-5 text-ink-accent" />
              Limits
            </h2>
            <p className="text-sm">
              {limits
                ? `Each question stops after ${limits.seconds} seconds, ${limits.agentCalls} agent runs or ${limits.stepsPerAgent} steps per agent. You can press Stop at any time.`
                : "Each question has a time limit and a step limit, and you can press Stop at any time."}
            </p>
          </Card>
          <Card as="section" aria-labelledby="setup-title" className="flex flex-col gap-2">
            <h2 id="setup-title" className="flex items-center gap-2 font-sans text-base font-semibold">
              <KeyRound aria-hidden="true" className="size-5 text-ink-accent" />
              Connect an AI provider
            </h2>
            <ol className="list-decimal pl-5 text-sm">
              <li>Open ⚙ AI model settings below the chat.</li>
              <li>
                Select <strong>Connect with OpenRouter</strong> or <strong>Connect with Otari</strong> and
                approve a key there, with nothing to copy. Or paste a key you made on the provider's site.
              </li>
              <li>
                Select <strong>Save and start</strong>. To remove it later, use <strong>Delete setup</strong>.
              </li>
            </ol>
          </Card>
        </div>
      </PageBody>
    </>
  );
}
