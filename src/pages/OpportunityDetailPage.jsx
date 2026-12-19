import { useEffect } from "react";
import { Link, useParams } from "react-router";
import { ArrowLeft, ExternalLink, FileQuestion, RotateCcw } from "lucide-react";
import { Alert, Badge, Button, buttonClasses, Card, EmptyState, Spinner } from "../components/ui";
import {
  categoryLabel,
  certificateLabel,
  costLabel,
  DeadlineText,
  DemoBadge,
  DemoNotice,
  DocumentsList,
  EligibilityBadge,
  eligibilityInfo,
  isDemo,
  isStale,
  ReadinessPanel,
  SaveButton,
  StaleBadge,
} from "../components/opportunity";
import { STALE_AFTER_DAYS } from "../config/opportunities.js";
import { PageBody, PageHeader } from "../components/layout/PageHeader.jsx";
import { formatDate, todayIso } from "../lib/dates.js";
import { useOpportunityStore } from "../hooks/useOpportunityStore.js";
import { useRecentViews } from "../hooks/useRecentViews.js";

// Opportunity ids are lowercase slugs.
const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const BackLink = () => (
  <Link to="/opportunities" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium">
    <ArrowLeft aria-hidden="true" className="size-4" />
    All opportunities
  </Link>
);

/**
 * A source address. Verified records link to it (new tab, no referrer). Demonstration
 * addresses are fictional, so they are shown as text and never followed.
 */
function SourceLink({ url, label, demo }) {
  if (demo)
    return (
      <span>
        <span className="font-mono text-sm break-all">{url}</span>
        <span className="text-sm text-ink-muted"> (example address, not a real page)</span>
      </span>
    );
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="break-all">
      {label || url}
      <ExternalLink aria-hidden="true" className="ml-1 inline size-3.5" />
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

function Fact({ label, children }) {
  return (
    <div className="grid gap-1 border-b border-line py-4 last:border-b-0 sm:grid-cols-[12rem_1fr] sm:gap-4">
      <dt className="text-sm font-medium text-ink-muted">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function NotFoundBody({ valid }) {
  return (
    <>
      <PageBody>
        <EmptyState
          icon={FileQuestion}
          title={
            valid ? "We could not find this opportunity" : "This link is not a valid opportunity address"
          }
          action={
            <Link to="/opportunities" className={buttonClasses({ variant: "secondary" })}>
              Back to opportunities
            </Link>
          }
        >
          It may have been removed after a check, or the link may be incomplete.
        </EmptyState>
      </PageBody>
    </>
  );
}

function DetailBody({ record, notice }) {
  const demo = isDemo(record);
  const today = todayIso();
  const grade = record.somaliaEligibility?.grade;
  const applyUrl = !demo && record.applicationUrl;
  return (
    <>
      <PageBody className="grid gap-10 lg:grid-cols-[1fr_22rem] lg:items-start">
        <div className="flex min-w-0 flex-col gap-10">
          <BackLink />
          <DemoNotice notice={demo ? notice : null} />
          <section aria-labelledby="about-title">
            <h2 id="about-title" className="text-2xl">
              About this opportunity
            </h2>
            <p className="mt-3 max-w-prose">{record.description}</p>
          </section>
          <section aria-labelledby="facts-title">
            <h2 id="facts-title" className="text-2xl">
              Key facts
            </h2>
            <dl className="mt-4 rounded-xl border border-line/60 bg-surface px-6 shadow-card">
              <Fact label="Provider">{record.provider}</Fact>
              <Fact label="Level">{record.level?.join(", ") || "Not stated"}</Fact>
              <Fact label="Format">{record.mode || "Not stated"}</Fact>
              {record.duration && <Fact label="Duration">{record.duration}</Fact>}
              <Fact label="Language">{record.language?.join(", ") || "Not stated"}</Fact>
              <Fact label="Cost">
                {costLabel(record.cost)}
                {record.cost?.note && (
                  <span className="block text-sm text-ink-muted">{record.cost.note}</span>
                )}
              </Fact>
              {record.cost?.certificate && record.cost.certificate !== "not_applicable" && (
                <Fact label="Certificate">{certificateLabel(record.cost)}</Fact>
              )}
              <Fact label="Deadline">
                <DeadlineText deadline={record.deadline} today={today} />
                {record.deadline?.note && (
                  <span className="block text-sm text-ink-muted">{record.deadline.note}</span>
                )}
              </Fact>
            </dl>
            {record.notes && (
              <p className="mt-3 max-w-prose text-sm">
                <span className="font-medium">Good to know: </span>
                {record.notes}
              </p>
            )}
          </section>
          <section aria-labelledby="eligibility-title">
            <h2 id="eligibility-title" className="text-2xl">
              Eligibility
            </h2>
            <p className="mt-3 max-w-prose">
              {record.eligibility || "The provider does not publish eligibility details."}
            </p>
            <h3 className="mt-6 text-lg">Country restrictions</h3>
            <div className="mt-2 flex flex-col gap-3">
              <div>
                <EligibilityBadge grade={grade} />
              </div>
              <p className="max-w-prose text-sm">{eligibilityInfo(grade).description}</p>
              {record.somaliaEligibility?.quote && (
                <figure className="rounded-r-lg border-l-4 border-highlight bg-sunken/60 py-3 pr-4 pl-5">
                  <blockquote className="text-sm italic">“{record.somaliaEligibility.quote}”</blockquote>
                  {record.somaliaEligibility.sourceUrl && (
                    <figcaption className="mt-1 text-sm text-ink">
                      Source:{" "}
                      <SourceLink
                        url={record.somaliaEligibility.sourceUrl}
                        label="Provider eligibility page"
                        demo={demo}
                      />
                    </figcaption>
                  )}
                </figure>
              )}
            </div>
          </section>
          <ReadinessPanel record={record} demo={demo} />
          <DocumentsList record={record} demo={demo} />
          <section aria-labelledby="sources-title">
            <h2 id="sources-title" className="text-2xl">
              Sources
            </h2>
            <ul className="mt-3 flex list-disc flex-col gap-2 pl-5">
              {record.sources.map((source) => (
                <li key={source.url}>
                  <SourceLink url={source.url} label={source.label} demo={demo} />
                </li>
              ))}
            </ul>
          </section>
        </div>

        <div className="flex flex-col gap-4 lg:sticky lg:top-24">
          <Card as="section" raised aria-labelledby="status-title" className="relative overflow-hidden pt-8">
            <span aria-hidden="true" className="brand-stripe absolute inset-x-0 top-0" />
            <h2 id="status-title" className="text-lg">
              Verification
            </h2>
            {demo ? (
              <>
                <p className="mt-2">
                  <Badge tone="accent">Not verified: demonstration record</Badge>
                </p>
                <p className="mt-2 text-sm">
                  This record is fictional. It shows the layout a verified record will use.
                </p>
              </>
            ) : (
              <>
                <p className="mt-2 text-sm">
                  Checked against the official source on{" "}
                  <time dateTime={record.verifiedOn} className="font-sans font-medium">
                    {formatDate(record.verifiedOn)}
                  </time>
                  .
                </p>
                {isStale(record, today) && (
                  <p className="mt-2 flex flex-col items-start gap-1.5 text-sm" data-testid="stale-note">
                    <StaleBadge />
                    That check is more than {STALE_AFTER_DAYS} days old. Confirm every detail on the
                    provider's site before you apply.
                  </p>
                )}
              </>
            )}
            <h3 className="mt-5 text-base">Official source</h3>
            <p className="mt-1 text-sm">
              <SourceLink url={record.officialUrl} label="Provider website" demo={demo} />
            </p>
            <h3 className="mt-5 text-base">Apply</h3>
            {applyUrl ? (
              <a
                href={applyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonClasses({ variant: "accent", className: "mt-2 w-full" })}
              >
                Apply on the provider's site
                <ExternalLink aria-hidden="true" className="size-4" />
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            ) : (
              <p className="mt-1 text-sm text-ink-muted">
                An application link is shown only once the record is verified against its official source.
              </p>
            )}
            <div className="mt-5 border-t border-line pt-4">
              <SaveButton id={record.id} title={record.title} size="md" className="w-full" />
            </div>
          </Card>
          <p className="text-sm text-ink-muted">
            Always confirm details on the provider's website before you apply. This site never applies on your
            behalf.
          </p>
        </div>
      </PageBody>
    </>
  );
}

function PendingBody({ status, retry }) {
  return (
    <PageBody className="flex flex-col gap-6">
      <BackLink />
      {status === "error" ? (
        <Alert
          tone="error"
          title="The record did not download"
          action={
            <Button variant="secondary" icon={RotateCcw} onClick={retry}>
              Try again
            </Button>
          }
        >
          Check your internet connection, then try again.
        </Alert>
      ) : (
        <Spinner label="Loading opportunity" />
      )}
    </PageBody>
  );
}

// One PageHeader in every state, so React keeps the same <h1> element and the focus that
// route navigation moved to it survives while the record loads.
export default function OpportunityDetailPage() {
  const { id = "" } = useParams();
  const valid = id.length <= 80 && ID_PATTERN.test(id);
  const { store, snapshot, status, retry } = useOpportunityStore();
  // Read from the current snapshot on every render, so a data update shows at once.
  const result = valid && status === "ready" ? store.getOpportunity(id) : null;
  const record = result?.ok ? result.opportunity : null;
  // Only a record that exists is remembered as recently viewed.
  const { recordView } = useRecentViews();
  const viewedId = record?.id;
  useEffect(() => {
    if (viewedId) recordView(viewedId);
  }, [viewedId, recordView]);

  if (record) {
    return (
      <>
        <PageHeader title={record.title} eyebrow={categoryLabel(record.category)}>
          <p className="mt-4 text-lg text-ink-inverse-muted">{record.provider}</p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {isDemo(record) && <DemoBadge />}
            <EligibilityBadge grade={record.somaliaEligibility?.grade} />
          </div>
        </PageHeader>
        <DetailBody record={record} notice={snapshot.records.notice} />
      </>
    );
  }
  if (!valid || status === "ready") {
    return (
      <>
        <PageHeader title="Opportunity not found" />
        <NotFoundBody valid={valid} />
      </>
    );
  }
  const title = status === "error" ? "This opportunity could not load" : "Loading opportunity";
  return (
    <>
      <PageHeader title={title} />
      <PendingBody status={status} retry={retry} />
    </>
  );
}
