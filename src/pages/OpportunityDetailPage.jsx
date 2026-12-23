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
import { todayIso } from "../lib/dates.js";
import { useOpportunityStore } from "../hooks/useOpportunityStore.js";
import { useRecentViews } from "../hooks/useRecentViews.js";
import { useT } from "../lib/i18n.js";

// Opportunity ids are lowercase slugs.
const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function BackLink() {
  const { t } = useT();
  return (
    <Link to="/opportunities" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium">
      <ArrowLeft aria-hidden="true" className="size-4" />
      {t("All opportunities")}
    </Link>
  );
}

/**
 * A source address. Verified records link to it (new tab, no referrer). Demonstration
 * addresses are fictional, so they are shown as text and never followed.
 */
function SourceLink({ url, label, demo }) {
  const { t } = useT();
  if (demo)
    return (
      <span>
        <span className="font-mono text-sm break-all">{url}</span>
        <span className="text-sm text-ink-muted"> {t("(example address, not a real page)")}</span>
      </span>
    );
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="break-all">
      {label || url}
      <ExternalLink aria-hidden="true" className="ml-1 inline size-3.5" />
      <span className="sr-only"> {t("(opens in a new tab)")}</span>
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
  const { t } = useT();
  return (
    <>
      <PageBody>
        <EmptyState
          icon={FileQuestion}
          title={
            valid
              ? t("We could not find this opportunity")
              : t("This link is not a valid opportunity address")
          }
          action={
            <Link to="/opportunities" className={buttonClasses({ variant: "secondary" })}>
              {t("Back to opportunities")}
            </Link>
          }
        >
          {t("It may have been removed after a check, or the link may be incomplete.")}
        </EmptyState>
      </PageBody>
    </>
  );
}

function DetailBody({ record, notice }) {
  const { t, formatDate } = useT();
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
              {t("About this opportunity")}
            </h2>
            <p className="mt-3 max-w-prose">{record.description}</p>
          </section>
          <section aria-labelledby="facts-title">
            <h2 id="facts-title" className="text-2xl">
              {t("Key facts")}
            </h2>
            <dl className="mt-4 rounded-xl border border-line/60 bg-surface px-6 shadow-card">
              <Fact label={t("Provider")}>{record.provider}</Fact>
              <Fact label={t("Level")}>{record.level?.join(", ") || t("Not stated")}</Fact>
              <Fact label={t("Format")}>{record.mode || t("Not stated")}</Fact>
              {record.duration && <Fact label={t("Duration")}>{record.duration}</Fact>}
              <Fact label={t("Language")}>{record.language?.join(", ") || t("Not stated")}</Fact>
              <Fact label={t("Cost")}>
                {costLabel(record.cost)}
                {record.cost?.note && (
                  <span className="block text-sm text-ink-muted">{record.cost.note}</span>
                )}
              </Fact>
              {record.cost?.certificate && record.cost.certificate !== "not_applicable" && (
                <Fact label={t("Certificate")}>{certificateLabel(record.cost)}</Fact>
              )}
              <Fact label={t("Deadline")}>
                <DeadlineText deadline={record.deadline} today={today} />
                {record.deadline?.note && (
                  <span className="block text-sm text-ink-muted">{record.deadline.note}</span>
                )}
              </Fact>
            </dl>
            {record.notes && (
              <p className="mt-3 max-w-prose text-sm">
                <span className="font-medium">{t("Good to know:")} </span>
                {record.notes}
              </p>
            )}
          </section>
          <section aria-labelledby="eligibility-title">
            <h2 id="eligibility-title" className="text-2xl">
              {t("Eligibility")}
            </h2>
            <p className="mt-3 max-w-prose">
              {record.eligibility || t("The provider does not publish eligibility details.")}
            </p>
            <h3 className="mt-6 text-lg">{t("Country restrictions")}</h3>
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
                      {t("Source:")}{" "}
                      <SourceLink
                        url={record.somaliaEligibility.sourceUrl}
                        label={t("Provider eligibility page")}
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
              {t("Sources")}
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
              {t("Verification")}
            </h2>
            {demo ? (
              <>
                <p className="mt-2">
                  <Badge tone="accent">{t("Not verified: demonstration record")}</Badge>
                </p>
                <p className="mt-2 text-sm">
                  {t("This record is fictional. It shows the layout a verified record will use.")}
                </p>
              </>
            ) : (
              <>
                <p className="mt-2 text-sm">
                  {t("Checked against the official source on")}{" "}
                  <time dateTime={record.verifiedOn} className="font-sans font-medium">
                    {formatDate(record.verifiedOn)}
                  </time>
                  .
                </p>
                {isStale(record, today) && (
                  <p className="mt-2 flex flex-col items-start gap-1.5 text-sm" data-testid="stale-note">
                    <StaleBadge />
                    {t(
                      "That check is more than {n} days old. Confirm every detail on the provider's site before you apply.",
                      { n: STALE_AFTER_DAYS },
                    )}
                  </p>
                )}
              </>
            )}
            <h3 className="mt-5 text-base">{t("Official source")}</h3>
            <p className="mt-1 text-sm">
              <SourceLink url={record.officialUrl} label={t("Provider website")} demo={demo} />
            </p>
            <h3 className="mt-5 text-base">{t("Apply")}</h3>
            {applyUrl ? (
              <a
                href={applyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonClasses({ variant: "accent", className: "mt-2 w-full" })}
              >
                {t("Apply on the provider's site")}
                <ExternalLink aria-hidden="true" className="size-4" />
                <span className="sr-only"> {t("(opens in a new tab)")}</span>
              </a>
            ) : (
              <p className="mt-1 text-sm text-ink-muted">
                {t(
                  "An application link is shown only once the record is verified against its official source.",
                )}
              </p>
            )}
            <div className="mt-5 border-t border-line pt-4">
              <SaveButton id={record.id} title={record.title} size="md" className="w-full" />
            </div>
          </Card>
          <p className="text-sm text-ink-muted">
            {t(
              "Always confirm details on the provider's website before you apply. This site never applies on your behalf.",
            )}
          </p>
        </div>
      </PageBody>
    </>
  );
}

function PendingBody({ status, retry }) {
  const { t } = useT();
  return (
    <PageBody className="flex flex-col gap-6">
      <BackLink />
      {status === "error" ? (
        <Alert
          tone="error"
          title={t("The record did not download")}
          action={
            <Button variant="secondary" icon={RotateCcw} onClick={retry}>
              {t("Try again")}
            </Button>
          }
        >
          {t("Check your internet connection, then try again.")}
        </Alert>
      ) : (
        <Spinner label={t("Loading opportunity")} />
      )}
    </PageBody>
  );
}

// One PageHeader in every state, so React keeps the same <h1> element and the focus that
// route navigation moved to it survives while the record loads.
export default function OpportunityDetailPage() {
  const { t } = useT();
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
        <PageHeader title={t("Opportunity not found")} />
        <NotFoundBody valid={valid} />
      </>
    );
  }
  const title = status === "error" ? t("This opportunity could not load") : t("Loading opportunity");
  return (
    <>
      <PageHeader title={title} />
      <PendingBody status={status} retry={retry} />
    </>
  );
}
