import { Link } from "react-router";
import { BadgeCheck, CircleStop, Globe, KeyRound, ShieldCheck, Workflow } from "lucide-react";
import { Alert, Badge, Button, Card, Spinner } from "../components/ui";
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

/**
 * The partner sites the assistant may ask, with each one's origin and network, what it
 * receives and what it cannot do. The assistant asks one only after the visitor approves a
 * card in the chat, which names the same site and shows the request first.
 */
function PartnerSitesCard() {
  const { partners, failed } = usePartnerSites();

  return (
    <Card
      as="section"
      aria-labelledby="partners-title"
      className="flex flex-col gap-2"
      data-testid="partner-sites"
    >
      <h2 id="partners-title" className="flex items-center gap-2 font-sans text-base font-semibold">
        <Globe aria-hidden="true" className="size-5 text-ink-accent" />
        Partner site
      </h2>
      {failed && <p className="text-sm">The partner list could not be loaded.</p>}
      {partners?.map((p) => (
        <div key={p.network_url} className="flex flex-col gap-1 text-sm" data-partner-origin={p.origin}>
          <p>
            For research calls such as PhD positions, the assistant can ask{" "}
            <a
              href={p.page_url}
              className="font-semibold underline"
              rel="noopener noreferrer"
              target="_blank"
            >
              {p.name}
            </a>
            . {p.run_by} It asks only after you select <strong>Allow</strong> on a card in the chat.
          </p>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
            <dt className="font-semibold">Origin</dt>
            <dd className="break-all" data-testid="partner-origin">
              {p.origin}
            </dd>
            <dt className="font-semibold">Network</dt>
            <dd className="break-all" data-testid="partner-network">
              {p.network_url}
            </dd>
            <dt className="font-semibold">It gets</dt>
            <dd>{p.receives}</dd>
            <dt className="font-semibold">It cannot</dt>
            <dd>{p.cannot}</dd>
          </dl>
        </div>
      ))}
    </Card>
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
            <p>The page still works: you can browse, search, filter and save opportunities yourself.</p>
          </Alert>
        )}

        <section aria-label="Assistant chat, agents and AI model settings" className="min-w-0">
          <div ref={ref} data-testid="assistant-mount" />
        </section>

        <div className="grid gap-6 md:grid-cols-3">
          <Card as="section" lift aria-labelledby="agents-title" className="flex flex-col gap-2">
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
          <Card as="section" lift aria-labelledby="limits-title" className="flex flex-col gap-2">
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
          <Card as="section" lift aria-labelledby="setup-title" className="flex flex-col gap-2">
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

        <PartnerSitesCard />
      </PageBody>
    </>
  );
}
