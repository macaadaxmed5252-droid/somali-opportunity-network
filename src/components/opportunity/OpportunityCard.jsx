import { Link } from "react-router";
import { ArrowUpRight, Building2, Wallet } from "lucide-react";
import { Badge, Card } from "../ui";
import { categoryLabel, costLabel, isDemo, isStale } from "./format.js";
import { CATEGORY_ICONS } from "./categoryIcons.js";
import { DeadlineText, DemoBadge, EligibilityBadge, StaleBadge } from "./OpportunityMeta.jsx";
import { SaveButton } from "./SaveButton.jsx";
import { useT } from "../../lib/i18n.js";

/**
 * One opportunity in a list. The title link is the card's main action; the save button is a
 * separate control, so keyboard users get two clear stops per card. `headingLevel` keeps the
 * heading order correct wherever the card is used.
 */
export function OpportunityCard({ record, headingLevel = 3, today }) {
  const { t } = useT();
  const Heading = `h${headingLevel}`;
  const Icon = CATEGORY_ICONS[record.category] ?? Building2;
  return (
    <Card as="article" lift className="relative flex h-full flex-col gap-3 overflow-hidden pt-7">
      <span aria-hidden="true" className="brand-stripe absolute inset-x-0 top-0" />
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="tag">{categoryLabel(record.category)}</Badge>
          {isDemo(record) && <DemoBadge />}
          {isStale(record, today) && <StaleBadge />}
        </div>
        <span aria-hidden="true" className="tile-3d size-10 shrink-0">
          <Icon className="size-5" />
        </span>
      </div>
      <Heading className="text-xl leading-snug">
        <Link
          to={`/opportunities/${record.id}`}
          className="text-ink-strong no-underline decoration-highlight decoration-2 underline-offset-4 hover:underline"
        >
          {record.title}
        </Link>
      </Heading>
      <p className="flex items-center gap-1.5 text-sm text-ink-muted">
        <Building2 aria-hidden="true" className="size-4 shrink-0" />
        {record.provider}
      </p>
      <p className="text-sm">{record.summary}</p>
      <dl className="mt-auto grid gap-2 rounded-lg bg-sunken/60 p-3 text-sm">
        <div>
          <dt className="sr-only">{t("Applicants from Somalia")}</dt>
          <dd>
            <EligibilityBadge grade={record.somaliaEligibility?.grade} />
          </dd>
        </div>
        <div>
          <dt className="sr-only">{t("Cost")}</dt>
          <dd>
            <Wallet aria-hidden="true" className="mr-1.5 inline size-4 align-[-0.2em] text-ink-muted" />
            {costLabel(record.cost)}
          </dd>
        </div>
        <div>
          <dt className="sr-only">{t("Deadline")}</dt>
          <dd>
            <DeadlineText deadline={record.deadline} today={today} />
          </dd>
        </div>
      </dl>
      <div className="flex items-center justify-between gap-3">
        <SaveButton id={record.id} title={record.title} />
        <ArrowUpRight aria-hidden="true" className="card-arrow size-5 text-ink-accent" />
      </div>
    </Card>
  );
}

/** Placeholder card shape while records load (hidden from assistive tech; pair with a status). */
export function OpportunityCardSkeleton() {
  return (
    <Card className="flex flex-col gap-3 pt-7" aria-hidden="true">
      <span className="block h-5 w-24 animate-pulse rounded-sm bg-sunken" />
      <span className="block h-6 w-3/4 animate-pulse rounded-sm bg-sunken" />
      <span className="block h-4 w-1/2 animate-pulse rounded-sm bg-sunken" />
      <span className="block h-16 w-full animate-pulse rounded-sm bg-sunken" />
    </Card>
  );
}
