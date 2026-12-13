import { Link } from "react-router";
import { Building2, Wallet } from "lucide-react";
import { Badge, Card } from "../ui";
import { categoryLabel, costLabel, isDemo } from "./format.js";
import { DeadlineText, DemoBadge, EligibilityBadge } from "./OpportunityMeta.jsx";
import { SaveButton } from "./SaveButton.jsx";

/**
 * One opportunity in a list. The title link is the card's main action; the save button is a
 * separate control, so keyboard users get two clear stops per card. `headingLevel` keeps the
 * heading order correct wherever the card is used.
 */
export function OpportunityCard({ record, headingLevel = 3, today }) {
  const Heading = `h${headingLevel}`;
  return (
    <Card as="article" className="flex h-full flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Badge>{categoryLabel(record.category)}</Badge>
        {isDemo(record) && <DemoBadge />}
      </div>
      <Heading className="text-xl leading-snug">
        <Link to={`/opportunities/${record.id}`} className="text-ink-strong no-underline hover:underline">
          {record.title}
        </Link>
      </Heading>
      <p className="flex items-center gap-1.5 text-sm text-ink-muted">
        <Building2 aria-hidden="true" className="size-4 shrink-0" />
        {record.provider}
      </p>
      <p className="text-sm">{record.summary}</p>
      <dl className="mt-auto grid gap-2 border-t border-line pt-3 text-sm">
        <div>
          <dt className="sr-only">Applicants from Somalia</dt>
          <dd>
            <EligibilityBadge grade={record.somaliaEligibility?.grade} />
          </dd>
        </div>
        <div>
          <dt className="sr-only">Cost</dt>
          <dd>
            <Wallet aria-hidden="true" className="mr-1.5 inline size-4 align-[-0.2em] text-ink-muted" />
            {costLabel(record.cost)}
          </dd>
        </div>
        <div>
          <dt className="sr-only">Deadline</dt>
          <dd>
            <DeadlineText deadline={record.deadline} today={today} />
          </dd>
        </div>
      </dl>
      <div>
        <SaveButton id={record.id} title={record.title} />
      </div>
    </Card>
  );
}

/** Placeholder card shape while records load (hidden from assistive tech; pair with a status). */
export function OpportunityCardSkeleton() {
  return (
    <Card className="flex flex-col gap-3" aria-hidden="true">
      <span className="block h-5 w-24 animate-pulse rounded-sm bg-sunken" />
      <span className="block h-6 w-3/4 animate-pulse rounded-sm bg-sunken" />
      <span className="block h-4 w-1/2 animate-pulse rounded-sm bg-sunken" />
      <span className="block h-16 w-full animate-pulse rounded-sm bg-sunken" />
    </Card>
  );
}
