import { Link } from "react-router";
import { ArrowUpRight, Building2, CalendarClock, ShieldCheck, Wallet } from "lucide-react";
import { categoryLabel, costLabel, isDemo } from "./format.js";
import { CATEGORY_ICONS } from "./categoryIcons.js";
import { DeadlineText, DemoBadge, EligibilityBadge } from "./OpportunityMeta.jsx";
import { SaveButton } from "./SaveButton.jsx";
import { useT } from "../../lib/i18n.js";

/**
 * A featured opportunity on the home page: a dark cover with the category and a large index
 * numeral, then the record with its three key facts labelled in words. Same content and
 * controls as OpportunityCard (title link + save button), only a richer layout.
 */
export function OpportunityFeatureCard({ record, index, headingLevel = 3, today }) {
  const { t } = useT();
  const Heading = `h${headingLevel}`;
  const Icon = CATEGORY_ICONS[record.category] ?? Building2;
  return (
    <article className="feature-card card-3d group">
      <div className="feature-cover">
        <div className="flex items-start justify-between gap-3 p-5">
          <p className="text-xs font-semibold tracking-wide text-ink-inverse-accent uppercase">
            {categoryLabel(record.category)}
          </p>
          {isDemo(record) && <DemoBadge />}
        </div>
        {index != null && (
          <span aria-hidden="true" className="feature-index">
            {String(index + 1).padStart(2, "0")}
          </span>
        )}
      </div>
      <span aria-hidden="true" className="relative block">
        <span className="tile-3d feature-tile size-14">
          <Icon className="size-7" />
        </span>
      </span>

      <div className="flex flex-1 flex-col gap-3 px-6 pt-10 pb-6">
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
        <p className="line-clamp-3 text-sm">{record.summary}</p>

        <dl className="feature-facts mt-auto text-sm">
          <div>
            <ShieldCheck aria-hidden="true" className="mt-0.5 size-4 text-ink-accent" />
            <dt className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
              {t("Applicants from Somalia")}
            </dt>
            <dd className="col-start-2">
              <EligibilityBadge grade={record.somaliaEligibility?.grade} />
            </dd>
          </div>
          <div>
            <Wallet aria-hidden="true" className="mt-0.5 size-4 text-ink-accent" />
            <dt className="text-xs font-semibold tracking-wide text-ink-muted uppercase">{t("Cost")}</dt>
            <dd className="col-start-2 font-medium text-ink-strong">{costLabel(record.cost)}</dd>
          </div>
          <div>
            <CalendarClock aria-hidden="true" className="mt-0.5 size-4 text-ink-accent" />
            <dt className="text-xs font-semibold tracking-wide text-ink-muted uppercase">{t("Deadline")}</dt>
            <dd className="col-start-2 [&>span>svg:first-child]:hidden">
              <DeadlineText deadline={record.deadline} today={today} />
            </dd>
          </div>
        </dl>

        <div className="mt-2 flex items-center justify-between gap-3">
          <SaveButton id={record.id} title={record.title} />
          <span aria-hidden="true" className="feature-go">
            <ArrowUpRight className="size-5" />
          </span>
        </div>
      </div>
    </article>
  );
}
