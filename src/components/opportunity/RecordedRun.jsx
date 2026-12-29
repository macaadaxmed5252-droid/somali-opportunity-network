import { useEffect, useRef } from "react";
import { CirclePlay } from "lucide-react";
import english from "../../config/recordedRuns/en.json";
import somali from "../../config/recordedRuns/so.json";
import { useT } from "../../lib/i18n.js";
import { importPublicModule } from "../../lib/publicModule.js";

const AGENTS = {
  opportunity_concierge: "Opportunity Concierge",
  opportunity_researcher: "Opportunity Researcher",
};

const words = (name) => name.replace(/^website_/, "").replaceAll("_", " ");

function Step({ step }) {
  const { t } = useT();
  const asked = AGENTS[step.tool];
  return (
    <li>
      <strong>{AGENTS[step.agent]}</strong>{" "}
      {asked ? (
        <>
          {t("asked the")} <strong>{asked}</strong>: <q>{step.args.request}</q>
        </>
      ) : (
        <>
          {t("used the website action")} <code>{words(step.tool)}</code>
          {Object.keys(step.args).length > 0 && (
            <>
              {": "}
              {Object.entries(step.args)
                .map(([key, value]) => `${words(key)} = ${value}`)
                .join(", ")}
            </>
          )}
        </>
      )}
    </li>
  );
}

/**
 * One real run of the agent network, shown word for word to visitors without an AI key. It is
 * written by `scripts/live-network.mjs --record`, never by hand, and labelled as a recording.
 */
export function RecordedRun({ id }) {
  const { t, locale, formatDate } = useT();
  const run = locale === "so" ? somali : english;
  const answer = useRef(null);
  useEffect(() => {
    let current = true;
    // The chat's own renderer: it builds text nodes and safe links, never raw HTML.
    importPublicModule("/runtime/cruse-render.js")
      .then(({ renderMarkdown }) => {
        if (current && answer.current) renderMarkdown(answer.current, run.answer);
      })
      .catch(() => {
        if (current && answer.current) answer.current.textContent = run.answer;
      });
    return () => {
      current = false;
    };
  }, [run]);
  return (
    <details id={id} className="recorded" data-testid="recorded-run">
      <summary>
        <CirclePlay aria-hidden="true" className="size-5 shrink-0 text-ink-accent" />
        <span>
          <span className="block font-semibold text-ink-strong">
            {t("No AI key? See a recorded example")}
          </span>
          <span className="block text-sm text-ink-muted">
            {t("A real run of both agents, word for word. This is a recording, not a live answer.")}
          </span>
        </span>
      </summary>
      <div className="recorded-body">
        <p className="recorded-label">
          {t("Recorded on {date} with the model {model}, in {seconds} seconds.", {
            date: formatDate(run.recordedOn),
            model: run.model,
            seconds: run.seconds,
          })}{" "}
          {t("AI answers vary and can contain mistakes. Check the official links.")}
        </p>
        <h3 className="know-title">{t("The question")}</h3>
        <p className="recorded-question">{run.question}</p>
        <h3 className="know-title">{t("What the agents did")}</h3>
        <ol className="recorded-steps">
          {run.steps.map((step, i) => (
            <Step key={i} step={step} />
          ))}
        </ol>
        <h3 className="know-title">{t("The answer")}</h3>
        <div ref={answer} className="recorded-answer" data-testid="recorded-answer" />
      </div>
    </details>
  );
}
