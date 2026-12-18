import { Link } from "react-router";
import { BadgeCheck, Check, CircleStop, ExternalLink, KeyRound, Lock, ShieldCheck } from "lucide-react";
import { Alert, Badge, Button, Spinner } from "../components/ui";
import { HeaderArt } from "../components/illustrations/HeaderArt.jsx";
import { PageBody, PageHeader } from "../components/layout/PageHeader.jsx";
import { useAssistant } from "../hooks/useAssistant.js";
import { usePartnerSites } from "../hooks/usePartnerSites.js";

// Key points under the page title, each said in full further down the page.
const ASSISTANT_FACTS = [
  { icon: BadgeCheck, text: "Answers from verified records" },
  { icon: ShieldCheck, text: "Nothing sent to partners without your approval" },
  { icon: KeyRound, text: "Your key goes only to your AI provider" },
];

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

// One quiet row above the chat: the assistant's state in words, Stop while it works, and the
// provider setup (never the key itself).
function StatusBar({ state, stop }) {
  const phase = PHASES[state.phase] ?? PHASES.loading;
  const running = state.phase === "running";
  const setup = state.setup;
  return (
    <section aria-labelledby="assistant-status-title" className="chat-status">
      <h2 id="assistant-status-title" className="sr-only">
        Assistant status
      </h2>
      <div className="flex flex-wrap items-center gap-3">
        <Badge tone={phase.tone}>{phase.label}</Badge>
        {running && <Spinner size="sm" decorative />}
        <p
          id="assistant-status"
          role="status"
          className="min-w-0 basis-full text-sm text-ink-muted sm:flex-1 sm:basis-0"
          data-testid="assistant-status"
          data-phase={state.phase}
        >
          {statusText(state)}
        </p>
        {running && (
          <Button variant="secondary" size="sm" icon={CircleStop} onClick={stop} data-testid="assistant-stop">
            Stop
          </Button>
        )}
      </div>
      {setup && (
        <dl className="chat-setup">
          <div>
            <dt>AI provider</dt>
            <dd className="font-mono" data-testid="assistant-router">
              {setup.router || "none"}
            </dd>
          </div>
          <div>
            <dt>Model</dt>
            <dd className="font-mono" data-testid="assistant-model">
              {setup.model || "none"}
            </dd>
          </div>
          <div>
            <dt>Your key</dt>
            <dd>{setup.keySaved ? "Saved in this browser only (never shown)" : "Not set"}</dd>
          </div>
        </dl>
      )}
    </section>
  );
}

// The three things a visitor does, in order. The current one follows the assistant's phase.
const USE_STEPS = [
  {
    title: "Connect an AI provider",
    text: (
      <>
        Open ⚙ AI model settings under the chat. Select <strong>Connect with OpenRouter</strong> or{" "}
        <strong>Connect with Otari</strong>, or paste a key, then <strong>Save and start</strong>.
      </>
    ),
  },
  { title: "Ask in your own words", text: "A subject, a level of study, a country or a budget." },
  {
    title: "Check the official source",
    text: "Every answer links to its record and the provider's own page.",
  },
];

function currentStep(phase) {
  if (phase === "needs_key") return 0;
  if (["ready", "running", "failed", "stopped"].includes(phase)) return 1;
  if (phase === "done") return 2;
  return -1;
}

function UseSteps({ phase }) {
  const current = currentStep(phase);
  return (
    <section aria-labelledby="use-title">
      <h2 id="use-title" className="sr-only">
        How to use the assistant
      </h2>
      <ol className="use-steps">
        {USE_STEPS.map((step, i) => {
          const state = current < 0 ? "todo" : i < current ? "done" : i === current ? "current" : "todo";
          return (
            <li key={step.title} data-state={state} aria-current={state === "current" ? "step" : undefined}>
              <span aria-hidden="true" className="use-mark">
                {state === "done" ? <Check className="size-3.5" /> : i + 1}
              </span>
              <span className="min-w-0">
                <span className="block font-semibold text-ink-strong">
                  {state === "done" && <span className="sr-only">Done: </span>}
                  {step.title}
                </span>
                <span className="mt-1 block text-sm text-ink-muted">{step.text}</span>
              </span>
            </li>
          );
        })}
      </ol>
    </section>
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

/**
 * The partner sites the assistant may ask, with each one's origin and network, what it
 * receives and what it cannot do. The assistant asks one only after the visitor approves a
 * card in the chat, which names the same site and shows the request first.
 */
function PartnerSites() {
  const { partners, failed } = usePartnerSites();
  return (
    <div className="know-col" data-testid="partner-sites">
      <h3 className="know-title">Partner site</h3>
      {failed && <p>The partner list could not be loaded.</p>}
      {partners?.map((p) => (
        <div key={p.network_url} className="flex flex-col gap-3" data-partner-origin={p.origin}>
          <p>
            For research calls such as PhD positions, the assistant can ask{" "}
            <a href={p.page_url} rel="noopener noreferrer" target="_blank">
              {p.name}
              <ExternalLink aria-hidden="true" className="ml-1 inline size-3.5 align-[-0.1em]" />
            </a>
            . {p.run_by} It asks only after you select <strong>Allow</strong> on a card in the chat.
          </p>
          <dl className="know-facts">
            <dt>Origin</dt>
            <dd className="break-all" data-testid="partner-origin">
              {p.origin}
            </dd>
            <dt>Network</dt>
            <dd className="break-all" data-testid="partner-network">
              {p.network_url}
            </dd>
            <dt>It gets</dt>
            <dd>{p.receives}</dd>
            <dt>It cannot</dt>
            <dd>{p.cannot}</dd>
          </dl>
        </div>
      ))}
    </div>
  );
}

export default function AssistantPage() {
  const { ref, state, limits, stop } = useAssistant();
  const unavailable = state.phase === "boot_failed" || state.phase === "load_failed";

  return (
    <>
      <PageHeader
        eyebrow="Ask, compare, decide"
        title="Opportunity assistant"
        lead="Describe what you need in your own words: a subject, a level of study, a country or a budget. The Opportunity Concierge works out what you mean, the Opportunity Researcher searches the same verified records you can browse, and every answer links to its official source."
        facts={ASSISTANT_FACTS}
        art={<HeaderArt name="assistant" />}
      />

      <PageBody>
        <div className="mx-auto flex max-w-[66rem] flex-col gap-8">
          <UseSteps phase={state.phase} />

          {unavailable && (
            <Alert
              tone="error"
              title="The assistant is unavailable"
              action={<Link to="/opportunities">Browse opportunities</Link>}
            >
              <p>The page still works: you can browse, search, filter and save opportunities yourself.</p>
            </Alert>
          )}

          <div className="chat-shell">
            <StatusBar state={state} stop={stop} />
            <section aria-label="Assistant chat, agents and AI model settings" className="chat-stage">
              <div ref={ref} data-testid="assistant-mount" />
            </section>
          </div>

          <p className="flex gap-3 text-sm text-ink-muted">
            <Lock aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-ink-accent" />
            <span>
              <strong className="text-ink-strong">What is sent, and where.</strong> Your messages, and the
              opportunity records the assistant reads, go to the AI provider you choose in ⚙ AI model
              settings. Your key stays in this browser and is sent only to that provider: never to this site,
              partner sites or anyone else. You approve every save before it happens.
            </span>
          </p>

          <section aria-labelledby="know-title" className="know">
            <h2 id="know-title" className="text-2xl">
              Good to know
            </h2>
            <div className="know-grid">
              <div className="know-col">
                <h3 className="know-title">Two agents</h3>
                <p>
                  The <strong>Opportunity Concierge</strong> understands your request and explains the answer.
                  It hands every search to the <strong>Opportunity Researcher</strong>, which reads this
                  site's verified records and changes nothing. The Agents panel shows each step.
                </p>
              </div>
              <div className="know-col">
                <h3 className="know-title">Limits</h3>
                <p>
                  {limits
                    ? `Each question stops after ${limits.seconds} seconds, ${limits.agentCalls} agent runs or ${limits.stepsPerAgent} steps per agent. You can press Stop at any time.`
                    : "Each question has a time limit and a step limit, and you can press Stop at any time."}
                </p>
              </div>
              <PartnerSites />
            </div>
          </section>
        </div>
      </PageBody>
    </>
  );
}
