import { Link } from "react-router";
import {
  ArrowDown,
  ArrowRight,
  BadgeCheck,
  Check,
  CircleStop,
  Database,
  ExternalLink,
  KeyRound,
  Lock,
  MessageSquareText,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Alert, Badge, Button, buttonClasses, Spinner } from "../components/ui";
import { PageBody } from "../components/layout/PageHeader.jsx";
import { RecordedRun } from "../components/opportunity/RecordedRun.jsx";
import { useDocumentTitle } from "../hooks/useDocumentTitle.js";
import { useAssistant } from "../hooks/useAssistant.js";
import { usePartnerSites } from "../hooks/usePartnerSites.js";
import { useT } from "../lib/i18n.js";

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
  const { t } = useT();
  const phase = PHASES[state.phase] ?? PHASES.loading;
  const running = state.phase === "running";
  const setup = state.setup;
  return (
    <section aria-labelledby="assistant-status-title" className="chat-status">
      <h2 id="assistant-status-title" className="sr-only">
        {t("Assistant status")}
      </h2>
      <div className="flex flex-wrap items-center gap-3">
        <Badge tone={phase.tone}>{t(phase.label)}</Badge>
        {setup?.demo && <Badge tone="warning">{t("Demo mode")}</Badge>}
        {running && <Spinner size="sm" decorative />}
        <p
          id="assistant-status"
          role="status"
          className="min-w-0 basis-full text-sm text-ink-muted sm:flex-1 sm:basis-0"
          data-testid="assistant-status"
          data-phase={state.phase}
        >
          {statusText(state, t)}
        </p>
        {running && (
          <Button variant="secondary" size="sm" icon={CircleStop} onClick={stop} data-testid="assistant-stop">
            {t("Stop")}
          </Button>
        )}
      </div>
      {setup?.demo && (
        <p className="text-sm text-ink-muted" data-testid="assistant-demo">
          {t(
            "No key is set, so a script answers common questions from the verified records. It is not an AI model. To ask in your own words, connect an AI provider in ⚙ AI model settings below.",
          )}
        </p>
      )}
      {setup && !setup.demo && (
        <dl className="chat-setup">
          <div>
            <dt>{t("AI provider")}</dt>
            <dd className="font-mono" data-testid="assistant-router">
              {setup.router || t("none")}
            </dd>
          </div>
          <div>
            <dt>{t("Model")}</dt>
            <dd className="font-mono" data-testid="assistant-model">
              {setup.model || t("none")}
            </dd>
          </div>
          {setup.backup && (
            <div>
              <dt>{t("Backup model used (the chosen one was busy)")}</dt>
              <dd className="font-mono" data-testid="assistant-backup">
                {setup.backup}
              </dd>
            </div>
          )}
          <div>
            <dt>{t("Your key")}</dt>
            <dd>{setup.keySaved ? t("Saved in this browser only (never shown)") : t("Not set")}</dd>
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
    // The button names stay in English: they are the official runtime's own labels.
    text: (t) => (
      <>
        {t("Open ⚙ AI model settings under the chat. Select")} <strong>Connect with OpenRouter</strong>{" "}
        {t("or")} <strong>Connect with Otari (US)</strong> / <strong>(EU)</strong>,{" "}
        {t("or paste a key, then")} <strong>Save and start</strong>.
      </>
    ),
  },
  { title: "Ask in your own words", text: "A subject, a level of study, a country or a budget." },
  {
    title: "Check the official source",
    text: "Every answer links to its record and the provider's own page.",
  },
];

function currentStep(phase, demo) {
  if (demo && phase === "ready") return 0;
  if (phase === "needs_key") return 0;
  if (["ready", "running", "failed", "stopped"].includes(phase)) return 1;
  if (phase === "done") return 2;
  return -1;
}

function UseSteps({ phase, demo }) {
  const { t } = useT();
  const current = currentStep(phase, demo);
  return (
    <section aria-labelledby="use-title">
      <h2 id="use-title" className="sr-only">
        {t("How to use the assistant")}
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
                  {state === "done" && <span className="sr-only">{t("Done:")} </span>}
                  {t(step.title)}
                </span>
                <span className="mt-1 block text-sm text-ink-muted">
                  {typeof step.text === "function" ? step.text(t) : t(step.text)}
                </span>
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function statusText(state, t) {
  switch (state.phase) {
    case "needs_key":
      return t(
        "To start, connect an AI provider in ⚙ AI model settings below. Nothing is sent until you do.",
      );
    case "ready":
      return t("Ready. Write your question in the chat below.");
    case "running":
      return `${state.step || t("Working")}…`;
    case "done":
      return t(
        "Answered. Every fact comes from this site's verified records; check the official links before you apply.",
      );
    case "failed":
      return t("The request could not finish. The chat below says why and what to try next.");
    case "stopped":
      return t("You stopped the request. Nothing more runs for it. You can ask again.");
    case "boot_failed":
    case "load_failed":
      return t("The assistant could not load. You can still browse and search the opportunities yourself.");
    default:
      return t("Starting the assistant…");
  }
}

/**
 * The partner sites the assistant may ask, with each one's origin and network, what it
 * receives and what it cannot do. The assistant asks one only after the visitor approves a
 * card in the chat, which names the same site and shows the request first.
 */
function PartnerSites() {
  const { t } = useT();
  const { partners, failed } = usePartnerSites();
  return (
    <div className="know-col" data-testid="partner-sites">
      <h3 className="know-title">{t("Partner site")}</h3>
      {failed && <p>{t("The partner list could not be loaded.")}</p>}
      {partners?.map((p) => (
        <div key={p.network_url} className="flex flex-col gap-3" data-partner-origin={p.origin}>
          <p>
            {t("For research calls such as PhD positions, the assistant can ask")}{" "}
            <a href={p.page_url} rel="noopener noreferrer" target="_blank">
              {p.name}
              <ExternalLink aria-hidden="true" className="ml-1 inline size-3.5 align-[-0.1em]" />
            </a>
            . {t(p.run_by)} {t("It asks only after you select")} <strong>Allow</strong>{" "}
            {t("on a card in the chat.")}
          </p>
          <dl className="know-facts">
            <dt>{t("Origin")}</dt>
            <dd className="break-all" data-testid="partner-origin">
              {p.origin}
            </dd>
            <dt>{t("Network")}</dt>
            <dd className="break-all" data-testid="partner-network">
              {p.network_url}
            </dd>
            <dt>{t("It gets")}</dt>
            <dd>{t(p.receives)}</dd>
            <dt>{t("It cannot")}</dt>
            <dd>{t(p.cannot)}</dd>
          </dl>
        </div>
      ))}
    </div>
  );
}

// The path a question takes, shown beside the title. The lit stage follows the live phase.
const FLOW = [
  { icon: MessageSquareText, title: "You ask", text: "In your own words, any language level." },
  { icon: Sparkles, title: "Opportunity Concierge", text: "Works out what you mean." },
  { icon: Search, title: "Opportunity Researcher", text: "Searches the verified records only." },
  { icon: Database, title: "Answer with sources", text: "Every fact links to its official page." },
];

function flowStage(phase) {
  if (phase === "running") return 2;
  if (phase === "done") return 3;
  if (phase === "ready") return 0;
  return -1;
}

// Questions a visitor can start from. Choosing one puts it in the chat box when the chat is
// ready; otherwise it only takes the visitor to the chat.
const EXAMPLES = [
  "I finished secondary school in Mogadishu. Which scholarships could I apply for, and is any of them a loan?",
  "Fully funded master's scholarships open to Somalia",
  "Free Python courses for beginners",
];

function openRecorded() {
  const example = document.getElementById("recorded-example");
  if (example) example.open = true;
}

function askExample(text) {
  const input = document.getElementById("ns-input");
  document.getElementById("assistant-chat")?.scrollIntoView({ block: "start" });
  if (!input || input.disabled) return;
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  setter?.call(input, text);
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.focus({ preventScroll: true });
}

function AssistantHero({ phase }) {
  const { t } = useT();
  useDocumentTitle(t("Opportunity assistant"));
  const stage = flowStage(phase);
  const status = PHASES[phase] ?? PHASES.loading;
  return (
    <header className="on-inverse surface-hero">
      <div className="mx-auto grid max-w-content items-center gap-12 px-4 pt-12 pb-16 md:px-6 md:pt-16 md:pb-20 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <p className="eyebrow glass rise text-ink-inverse-accent" style={{ "--rise-delay": "0ms" }}>
            {t("Ask, compare, decide")}
          </p>
          <h1 className="rise mt-5 text-4xl md:text-5xl lg:text-[3.75rem]" style={{ "--rise-delay": "60ms" }}>
            {t("Opportunity")} <span className="ink-gradient">{t("assistant")}</span>
          </h1>
          <p
            className="rise mt-5 max-w-xl font-serif text-xl text-ink-inverse md:text-2xl"
            style={{ "--rise-delay": "120ms" }}
          >
            {t("Ask in your own words. Get answers you can check.")}
          </p>
          <p className="rise mt-4 max-w-prose text-ink-inverse-muted" style={{ "--rise-delay": "160ms" }}>
            {t(
              "Describe what you need: a subject, a level of study, a country or a budget. Two agents search the same verified records you can browse, and every answer links to its official source.",
            )}
          </p>
          <div className="rise mt-8 flex flex-wrap items-center gap-3" style={{ "--rise-delay": "200ms" }}>
            <a href="#assistant-chat" className={buttonClasses({ variant: "accent", size: "lg" })}>
              {t("Start asking")}
              <ArrowDown aria-hidden="true" className="size-5" />
            </a>
            <a href="#recorded-example" className="hero-link" onClick={openRecorded}>
              {t("See a recorded example")}
            </a>
            <a href="/how-it-works" className="hero-link">
              {t("How the agents work")}
              <ArrowRight aria-hidden="true" className="size-4" />
            </a>
          </div>
          <div className="rise mt-9" style={{ "--rise-delay": "240ms" }}>
            <p className="text-xs font-semibold tracking-wide text-ink-inverse-muted uppercase">
              {t("Try asking")}
            </p>
            <ul className="mt-3 flex flex-wrap gap-2">
              {EXAMPLES.map((text) => (
                <li key={text}>
                  <button type="button" className="ask-chip" onClick={() => askExample(t(text))}>
                    <Sparkles aria-hidden="true" className="size-3.5 shrink-0" />
                    {t(text)}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="rise" style={{ "--rise-delay": "200ms" }}>
          <div className="agent-flow">
            <div className="agent-flow-head">
              <span className="text-sm font-semibold text-ink-inverse">{t("How your question travels")}</span>
              <span className="shrink-0 whitespace-nowrap">
                <Badge tone={status.tone}>{t(status.label)}</Badge>
              </span>
            </div>
            <ol className="agent-flow-list">
              {FLOW.map(({ icon: Icon, title, text }, i) => (
                <li
                  key={title}
                  data-state={stage < 0 ? undefined : i < stage ? "done" : i === stage ? "now" : undefined}
                >
                  <span aria-hidden="true" className="agent-flow-node">
                    <Icon className="size-4.5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-semibold text-ink-inverse">{t(title)}</span>
                    <span className="block text-sm text-ink-inverse-muted">{t(text)}</span>
                  </span>
                </li>
              ))}
            </ol>
            <ul className="agent-flow-facts">
              {ASSISTANT_FACTS.map(({ icon: Icon, text }) => (
                <li key={text}>
                  <Icon aria-hidden="true" className="size-4 shrink-0 text-ink-inverse-accent" />
                  {t(text)}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </header>
  );
}

export default function AssistantPage() {
  const { t } = useT();
  const { ref, state, limits, stop } = useAssistant();
  const unavailable = state.phase === "boot_failed" || state.phase === "load_failed";

  return (
    <>
      <AssistantHero phase={state.phase} />

      <PageBody>
        <div className="mx-auto flex max-w-[66rem] flex-col gap-8">
          <UseSteps phase={state.phase} demo={Boolean(state.setup?.demo)} />

          {unavailable && (
            <Alert
              tone="error"
              title={t("The assistant is unavailable")}
              action={<Link to="/opportunities">{t("Browse opportunities")}</Link>}
            >
              <p>
                {t("The page still works: you can browse, search, filter and save opportunities yourself.")}
              </p>
            </Alert>
          )}

          <div id="assistant-chat" className="chat-shell">
            <StatusBar state={state} stop={stop} />
            <section aria-label={t("Assistant chat, agents and AI model settings")} className="chat-stage">
              <div ref={ref} data-testid="assistant-mount" />
            </section>
          </div>

          <RecordedRun id="recorded-example" />

          <p className="flex gap-3 text-sm text-ink-muted">
            <Lock aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-ink-accent" />
            <span>
              <strong className="text-ink-strong">{t("What is sent, and where.")}</strong>{" "}
              {t(
                "Your messages, and the opportunity records the assistant reads, go to the AI provider you choose in ⚙ AI model settings. Your key stays in this browser and is sent only to that provider: never to this site, partner sites or anyone else. You approve every save before it happens.",
              )}{" "}
              {t(
                "In demo mode, with no key, your messages go to this site's own script, which keeps nothing.",
              )}
            </span>
          </p>

          <section aria-labelledby="know-title" className="know">
            <h2 id="know-title" className="text-2xl">
              {t("Good to know")}
            </h2>
            <div className="know-grid">
              <div className="know-col">
                <h3 className="know-title">{t("Two agents")}</h3>
                <p>
                  {t("The")} <strong>Opportunity Concierge</strong>{" "}
                  {t("understands your request and explains the answer. It hands every search to the")}{" "}
                  <strong>Opportunity Researcher</strong>
                  {t(
                    ", which reads this site's verified records and changes nothing. The Agents panel shows each step.",
                  )}
                </p>
              </div>
              <div className="know-col">
                <h3 className="know-title">{t("Limits")}</h3>
                <p>
                  {limits
                    ? t(
                        "Each question stops after {seconds} seconds, {runs} agent runs or {steps} steps per agent. You can press Stop at any time.",
                        { seconds: limits.seconds, runs: limits.agentCalls, steps: limits.stepsPerAgent },
                      )
                    : t(
                        "Each question has a time limit and a step limit, and you can press Stop at any time.",
                      )}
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
