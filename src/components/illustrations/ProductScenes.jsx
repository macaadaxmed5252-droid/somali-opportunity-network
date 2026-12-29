import {
  ArrowUp,
  ArrowUpRight,
  CalendarCheck,
  FileJson,
  Globe2,
  Search,
  ShieldCheck,
  Sparkles,
  Workflow,
} from "lucide-react";
import { LogoMark } from "../brand/Logo.jsx";
import { CATEGORY_ICONS, EligibilityBadge, categoryLabel, costLabel } from "../opportunity";
import { CATEGORIES } from "../../config/opportunities.js";
import { useOpportunityStore } from "../../hooks/useOpportunityStore.js";
import { formatDate, todayIso } from "../../lib/dates.js";
import { byFeatured, featuredPerCategory } from "../../lib/featured.js";
import { useT } from "../../lib/i18n.js";

/*
 * Pictures for the home hero and the Assistant, How it works and About headers, drawn in HTML
 * with the brand tokens (styles/showcase.css: .stage, .deck-*, .chat-*, .flow-*, .orbit-*).
 * Every title, grade, count, date and source shown comes from the live verified records, so
 * the pictures never claim more than the data does. Decorative: callers wrap them in
 * aria-hidden, and nothing inside is focusable. Motion is slow and stops for reduced motion.
 */

const CONFIRMED = new Set(["explicit", "all_countries", "country_group"]);

function useRecords() {
  const { status, snapshot } = useOpportunityStore();
  return status === "ready" ? snapshot.records.items : null;
}

const hostOf = (url) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
};

// The record the scenes tell their story with: the first one whose source names Somalia.
const featured = (records) => {
  const ordered = records ? byFeatured(records, todayIso()) : [];
  return ordered.find((r) => r.somaliaEligibility?.grade === "explicit") ?? ordered[0] ?? null;
};

// Soft amber light and a slowly turning ring behind every scene.
function Glow() {
  return (
    <>
      <span className="stage-glow" />
      <span className="stage-ring" />
    </>
  );
}

function FloatChip({ icon: Icon, title, text, className, delay = "0s" }) {
  return (
    <span className={`float-chip ${className}`} style={{ "--float-delay": delay }}>
      <span className="float-chip-icon">
        <Icon className="size-4" />
      </span>
      <span className="leading-tight">
        <span className="block text-sm font-semibold text-ink-strong">{title}</span>
        {text && <span className="block text-xs text-ink-muted">{text}</span>}
      </span>
    </span>
  );
}

/* ------------------------------------------------------------------ home hero: a record deck */

function DeckCard({ record, index }) {
  const { t } = useT();
  const Icon = CATEGORY_ICONS[record.category];
  return (
    <div className="deck-card" style={{ "--i": index }}>
      <div className="deck-cover">
        <span className="flex items-center gap-2 text-[0.7rem] font-semibold tracking-wider text-ink-inverse-accent uppercase">
          <Icon className="size-3.5" />
          {categoryLabel(record.category)}
        </span>
        <span className="deck-cost">{costLabel(record.cost)}</span>
      </div>
      <div className="flex flex-1 flex-col px-6 pt-5 pb-5">
        <span className="line-clamp-2 font-serif text-[1.45rem] leading-tight font-semibold text-ink-strong">
          {record.title}
        </span>
        <span className="mt-1.5 block truncate text-sm text-ink-muted">{record.provider}</span>
        <span className="deck-facts">
          <span className="col-span-2">
            <span className="deck-label">{t("Applicants from Somalia")}</span>
            <EligibilityBadge grade={record.somaliaEligibility?.grade} />
          </span>
          <span>
            <span className="deck-label">{t("Checked")}</span>
            <span className="flex items-center gap-1.5 text-sm font-medium text-ink-strong">
              <CalendarCheck className="size-4 shrink-0 text-ink-accent" />
              {formatDate(record.verifiedOn)}
            </span>
          </span>
          <span className="min-w-0">
            <span className="deck-label">{t("Official source")}</span>
            <span className="flex items-center gap-1 text-sm font-medium text-ink-strong">
              <span className="truncate">{hostOf(record.officialUrl)}</span>
              <ArrowUpRight className="size-3.5 shrink-0 text-ink-accent" />
            </span>
          </span>
        </span>
      </div>
    </div>
  );
}

/**
 * The home hero's picture: one verified record per main category, as a deck of cards. Every
 * few seconds the front card moves to the back and the next one comes forward.
 */
export function HeroShowcase() {
  const { t } = useT();
  const records = useRecords();
  const picks = records
    ? featuredPerCategory(records, ["scholarship", "course", "tech_program"], todayIso())
    : [];
  return (
    <div className="stage ml-auto w-full max-w-[29rem] pt-16 pb-14">
      <Glow />
      <div className="deck">
        {picks.map((record, i) => (
          <DeckCard key={record.id} record={record} index={i} />
        ))}
      </div>
      <FloatChip
        icon={ShieldCheck}
        title={records ? t("{n} verified records", { n: records.length }) : t("Verified records")}
        text={t("Checked on official pages")}
        className="top-0 -left-12"
      />
      <FloatChip
        icon={Globe2}
        title={t("Somalia eligibility")}
        text={t("Shown on every record")}
        className="-right-8 bottom-0"
        delay="-3.5s"
      />
    </div>
  );
}

/* ------------------------------------------------------------------ assistant: a conversation */

export function AssistantScene() {
  const { t } = useT();
  const records = useRecords();
  const matches =
    records?.filter(
      (r) =>
        r.category === "scholarship" &&
        r.cost?.type === "funded" &&
        CONFIRMED.has(r.somaliaEligibility?.grade),
    ) ?? [];
  const ScholarshipIcon = CATEGORY_ICONS.scholarship;
  return (
    <div className="stage px-4 pt-12 pb-14">
      <Glow />
      <div className="chat-window">
        <div className="chat-head">
          <span className="flex">
            <span className="chat-avatar">
              <Sparkles className="size-4" />
            </span>
            <span className="chat-avatar">
              <Search className="size-4" />
            </span>
          </span>
          <span className="min-w-0 leading-tight">
            <span className="block text-sm font-semibold text-ink-inverse">{t("Opportunity assistant")}</span>
            <span className="block text-xs text-ink-inverse-muted">{t("Two agents, verified records")}</span>
          </span>
          <span className="ml-auto flex items-center gap-1.5 text-xs font-medium text-ink-inverse-accent">
            <span className="chat-live" />
            {t("Ready")}
          </span>
        </div>

        <div className="chat-body">
          <span className="chat-bubble rise" data-from="you" style={{ "--rise-delay": "400ms" }}>
            {t("Fully funded scholarships I can apply for from Somalia?")}
          </span>
          <span className="chat-bubble rise" data-from="agent" style={{ "--rise-delay": "900ms" }}>
            {records ? (
              <>
                {t("I found")} <strong className="text-ink-strong">{matches.length}</strong>{" "}
                {matches.length === 1
                  ? t("fully funded scholarship whose official page accepts applicants from Somalia.")
                  : t("fully funded scholarships whose official pages accept applicants from Somalia.")}
                <span className="mt-3 flex flex-col gap-2">
                  {matches.slice(0, 2).map((record) => (
                    <span key={record.id} className="chat-result">
                      <span className="tile-3d size-8 shrink-0">
                        <ScholarshipIcon className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold text-ink-strong">{record.title}</span>
                        <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted">
                          <EligibilityBadge grade={record.somaliaEligibility?.grade} />
                          <span className="flex items-center gap-1">
                            <Globe2 className="size-3" />
                            {hostOf(record.officialUrl)}
                          </span>
                        </span>
                      </span>
                    </span>
                  ))}
                </span>
              </>
            ) : (
              <span className="chat-typing">
                <span />
                <span />
                <span />
              </span>
            )}
          </span>
        </div>

        <div className="chat-composer">
          {t("Ask in your own words…")}
          <span className="chat-send">
            <ArrowUp className="size-4" />
          </span>
        </div>
      </div>
      <FloatChip
        icon={Sparkles}
        title="Concierge"
        text={t("Understands your request")}
        className="top-0 -left-8"
      />
      <FloatChip
        icon={Search}
        title="Researcher"
        text={t("Searches verified records")}
        className="-right-6 bottom-0"
        delay="-3.5s"
      />
    </div>
  );
}

/* ------------------------------------------------------------------ how it works: three parts */

export function ArchitectureScene() {
  const { t } = useT();
  const records = useRecords();
  const record = featured(records);
  return (
    <div className="stage flow-stage">
      <Glow />
      <svg className="flow-lines" viewBox="0 0 100 100" preserveAspectRatio="none" focusable="false">
        <path d="M 70 14 C 92 14, 94 26, 88 38" />
        <path d="M 30 56 C 8 56, 6 66, 12 73" />
      </svg>

      <div className="flow-card flow-dark top-0 left-0" style={{ "--z": "20px" }}>
        <span className="flow-step">1</span>
        <span className="flow-icon">
          <FileJson className="size-5" />
        </span>
        <span className="min-w-0">
          <span className="block text-sm font-semibold text-ink-inverse">{t("Verified data")}</span>
          <span className="mt-1 block truncate font-mono text-[0.7rem] text-ink-inverse-muted">
            <span className="text-ink-inverse-accent">"somalia"</span>: "eligible"
          </span>
          <span className="mt-0.5 block text-xs text-ink-inverse-muted">
            {records
              ? t("{n} records from official sources", { n: records.length })
              : t("From official sources")}
          </span>
        </span>
      </div>

      <div className="flow-card top-[38%] right-0" style={{ "--z": "50px" }}>
        <span className="flow-step">2</span>
        <span className="flow-icon">
          <Workflow className="size-5" />
        </span>
        <span className="min-w-0">
          <span className="block text-sm font-semibold text-ink-strong">{t("Published agent network")}</span>
          <span className="mt-2 flex items-center gap-1.5">
            <span className="agent-chip">
              <Sparkles className="size-3" />
              Concierge
            </span>
            <span className="agent-link" />
            <span className="agent-chip">
              <Search className="size-3" />
              Researcher
            </span>
          </span>
        </span>
      </div>

      <div className="flow-card flow-browser bottom-0 left-[4%]" style={{ "--z": "80px" }}>
        <span className="flow-step">3</span>
        <span className="flex w-full min-w-0 flex-col">
          <span className="flex items-center gap-1.5">
            <span className="mock-dot" />
            <span className="mock-dot" />
            <span className="mock-dot" />
            <span className="ml-2 text-xs font-semibold text-ink-strong">{t("Your browser")}</span>
          </span>
          {record && (
            <span className="mt-3 flex items-center justify-between gap-3">
              <span className="truncate font-serif text-base font-semibold text-ink-strong">
                {record.title}
              </span>
              <span className="shrink-0 whitespace-nowrap">
                <EligibilityBadge grade={record.somaliaEligibility?.grade} />
              </span>
            </span>
          )}
        </span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ about: what it covers */

const ORBIT_SPOTS = ["top-0 left-0", "top-[16%] right-0", "bottom-[16%] left-0", "right-[4%] bottom-0"];

export function CoverageScene() {
  const { t } = useT();
  const records = useRecords();
  return (
    <div className="stage orbit-stage">
      <Glow />
      <span className="orbit-line" />
      <span className="orbit-core">
        <LogoMark className="size-14" />
      </span>
      {CATEGORIES.map((category, i) => {
        const Icon = CATEGORY_ICONS[category.id];
        const count = records?.filter((r) => r.category === category.id).length;
        return (
          <span
            key={category.id}
            className={`orbit-card ${ORBIT_SPOTS[i]}`}
            style={{ "--float-delay": `${-i * 1.7}s` }}
          >
            <span className="tile-3d size-10 shrink-0">
              <Icon className="size-5" />
            </span>
            <span className="min-w-0 leading-tight">
              <span className="block text-sm font-semibold text-ink-strong">{t(category.plural)}</span>
              <span className="mt-0.5 block text-xs text-ink-muted">
                {count != null ? t("{n} verified", { n: count }) : t("Verified")}
              </span>
            </span>
          </span>
        );
      })}
    </div>
  );
}
