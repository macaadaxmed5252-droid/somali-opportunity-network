import { Link } from "react-router";
import {
  BadgeCheck,
  CircleStop,
  ExternalLink,
  Globe,
  KeyRound,
  Lock,
  Search,
  ShieldCheck,
  Sparkles,
  Timer,
  Workflow,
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

// The console's title bar: the assistant's state in words, Stop while it works, and the
// provider setup (never the key itself).
function StatusBar({ state, stop }) {
  const phase = PHASES[state.phase] ?? PHASES.loading;
  const running = state.phase === "running";
  const setup = state.setup;
  return (
    <section aria-labelledby="assistant-status-title" className="console-bar on-inverse">
      <div className="flex flex-wrap items-center gap-3">
        <span aria-hidden="true" className="flex gap-1.5">
          <span className="console-dot" />
          <span className="console-dot" />
          <span className="console-dot" />
        </span>
        <h2 id="assistant-status-title" className="font-sans text-sm font-semibold">
          Assistant status
        </h2>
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
        className="mt-3 text-sm text-ink-inverse-muted"
        data-testid="assistant-status"
        data-phase={state.phase}
      >
        {statusText(state)}
      </p>
      {setup && (
        <dl className="console-setup">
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
function PartnerSitesCard() {
  const { partners, failed } = usePartnerSites();

  return (
    <section aria-labelledby="partners-title" className="guide-card" data-testid="partner-sites">
      <GuideHead id="partners-title" icon={Globe}>
        Partner site
      </GuideHead>
      {failed && <p className="text-sm">The partner list could not be loaded.</p>}
      {partners?.map((p) => (
        <div key={p.network_url} className="flex flex-col gap-3 text-sm" data-partner-origin={p.origin}>
          <p>
            For research calls such as PhD positions, the assistant can ask{" "}
            <a href={p.page_url} className="font-semibold" rel="noopener noreferrer" target="_blank">
              {p.name}
              <ExternalLink aria-hidden="true" className="ml-1 inline size-3.5 align-[-0.1em]" />
            </a>
            . {p.run_by} It asks only after you select <strong>Allow</strong> on a card in the chat.
          </p>
          <dl className="guide-facts">
            <div>
              <dt>Origin</dt>
              <dd className="break-all" data-testid="partner-origin">
                {p.origin}
              </dd>
            </div>
            <div>
              <dt>Network</dt>
              <dd className="break-all" data-testid="partner-network">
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

function GuideHead({ id, icon: Icon, children }) {
  return (
    <h2 id={id} className="flex items-center gap-3 font-sans text-base font-semibold">
      <span aria-hidden="true" className="tile-3d size-9 shrink-0">
        <Icon className="size-4" />
      </span>
      {children}
    </h2>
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
        <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_18rem]">
          <div className="flex min-w-0 flex-col gap-5">
            <div className="privacy-note">
              <span aria-hidden="true" className="privacy-icon">
                <Lock className="size-5" />
              </span>
              <div>
                <p className="font-semibold text-ink-strong">What is sent, and where</p>
                <p className="mt-1 text-sm">
                  Your messages, and the opportunity records the assistant reads, go to the AI provider you
                  choose in ⚙ AI model settings. Your key stays in this browser and is sent only to that
                  provider: never to this site, partner sites or anyone else. You approve every save before it
                  happens.
                </p>
              </div>
            </div>

            {unavailable && (
              <Alert
                tone="error"
                title="The assistant is unavailable"
                action={<Link to="/opportunities">Browse opportunities</Link>}
              >
                <p>The page still works: you can browse, search, filter and save opportunities yourself.</p>
              </Alert>
            )}

            <div className="console">
              <StatusBar state={state} stop={stop} />
              <section aria-label="Assistant chat, agents and AI model settings" className="console-body">
                <div ref={ref} data-testid="assistant-mount" />
              </section>
            </div>
          </div>

          <div className="flex min-w-0 flex-col gap-5">
            <section aria-labelledby="setup-title" className="guide-card guide-card-accent">
              <GuideHead id="setup-title" icon={KeyRound}>
                Connect an AI provider
              </GuideHead>
              <ol className="guide-steps text-sm">
                <li>Open ⚙ AI model settings below the chat.</li>
                <li>
                  Select <strong>Connect with OpenRouter</strong> or <strong>Connect with Otari</strong> and
                  approve a key there, with nothing to copy. Or paste a key you made on the provider's site.
                </li>
                <li>
                  Select <strong>Save and start</strong>. To remove it later, use{" "}
                  <strong>Delete setup</strong>.
                </li>
              </ol>
            </section>

            <section aria-labelledby="agents-title" className="guide-card">
              <GuideHead id="agents-title" icon={Workflow}>
                Two agents
              </GuideHead>
              <div aria-hidden="true" className="flex items-center gap-2">
                <span className="agent-chip">
                  <Sparkles className="size-3" />
                  Concierge
                </span>
                <span className="agent-link" />
                <span className="agent-chip">
                  <Search className="size-3" />
                  Researcher
                </span>
              </div>
              <p className="text-sm">
                The <strong>Opportunity Concierge</strong> understands your request and explains the answer.
                It hands every search to the <strong>Opportunity Researcher</strong>, which reads this site's
                verified records and changes nothing. The Agents panel shows each step.
              </p>
            </section>

            <section aria-labelledby="limits-title" className="guide-card">
              <GuideHead id="limits-title" icon={ShieldCheck}>
                Limits
              </GuideHead>
              {limits && (
                <div aria-hidden="true" className="guide-stats">
                  <span>
                    <strong>{limits.seconds}s</strong>
                    per question
                  </span>
                  <span>
                    <strong>{limits.agentCalls}</strong>
                    agent runs
                  </span>
                  <span>
                    <strong>{limits.stepsPerAgent}</strong>
                    steps each
                  </span>
                </div>
              )}
              <p className="flex gap-2 text-sm">
                <Timer aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-ink-accent" />
                <span>
                  {limits
                    ? `Each question stops after ${limits.seconds} seconds, ${limits.agentCalls} agent runs or ${limits.stepsPerAgent} steps per agent. You can press Stop at any time.`
                    : "Each question has a time limit and a step limit, and you can press Stop at any time."}
                </span>
              </p>
            </section>

            <PartnerSitesCard />
          </div>
        </div>
      </PageBody>
    </>
  );
}
