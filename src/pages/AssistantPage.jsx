import { Link } from "react-router";
import {
  BadgeCheck,
  Check,
  CircleStop,
  Database,
  ExternalLink,
  KeyRound,
  Lock,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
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

// The workspace sidebar's first block: the assistant's state in words, Stop while it works,
// and the provider setup (never the key itself).
function StatusBar({ state, stop }) {
  const phase = PHASES[state.phase] ?? PHASES.loading;
  const running = state.phase === "running";
  const setup = state.setup;
  return (
    <section aria-labelledby="assistant-status-title" className="ws-block">
      <h2 id="assistant-status-title" className="ws-label">
        Assistant status
      </h2>
      <div className="mt-3 flex flex-wrap items-center gap-2.5">
        <Badge tone={phase.tone}>{phase.label}</Badge>
        {running && <Spinner size="sm" decorative />}
        {running && (
          <Button
            variant="secondary"
            size="sm"
            icon={CircleStop}
            onClick={stop}
            className="ml-auto"
            data-testid="assistant-stop"
          >
            Stop
          </Button>
        )}
      </div>
      <p
        id="assistant-status"
        role="status"
        className="mt-3 text-sm leading-relaxed"
        data-testid="assistant-status"
        data-phase={state.phase}
      >
        {statusText(state)}
      </p>
      {setup && (
        <dl className="ws-setup">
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
    <section aria-labelledby="partners-title" className="hood-col" data-testid="partner-sites">
      <p className="hood-kicker">With your consent</p>
      <h2 id="partners-title" className="mt-2 text-2xl">
        Partner site
      </h2>
      {failed && <p className="mt-3 text-sm">The partner list could not be loaded.</p>}
      {partners?.map((p) => (
        <div key={p.network_url} className="mt-3 flex flex-col gap-4" data-partner-origin={p.origin}>
          <p className="text-ink-muted">
            For research calls such as PhD positions, the assistant can ask{" "}
            <a href={p.page_url} className="font-semibold" rel="noopener noreferrer" target="_blank">
              {p.name}
              <ExternalLink aria-hidden="true" className="ml-1 inline size-3.5 align-[-0.1em]" />
            </a>
            . {p.run_by} It asks only after you select <strong>Allow</strong> on a card in the chat.
          </p>
          <dl className="hood-facts">
            <div>
              <dt>Origin</dt>
              <dd className="break-all font-mono text-xs" data-testid="partner-origin">
                {p.origin}
              </dd>
            </div>
            <div>
              <dt>Network</dt>
              <dd className="break-all font-mono text-xs" data-testid="partner-network">
                {p.network_url}
              </dd>
            </div>
            <div>
              <dt>It gets</dt>
              <dd>{p.receives}</dd>
            </div>
            <div>
              <dt>It cannot</dt>
              <dd>{p.cannot}</dd>
            </div>
          </dl>
        </div>
      ))}
    </section>
  );
}

const CONNECT_STEPS = [
  <>Open ⚙ AI model settings below the chat.</>,
  <>
    Select <strong>Connect with OpenRouter</strong> or <strong>Connect with Otari</strong> and approve a key
    there, with nothing to copy. Or paste a key you made on the provider's site.
  </>,
  <>
    Select <strong>Save and start</strong>. To remove it later, use <strong>Delete setup</strong>.
  </>,
];

// Phases in which a provider is connected, so every setup step is done.
const CONNECTED = new Set(["ready", "running", "done", "failed", "stopped"]);

export default function AssistantPage() {
  const { ref, state, limits, stop } = useAssistant();
  const unavailable = state.phase === "boot_failed" || state.phase === "load_failed";
  const connected = CONNECTED.has(state.phase) || Boolean(state.setup?.keySaved);

  return (
    <>
      <PageHeader
        eyebrow="Ask, compare, decide"
        title="Opportunity assistant"
        lead="Describe what you need in your own words: a subject, a level of study, a country or a budget. The Opportunity Concierge works out what you mean, the Opportunity Researcher searches the same verified records you can browse, and every answer links to its official source."
        facts={ASSISTANT_FACTS}
        art={<HeaderArt name="assistant" />}
      />

      <div className="mx-auto max-w-content px-4 md:px-6">
        {unavailable && (
          <div className="relative z-10 -mt-10 mb-6">
            <Alert
              tone="error"
              title="The assistant is unavailable"
              action={<Link to="/opportunities">Browse opportunities</Link>}
            >
              <p>The page still works: you can browse, search, filter and save opportunities yourself.</p>
            </Alert>
          </div>
        )}

        <div className={`workspace ${unavailable ? "" : "-mt-8 md:-mt-12"}`}>
          <div aria-hidden="true" className="ws-chrome">
            <span className="flex gap-1.5">
              <span className="ws-dot" />
              <span className="ws-dot" />
              <span className="ws-dot" />
            </span>
            <span className="ws-address">
              <Lock className="size-3" />
              Opportunity assistant
            </span>
            <span className="w-12" />
          </div>

          <div className="ws-grid">
            <div className="ws-side">
              <StatusBar state={state} stop={stop} />

              <section aria-labelledby="setup-title" className="ws-block">
                <h2 id="setup-title" className="ws-label">
                  Connect an AI provider
                </h2>
                <ol className="ws-steps">
                  {CONNECT_STEPS.map((step, i) => {
                    const done = connected;
                    const current = !connected && i === 0;
                    return (
                      <li key={i} data-state={done ? "done" : current ? "current" : "todo"}>
                        <span aria-hidden="true" className="ws-step-mark">
                          {done ? <Check className="size-3.5" /> : i + 1}
                        </span>
                        <span>
                          {done && <span className="sr-only">Done: </span>}
                          {step}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              </section>

              <section aria-labelledby="limits-title" className="ws-block">
                <h2 id="limits-title" className="ws-label">
                  Limits
                </h2>
                {limits && (
                  <div aria-hidden="true" className="ws-stats">
                    <span>
                      <strong>{limits.seconds}s</strong>
                      time
                    </span>
                    <span>
                      <strong>{limits.agentCalls}</strong>
                      runs
                    </span>
                    <span>
                      <strong>{limits.stepsPerAgent}</strong>
                      steps
                    </span>
                  </div>
                )}
                <p className="mt-3 text-sm leading-relaxed text-ink-muted">
                  {limits
                    ? `Each question stops after ${limits.seconds} seconds, ${limits.agentCalls} agent runs or ${limits.stepsPerAgent} steps per agent. You can press Stop at any time.`
                    : "Each question has a time limit and a step limit, and you can press Stop at any time."}
                </p>
              </section>
            </div>

            <section aria-label="Assistant chat, agents and AI model settings" className="ws-main">
              <div ref={ref} data-testid="assistant-mount" />
            </section>
          </div>

          <div className="ws-foot">
            <span aria-hidden="true" className="ws-foot-icon">
              <ShieldCheck className="size-4" />
            </span>
            <p className="text-sm">
              <strong className="text-ink-strong">What is sent, and where.</strong> Your messages, and the
              opportunity records the assistant reads, go to the AI provider you choose in ⚙ AI model
              settings. Your key stays in this browser and is sent only to that provider: never to this site,
              partner sites or anyone else. You approve every save before it happens.
            </p>
          </div>
        </div>
      </div>

      <PageBody>
        <div className="hood">
          <section aria-labelledby="agents-title" className="hood-col">
            <p className="hood-kicker">Under the hood</p>
            <h2 id="agents-title" className="mt-2 text-2xl">
              Two agents
            </h2>
            <div aria-hidden="true" className="hood-flow">
              <span className="hood-node">
                <Sparkles className="size-4" />
                Concierge
              </span>
              <span className="hood-wire" />
              <span className="hood-node">
                <Search className="size-4" />
                Researcher
              </span>
              <span className="hood-wire" />
              <span className="hood-node hood-node-data">
                <Database className="size-4" />
                Verified records
              </span>
            </div>
            <p className="text-ink-muted">
              The <strong className="text-ink-strong">Opportunity Concierge</strong> understands your request
              and explains the answer. It hands every search to the{" "}
              <strong className="text-ink-strong">Opportunity Researcher</strong>, which reads this site's
              verified records and changes nothing. The Agents panel shows each step.
            </p>
          </section>
          <PartnerSites />
        </div>
      </PageBody>
    </>
  );
}
