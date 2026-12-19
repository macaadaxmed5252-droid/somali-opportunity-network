import { useState } from "react";
import { Link } from "react-router";
import { RotateCcw, Save, ShieldCheck, Trash2 } from "lucide-react";
import { Alert, Button, Card, Modal, SelectField, Spinner, TextField } from "../components/ui";
import { ReadinessSummary } from "../components/opportunity";
import { PageBody, PageHeader } from "../components/layout/PageHeader.jsx";
import { useOpportunityStore } from "../hooks/useOpportunityStore.js";
import { useProfile } from "../hooks/useProfile.js";
import { formatDate } from "../lib/dates.js";

const FIELDS = ["education", "workYears", "age", "languageTest", "languageScore"];
const toForm = (profile) => Object.fromEntries(FIELDS.map((key) => [key, String(profile?.[key] ?? "")]));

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
    <form noValidate onSubmit={submit} className="flex flex-col gap-5" aria-describedby="profile-help">
      <p id="profile-help" className="max-w-prose text-sm">
        Every field is optional. Leave out what you do not want to give: those requirements are then shown as
        “Check yourself”.
      </p>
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
      <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm">
        <input
          type="checkbox"
          checked={shared}
          onChange={(e) => {
            setSaved(false);
            setShared(e.target.checked);
          }}
          className="mt-0.5 size-5 shrink-0 accent-action"
        />
        <span>
          <span className="font-medium text-ink-strong">This is a shared or public device.</span> Forget my
          profile when I close this tab, so the next person does not see it.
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
      <div className="flex flex-wrap gap-3">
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
  return (
    <ul className="flex flex-col gap-3" data-testid="readiness-list">
      {rows.map(({ record, readiness }) => (
        <li key={record.id} className="rounded-xl border border-line/60 bg-surface p-4 shadow-card">
          <Link to={`/opportunities/${record.id}`} className="font-medium">
            {record.title}
          </Link>
          <div className="mt-2">
            <ReadinessSummary readiness={readiness} />
          </div>
        </li>
      ))}
    </ul>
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
      />
      <PageBody className="grid gap-10 lg:grid-cols-[1fr_22rem] lg:items-start">
        <div className="flex min-w-0 flex-col gap-10">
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
            <section aria-labelledby="form-title">
              <h2 id="form-title" className="text-2xl">
                About you
              </h2>
              <div className="mt-4">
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
              <h2 id="fit-title" className="text-2xl">
                How you compare
              </h2>
              <p className="mt-3 mb-4 max-w-prose text-sm">
                Opportunities with published requirements, best fit first. This is not a decision: only the
                provider decides who is accepted.
              </p>
              <ReadinessList api={api} profile={profile} />
            </section>
          )}
        </div>
        <Card as="aside" raised aria-labelledby="privacy-title" className="flex flex-col gap-3">
          <h2 id="privacy-title" className="flex items-center gap-2 text-lg">
            <ShieldCheck aria-hidden="true" className="size-5 text-ink-accent" />
            Your answers stay here
          </h2>
          {profile && (
            <p className="text-sm" data-testid="profile-stored">
              Saved on{" "}
              <time dateTime={profile.updatedOn} className="font-medium">
                {profile.updatedOn ? formatDate(profile.updatedOn) : "an earlier visit"}
              </time>
              . {shared ? "Forgotten when this tab closes." : "Kept until you delete it."}
            </p>
          )}
          <ul className="flex list-disc flex-col gap-2 pl-5 text-sm">
            <li>Kept in this browser only. There is no account and no server copy.</li>
            <li>
              On another phone or computer you start with an empty profile. On a shared device, tick “shared
              or public device” or delete your profile when you finish.
            </li>
            <li>
              The assistant can read how you compare (met, not met, check yourself), never your answers.
            </li>
            <li>Only you can change or delete your profile.</li>
          </ul>
        </Card>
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
