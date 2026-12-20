import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import {
  ArrowUpRight,
  BriefcaseBusiness,
  CircleCheck,
  CircleHelp,
  CircleX,
  CloudCheck,
  GraduationCap,
  Languages,
  LockKeyhole,
  LogIn,
  LogOut,
  MonitorSmartphone,
  RotateCcw,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { Alert, Button, buttonClasses, Card, Modal, SelectField, Spinner, TextField } from "../components/ui";
import { ReadinessSummary } from "../components/opportunity";
import { PageBody, PageHeader } from "../components/layout/PageHeader.jsx";
import { useAccount } from "../hooks/useAccount.js";
import { useOpportunityStore } from "../hooks/useOpportunityStore.js";
import { useProfile } from "../hooks/useProfile.js";
import { formatDate } from "../lib/dates.js";

const FIELDS = ["education", "workYears", "age", "languageTest", "languageScore"];

// Key points under the page title, each said in full further down the page.
const PROFILE_FACTS = [
  { icon: CircleHelp, text: "Every field is optional" },
  { icon: LockKeyhole, text: "Kept in this browser" },
  { icon: ShieldCheck, text: "Only you can change it" },
];
const toForm = (profile) => Object.fromEntries(FIELDS.map((key) => [key, String(profile?.[key] ?? "")]));

// One group of the form: a numbered marker, a title and a short reason, then its fields.
function FormStep({ n, icon: Icon, title, text, children }) {
  return (
    <fieldset className="form-step">
      <legend className="sr-only">{title}</legend>
      <div className="form-step-head" aria-hidden="true">
        <span className="form-step-num">{n}</span>
        <Icon className="size-4.5 text-ink-accent" />
        <span>
          <span className="block font-semibold text-ink-strong">{title}</span>
          <span className="block text-sm text-ink-muted">{text}</span>
        </span>
      </div>
      {children}
    </fieldset>
  );
}

// How many of the five answers the saved profile has (the score counts only with a test).
function answered(profile) {
  if (!profile) return 0;
  return FIELDS.filter((key) => profile[key] !== undefined && profile[key] !== null && profile[key] !== "")
    .length;
}

// Beside the page title: a ring that fills as the saved profile grows, and where it is kept.
// Decorative summary: every fact here is also said in words further down the page.
function ProfileMeter({ profile, shared }) {
  const done = answered(profile);
  const pct = Math.round((done / FIELDS.length) * 100);
  return (
    <div className="profile-meter" aria-hidden="true">
      <div className="flex items-center gap-5">
        <svg viewBox="0 0 120 120" className="meter-ring">
          <circle cx="60" cy="60" r="50" pathLength="100" className="meter-track" />
          {pct > 0 && (
            <circle
              cx="60"
              cy="60"
              r="50"
              pathLength="100"
              className="meter-fill"
              style={{ strokeDasharray: `${pct} 100` }}
            />
          )}
          <text x="60" y="58" textAnchor="middle" className="meter-pct">
            {pct}%
          </text>
          <text x="60" y="78" textAnchor="middle" className="meter-sub">
            complete
          </text>
        </svg>
        <div className="min-w-0">
          <p className="font-serif text-xl text-ink-inverse">
            {done} of {FIELDS.length} answers
          </p>
          <p className="mt-1 text-sm text-ink-inverse-muted">
            {profile
              ? shared
                ? "Saved for this tab only."
                : "Saved in this browser."
              : "Nothing saved yet. Start below."}
          </p>
        </div>
      </div>
      <ul className="meter-list">
        {[
          [GraduationCap, "Education", profile?.education],
          [BriefcaseBusiness, "Work and age", profile?.workYears ?? profile?.age],
          [Languages, "English", profile?.languageTest],
        ].map(([Icon, label, value]) => (
          <li key={label} data-done={value !== undefined && value !== null && value !== "" ? "" : undefined}>
            <Icon className="size-4" />
            <span>{label}</span>
            {value !== undefined && value !== null && value !== "" ? (
              <CircleCheck className="ml-auto size-4" />
            ) : (
              <span className="ml-auto text-xs">Not given</span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function ProfileForm({ api, profile, shared: savedShared, onDelete }) {
  const [values, setValues] = useState(() => toForm(profile));
  const [shared, setShared] = useState(savedShared);
  const [error, setError] = useState(null); // {field, reason}
  const [saved, setSaved] = useState(false);
  const set = (key) => (event) => {
    setSaved(false);
    setValues((v) => ({
      ...v,
      [key]: event.target.value,
      ...(key === "languageTest" && !event.target.value ? { languageScore: "" } : {}),
    }));
  };
  const errorFor = (field) => (error?.field === field ? error.reason : undefined);
  const test = api.LANGUAGE_TESTS[values.languageTest];

  function submit(event) {
    event.preventDefault();
    const result = api.profileStore.save(values, { shared });
    if (!result.ok) {
      setError({ field: result.field, reason: result.reason });
      setSaved(false);
      requestAnimationFrame(() => document.getElementById(`profile-${result.field}`)?.focus());
      return;
    }
    setError(null);
    setSaved(true);
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-6" aria-describedby="profile-help">
      <p id="profile-help" className="max-w-prose text-sm text-ink-muted">
        Every field is optional. Leave out what you do not want to give: those requirements are then shown as
        “Check yourself”.
      </p>
      <FormStep n="01" icon={GraduationCap} title="Education" text="The highest level you have finished.">
        <SelectField
          id="profile-education"
          label="Highest education you have completed"
          options={[
            { value: "", label: "Not given" },
            ...Object.entries(api.EDUCATION_LEVELS).map(([value, label]) => ({ value, label })),
          ]}
          value={values.education}
          onChange={set("education")}
          error={errorFor("education")}
        />
      </FormStep>
      <FormStep
        n="02"
        icon={BriefcaseBusiness}
        title="Experience and age"
        text="Some programmes ask for work years or an age range."
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            id="profile-workYears"
            label="Years of work experience"
            hint="Whole years, 0 to 50."
            type="number"
            inputMode="numeric"
            min="0"
            max="50"
            step="1"
            value={values.workYears}
            onChange={set("workYears")}
            error={errorFor("workYears")}
          />
          <TextField
            id="profile-age"
            label="Age"
            hint="Whole years, 10 to 99."
            type="number"
            inputMode="numeric"
            min="10"
            max="99"
            step="1"
            value={values.age}
            onChange={set("age")}
            error={errorFor("age")}
          />
        </div>
      </FormStep>
      <FormStep n="03" icon={Languages} title="English" text="Your best overall result, if you have one.">
        <div className="grid gap-5 sm:grid-cols-2">
          <SelectField
            id="profile-languageTest"
            label="English test"
            options={[
              { value: "", label: "None or not given" },
              ...Object.entries(api.LANGUAGE_TESTS).map(([value, t]) => ({ value, label: t.label })),
            ]}
            value={values.languageTest}
            onChange={set("languageTest")}
            error={errorFor("languageTest")}
          />
          <TextField
            id="profile-languageScore"
            label="Overall score"
            hint={test ? `${test.min} to ${test.max}, in steps of ${test.step}.` : "Choose a test first."}
            type="number"
            inputMode="decimal"
            min={test?.min}
            max={test?.max}
            step={test?.step}
            disabled={!test}
            value={values.languageScore}
            onChange={set("languageScore")}
            error={errorFor("languageScore")}
          />
        </div>
      </FormStep>
      <label className="device-tile">
        <input
          type="checkbox"
          checked={shared}
          onChange={(e) => {
            setSaved(false);
            setShared(e.target.checked);
          }}
          className="mt-0.5 size-5 shrink-0 accent-action"
        />
        <MonitorSmartphone aria-hidden="true" className="device-icon" />
        <span className="text-sm">
          <span className="block font-medium text-ink-strong">This is a shared or public device.</span>
          <span className="mt-0.5 block text-ink-muted">
            Forget my profile when I close this tab, so the next person does not see it.
          </span>
        </span>
      </label>
      <div aria-live="polite">
        {saved && (
          <Alert tone="success" title="Profile saved in this browser">
            {shared
              ? "It will be forgotten when you close this tab."
              : "Each opportunity's requirements now show whether you meet them."}
          </Alert>
        )}
      </div>
      <div className="form-actions">
        <Button type="submit" icon={Save}>
          Save profile
        </Button>
        {profile && (
          <Button type="button" variant="secondary" icon={Trash2} onClick={onDelete}>
            Delete my profile
          </Button>
        )}
      </div>
    </form>
  );
}

function ReadinessList({ api, profile }) {
  const { store, status, retry } = useOpportunityStore();
  if (status === "loading") return <Spinner label="Loading opportunities" />;
  if (status === "error")
    return (
      <Alert
        tone="error"
        title="Opportunities could not load"
        action={
          <Button variant="secondary" icon={RotateCcw} onClick={retry}>
            Try again
          </Button>
        }
      >
        Check your internet connection, then try again.
      </Alert>
    );
  const rows = store
    .search({})
    .items.map((record) => ({ record, readiness: api.evaluateReadiness(record, profile) }))
    .filter((row) => row.readiness.verdict !== "none_recorded")
    .sort((a, b) => api.compareReadiness(a.readiness, b.readiness));
  const count = (verdict) => rows.filter((row) => row.readiness.verdict === verdict).length;
  const stats = [
    {
      icon: CircleCheck,
      label: "Meet every listed requirement",
      value: count("meets_all_listed"),
      tone: "good",
    },
    { icon: CircleHelp, label: "Some to check yourself", value: count("partly_known"), tone: "check" },
    { icon: CircleX, label: "Miss a listed requirement", value: count("misses_some"), tone: "miss" },
  ];
  return (
    <>
      <dl className="compare-stats">
        {stats.map(({ icon: Icon, label, value, tone }) => (
          <div key={label} className="compare-stat" data-tone={tone}>
            <dt>
              <Icon aria-hidden="true" className="size-4" />
              {label}
            </dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <ul className="mt-5 flex flex-col gap-3" data-testid="readiness-list">
        {rows.map(({ record, readiness }) => (
          <li key={record.id} className="compare-row">
            <div className="min-w-0">
              <Link to={`/opportunities/${record.id}`} className="font-medium">
                {record.title}
              </Link>
              <div className="mt-2">
                <ReadinessSummary readiness={readiness} />
              </div>
            </div>
            <ArrowUpRight aria-hidden="true" className="compare-arrow" />
          </li>
        ))}
      </ul>
    </>
  );
}

const SYNC_TEXT = {
  saving: "Saving to your account…",
  synced: "Saved in your account.",
  failed: "Could not reach your account. Your changes are kept here and sent next time.",
};
const RETURN_TEXT = {
  failed: "Signing in did not work. Please try again.",
  cancelled: "Signing in was cancelled. Nothing changed.",
};

/**
 * Optional account: sign in with Google so the profile, saved list and recently viewed follow
 * the visitor to every device. Hidden when the site has no account server.
 */
function AccountCard() {
  const account = useAccount();
  const [params] = useSearchParams();
  const [confirming, setConfirming] = useState(false);
  const [notice, setNotice] = useState(null);
  const returned = RETURN_TEXT[params.get("account")];
  if (account.status === "unavailable" || account.status === "idle") return null;

  const signOut = async () => {
    const ok = await account.signOut();
    setNotice(
      ok
        ? {
            tone: "success",
            text: "Signed out. Your data was removed from this browser and stays in your account.",
          }
        : { tone: "error", text: "Signing out did not work. Check your connection and try again." },
    );
  };
  const remove = async () => {
    setConfirming(false);
    const ok = await account.deleteAccount();
    setNotice(
      ok
        ? {
            tone: "success",
            text: "Your account and everything in it were deleted. This browser keeps its copy until you delete it.",
          }
        : { tone: "error", text: "The account could not be deleted. Try again." },
    );
  };

  return (
    <Card
      as="section"
      raised
      aria-labelledby="account-title"
      className="flex flex-col gap-3"
      data-testid="account-card"
    >
      <h2 id="account-title" className="flex items-center gap-2 text-lg">
        <CloudCheck aria-hidden="true" className="size-5 text-ink-accent" />
        Use it on every device
      </h2>
      <div aria-live="polite" className="flex flex-col gap-3">
        {returned && (
          <Alert tone="error">
            {returned}
            {/^[a-z_-]{1,60}$/.test(params.get("reason") ?? "") && (
              <span className="mt-1 block text-xs" data-testid="account-reason">
                Code: {params.get("reason")}
              </span>
            )}
          </Alert>
        )}
        {notice && <Alert tone={notice.tone}>{notice.text}</Alert>}
      </div>
      {account.status === "loading" && <Spinner size="sm" label="Checking your account" />}
      {account.status === "signed_out" && (
        <>
          <p className="text-sm">
            Optional. Sign in to keep your profile, saved list and recently viewed in your account and see
            them on any phone or computer.
          </p>
          <a href={account.signInHref("/profile")} className={buttonClasses({ variant: "primary" })}>
            <LogIn aria-hidden="true" className="size-4.5" />
            <span>Sign in with Google</span>
          </a>
          <p className="text-xs">
            We keep only your first name and Google's account number: no email, no password.
          </p>
        </>
      )}
      {account.status === "signed_in" && (
        <>
          <p className="text-sm">
            Signed in as <strong className="text-ink-strong">{account.user?.name || "you"}</strong>.
          </p>
          <p className="text-sm" data-testid="sync-status">
            {SYNC_TEXT[account.sync] ?? "Connecting to your account…"}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" icon={LogOut} loading={account.busy} onClick={signOut}>
              Sign out
            </Button>
            <Button
              variant="secondary"
              icon={Trash2}
              disabled={account.busy}
              onClick={() => setConfirming(true)}
            >
              Delete account
            </Button>
          </div>
          <p className="text-xs">On a shared device, always sign out when you finish.</p>
        </>
      )}
      <Modal
        open={confirming}
        onClose={() => setConfirming(false)}
        title="Delete your account?"
        description="This deletes your account and the profile, saved list and recently viewed kept in it, on every device. It cannot be undone."
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirming(false)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={remove}>
              Delete account
            </Button>
          </>
        }
      />
    </Card>
  );
}

export default function ProfilePage() {
  const { status, profile, shared, api, retry } = useProfile();
  const [confirming, setConfirming] = useState(false);
  // A new form (empty fields) only after the profile is deleted; saving keeps the same form,
  // so its "saved" message stays.
  const [formKey, setFormKey] = useState(0);
  return (
    <>
      <PageHeader
        eyebrow="Ma u qalantaa?"
        title="Your profile"
        lead="Tell us a little about your studies, work and English. Each opportunity's published requirements then show which ones you meet."
        facts={PROFILE_FACTS}
        art={<ProfileMeter profile={profile} shared={shared} />}
      />
      <PageBody className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <div className="flex min-w-0 flex-col gap-12">
          {status === "loading" && <Spinner label="Loading your profile" />}
          {status === "error" && (
            <Alert
              tone="error"
              title="The profile page could not load"
              action={
                <Button variant="secondary" icon={RotateCcw} onClick={retry}>
                  Try again
                </Button>
              }
            >
              Check your internet connection, then try again.
            </Alert>
          )}
          {api && (
            <section aria-labelledby="form-title" className="form-panel">
              <div className="form-panel-head">
                <span aria-hidden="true" className="tile-3d size-11">
                  <SlidersHorizontal className="size-5" />
                </span>
                <div>
                  <h2 id="form-title" className="text-2xl">
                    About you
                  </h2>
                  <p className="text-sm text-ink-muted">Three short groups. About a minute.</p>
                </div>
              </div>
              <div className="form-panel-body">
                <ProfileForm
                  key={formKey}
                  api={api}
                  profile={profile}
                  shared={shared}
                  onDelete={() => setConfirming(true)}
                />
              </div>
            </section>
          )}
          {api && profile && (
            <section aria-labelledby="fit-title">
              <p className="eyebrow glass text-ink-accent">Your matches</p>
              <h2 id="fit-title" className="mt-3 text-3xl">
                How you compare
              </h2>
              <p className="mt-2 mb-6 max-w-prose text-sm text-ink-muted">
                Opportunities with published requirements, best fit first. This is not a decision: only the
                provider decides who is accepted.
              </p>
              <ReadinessList api={api} profile={profile} />
            </section>
          )}
        </div>
        <div className="flex flex-col gap-6 lg:sticky lg:top-24">
          <AccountCard />
          <Card as="aside" raised aria-labelledby="privacy-title" className="flex flex-col gap-4">
            <h2 id="privacy-title" className="flex items-center gap-2 text-lg">
              <ShieldCheck aria-hidden="true" className="size-5 text-ink-accent" />
              Your answers stay here
            </h2>
            {profile && (
              <p className="stored-note" data-testid="profile-stored">
                Saved on{" "}
                <time dateTime={profile.updatedOn} className="font-medium">
                  {profile.updatedOn ? formatDate(profile.updatedOn) : "an earlier visit"}
                </time>
                . {shared ? "Forgotten when this tab closes." : "Kept until you delete it."}
              </p>
            )}
            <ul className="privacy-list">
              <li>Kept in this browser. Without signing in there is no server copy.</li>
              <li>
                Without signing in, another phone or computer starts with an empty profile. On a shared
                device, tick “shared or public device” or delete your profile when you finish.
              </li>
              <li>
                The assistant can read how you compare (met, not met, check yourself), never your answers.
              </li>
              <li>Only you can change or delete your profile.</li>
            </ul>
          </Card>
        </div>
        <Modal
          open={confirming}
          onClose={() => setConfirming(false)}
          title="Delete your profile?"
          description="This removes your answers from this browser. It cannot be undone."
          footer={
            <>
              <Button variant="secondary" onClick={() => setConfirming(false)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  setConfirming(false);
                  api.profileStore.clear();
                  setFormKey((n) => n + 1);
                  requestAnimationFrame(() => document.getElementById("profile-education")?.focus());
                }}
              >
                Delete my profile
              </Button>
            </>
          }
        />
      </PageBody>
    </>
  );
}
