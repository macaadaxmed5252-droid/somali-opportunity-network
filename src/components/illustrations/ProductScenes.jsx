import {
  ArrowUp,
  CalendarCheck,
  Check,
  FileJson,
  Globe2,
  Lock,
  Quote,
  Search,
  ShieldCheck,
  Sparkles,
  Workflow,
} from "lucide-react";
import { CATEGORY_ICONS, EligibilityBadge, categoryLabel, costLabel } from "../opportunity";
import { useOpportunityStore } from "../../hooks/useOpportunityStore.js";
import { formatDate } from "../../lib/dates.js";

/*
 * Realistic product views for the home hero and the page headers: the site's own interface,
 * drawn in HTML with the brand tokens (styles/showcase.css .mock-*, .chat-*, .layer-*, .paper*).
 * Every title, grade, date and source shown comes from the live verified records, so the
 * pictures never claim more than the data does. Decorative: callers wrap them in aria-hidden,
 * and nothing inside is focusable.
 */

const SITE_HOST = "somali-opportunity-network.pages.dev";
const CONFIRMED = new Set(["explicit", "all_countries"]);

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
const featured = (records) =>
  records?.find((r) => r.somaliaEligibility?.grade === "explicit") ?? records?.[0] ?? null;

function BrowserBar({ path }) {
  return (
    <div className="mock-bar">
      <span className="mock-dot" />
      <span className="mock-dot" />
      <span className="mock-dot" />
      <span className="mock-url">
        <Lock className="size-3 shrink-0" />
        <span className="truncate">
          {SITE_HOST}
          <span className="text-ink-strong">{path}</span>
        </span>
      </span>
    </div>
  );
}

function SkeletonLines({ rows = 3 }) {
  return Array.from({ length: rows }, (_, i) => <span key={i} className="mock-skeleton" />);
}

/* ------------------------------------------------------------------ home hero: the product */

function ShowcaseRecord({ record, index }) {
  const Icon = CATEGORY_ICONS[record.category];
  return (
    <li className="showcase-record" style={{ "--i": index }}>
      <span className="tile-3d size-10">
        <Icon className="size-5" />
      </span>
      <span className="min-w-0">
        <span className="block text-[0.68rem] font-semibold tracking-wider text-ink-accent uppercase">
          {categoryLabel(record.category)}
        </span>
        <span className="block truncate font-serif text-[1.05rem] leading-snug font-semibold text-ink-strong">
          {record.title}
        </span>
        <span className="block truncate text-xs text-ink-muted">{record.provider}</span>
      </span>
      <span className="mock-pill">{costLabel(record.cost)}</span>
      <span className="col-start-2 col-end-4 mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <EligibilityBadge grade={record.somaliaEligibility?.grade} />
        <span className="flex items-center gap-1 text-xs text-ink-muted">
          <CalendarCheck className="size-3.5" />
          Checked {formatDate(record.verifiedOn)}
        </span>
      </span>
    </li>
  );
}

/**
 * The home hero's picture: the Opportunities page as it really looks, with one verified record
 * per main category, and the eligibility evidence of the record that names Somalia pinned
 * beside it.
 */
export function HeroShowcase() {
  const records = useRecords();
  const picks = records
    ? ["scholarship", "course", "tech_program"]
        .map((category) => records.find((r) => r.category === category))
        .filter(Boolean)
    : null;
  const lead = featured(records);
  return (
    <div className="relative ml-auto w-full max-w-[31rem] pb-28">
      <div className="mock-window">
        <BrowserBar path="/opportunities" />
        <div className="p-4">
          <span className="mock-field">
            <Search className="size-4 shrink-0 text-ink-accent" />
            Scholarships, free courses, tech programs…
          </span>
          <span className="mt-3 flex items-center gap-1.5">
            <span className="mock-tab" data-active="">
              All
            </span>
            <span className="mock-tab">Scholarships</span>
            <span className="mock-tab">Free courses</span>
            <span className="mock-tab">Tech</span>
          </span>
          <ul className="mt-4 flex flex-col gap-2.5">
            {picks
              ? picks.map((record, i) => <ShowcaseRecord key={record.id} record={record} index={i} />)
              : [0, 1, 2].map((i) => (
                  <li key={i} className="showcase-record">
                    <span className="tile-3d size-10" />
                    <span className="flex flex-col gap-2">
                      <SkeletonLines rows={2} />
                    </span>
                  </li>
                ))}
          </ul>
        </div>
        <div className="mock-status">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="size-3.5 text-success" />
            {records ? `${records.length} verified records` : "Loading records"}
          </span>
          <span aria-hidden="true">·</span>
          <span>Official sources only</span>
        </div>
      </div>

      {lead?.somaliaEligibility?.quote && (
        <div className="mock-note -left-10 bottom-0 w-[16rem]">
          <span className="flex items-center gap-2 text-[0.68rem] font-semibold tracking-wider text-ink-accent uppercase">
            <Quote className="size-3.5" />
            Eligibility evidence
          </span>
          <span className="mt-2 line-clamp-3 block text-[0.8rem] leading-relaxed text-ink">
            “{lead.somaliaEligibility.quote}”
          </span>
          <span className="mt-3 flex items-center gap-1.5 text-xs font-medium text-ink-strong">
            <Globe2 className="size-3.5 text-ink-accent" />
            {hostOf(lead.somaliaEligibility.sourceUrl || lead.officialUrl)}
          </span>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ assistant: a conversation */

export function AssistantScene() {
  const records = useRecords();
  const matches =
    records?.filter(
      (r) =>
        r.category === "scholarship" &&
        r.cost?.type === "funded" &&
        CONFIRMED.has(r.somaliaEligibility?.grade),
    ) ?? [];
  return (
    <div className="mock-window">
      <div className="mock-bar gap-3">
        <span className="flex">
          <span className="chat-avatar">
            <Sparkles className="size-3.5" />
          </span>
          <span className="chat-avatar">
            <Search className="size-3.5" />
          </span>
        </span>
        <span className="min-w-0 leading-tight">
          <span className="block text-sm font-semibold text-ink-strong">Opportunity assistant</span>
          <span className="block text-[0.7rem] text-ink-muted">Concierge · Researcher</span>
        </span>
        <span className="ml-auto flex items-center gap-1.5 text-[0.7rem] font-medium text-success">
          <span className="chat-live" />
          Ready
        </span>
      </div>

      <div className="chat-body">
        <span className="chat-bubble rise" data-from="you" style={{ "--rise-delay": "300ms" }}>
          Fully funded scholarships I can apply for from Somalia?
        </span>
        <span className="chat-trace rise" style={{ "--rise-delay": "600ms" }}>
          <Check className="size-3 text-success" />
          researcher · website_filter_opportunities
        </span>
        <span className="chat-bubble rise" data-from="agent" style={{ "--rise-delay": "900ms" }}>
          {records ? (
            <>
              I found {matches.length} fully funded scholarship{matches.length === 1 ? "" : "s"} whose
              official pages accept applicants from Somalia:
              <span className="mt-2.5 flex flex-col gap-2">
                {matches.slice(0, 2).map((record) => (
                  <span key={record.id} className="chat-result">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold text-ink-strong">{record.title}</span>
                      <span className="mt-0.5 flex items-center gap-1 text-[0.68rem] text-ink-muted">
                        <Globe2 className="size-3" />
                        {hostOf(record.officialUrl)}
                      </span>
                    </span>
                    <EligibilityBadge grade={record.somaliaEligibility?.grade} />
                  </span>
                ))}
              </span>
            </>
          ) : (
            <span className="flex w-56 flex-col gap-2">
              <SkeletonLines />
            </span>
          )}
        </span>
      </div>

      <div className="chat-composer">
        Ask in your own words…
        <span className="chat-send">
          <ArrowUp className="size-4" />
        </span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ how it works: three layers */

// Lines of the Chevening record in public/data/opportunities.json, as published (other fields
// shown as …).
const CODE = [
  ["{"],
  ['  "id": ', '"chevening-scholarships"', ","],
  ['  "category": ', '"scholarship"', ","],
  ["  …"],
  ['  "country_restrictions": {'],
  ['    "somalia": ', '"eligible"'],
  ["  },"],
  ["  …"],
  ['  "verification_date": ', '"2026-12-13"'],
  ["}"],
];

const ACTIONS = ["search", "filter", "details", "compare", "save"];

export function ArchitectureScene() {
  const record = featured(useRecords());
  return (
    <div className="layer-stack">
      <div className="layer code-pane top-0 left-0 w-[64%]" style={{ "--z": "0px" }}>
        <span className="layer-tag">1 · Verified data</span>
        <div className="code-tabs">
          <FileJson className="size-3.5 text-ink-inverse-accent" />
          opportunities.json
        </div>
        <div className="px-3 py-2.5">
          {CODE.map(([key, value, end], i) => (
            <span key={i} className="code-line">
              <span className="code-num">{i + 1}</span>
              <span>
                <span className={value ? "tok-key" : "tok-punc"}>{key}</span>
                {value && <span className="tok-str">{value}</span>}
                {end && <span className="tok-punc">{end}</span>}
              </span>
            </span>
          ))}
        </div>
      </div>

      <div className="layer agent-pane top-[5.25rem] right-0 w-[47%]" style={{ "--z": "60px" }}>
        <span className="layer-tag">2 · Agent network</span>
        <span className="flex items-center gap-1.5 text-[0.7rem] font-semibold text-ink-strong">
          <Workflow className="size-3.5 text-ink-accent" />
          Published network
        </span>
        <span className="mt-2.5 flex flex-col gap-1.5">
          <span className="agent-node">
            <Sparkles className="size-3.5" />
            opportunity_concierge
          </span>
          <span className="agent-link" />
          <span className="agent-node">
            <Search className="size-3.5" />
            opportunity_researcher
          </span>
        </span>
        <span className="mt-2.5 flex flex-wrap gap-1">
          {ACTIONS.map((action) => (
            <span key={action} className="agent-action">
              {action}
            </span>
          ))}
        </span>
      </div>

      <div className="layer bottom-0 left-[3%] w-[52%]" style={{ "--z": "120px" }}>
        <span className="layer-tag">3 · Your browser</span>
        <div className="mock-window shadow-none">
          <BrowserBar path={record ? `/opportunities/${record.id}` : "/opportunities"} />
          <div className="p-3.5">
            {record ? (
              <>
                <span className="block truncate font-serif text-sm font-semibold text-ink-strong">
                  {record.title}
                </span>
                <span className="mt-2 flex flex-wrap items-center gap-2">
                  <EligibilityBadge grade={record.somaliaEligibility?.grade} />
                  <span className="flex items-center gap-1 text-[0.68rem] text-ink-muted">
                    <CalendarCheck className="size-3" />
                    {formatDate(record.verifiedOn)}
                  </span>
                </span>
              </>
            ) : (
              <span className="flex flex-col gap-2">
                <SkeletonLines rows={2} />
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ about: a record's check */

export function VerificationScene() {
  const record = featured(useRecords());
  const rows = record
    ? [
        { label: "Found on the provider's own website", detail: hostOf(record.officialUrl) },
        {
          label: "Eligibility quoted word for word",
          detail: record.somaliaEligibility?.quote,
          clamp: true,
        },
        { label: "Graded", badge: true },
      ]
    : [];
  return (
    <div className="relative px-3 pt-2 pb-8">
      <span className="paper paper-back" />
      <div className="paper p-6">
        <span className="flex items-center justify-between gap-3">
          <span className="font-mono text-[0.68rem] tracking-wider text-ink-muted uppercase">
            Record check
          </span>
          <span className="font-mono text-[0.68rem] text-ink-muted">{record?.id ?? ""}</span>
        </span>
        {record ? (
          <>
            <span className="mt-3 block font-serif text-xl leading-snug font-semibold text-ink-strong">
              {record.title}
            </span>
            <span className="mt-0.5 block truncate text-xs text-ink-muted">{record.provider}</span>
            <span className="mt-4 flex flex-col">
              {rows.map((row) => (
                <span key={row.label} className="paper-row">
                  <span className="check-dot">
                    <Check className="size-3.5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-ink-strong">{row.label}</span>
                    {row.badge ? (
                      <span className="mt-1.5 block">
                        <EligibilityBadge grade={record.somaliaEligibility?.grade} />
                      </span>
                    ) : (
                      <span
                        className={`mt-0.5 block text-xs text-ink-muted ${row.clamp ? "line-clamp-2 italic" : ""}`}
                      >
                        {row.clamp ? `“${row.detail}”` : row.detail}
                      </span>
                    )}
                  </span>
                </span>
              ))}
            </span>
          </>
        ) : (
          <span className="mt-4 flex flex-col gap-2">
            <SkeletonLines rows={4} />
          </span>
        )}
      </div>
      {record && (
        <span className="stamp">
          <span>
            Checked
            <span className="mt-1 block text-[0.72rem] tracking-normal">{formatDate(record.verifiedOn)}</span>
          </span>
        </span>
      )}
    </div>
  );
}
