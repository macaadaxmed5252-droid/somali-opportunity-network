import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import {
  ArrowUpRight,
  Bookmark,
  BriefcaseBusiness,
  CircleCheck,
  GraduationCap,
  Languages,
  LockKeyhole,
  LogIn,
  LogOut,
  MonitorSmartphone,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { Alert, Button, buttonClasses, Card, Modal, SelectField, Spinner, TextField } from "../components/ui";
import { PageBody } from "../components/layout/PageHeader.jsx";
import { GoogleMark, ProfileIdentity } from "../components/layout/ProfileIdentity.jsx";
import { ProfileComparison } from "../components/opportunity/ProfileComparison.jsx";
import { useAccount } from "../hooks/useAccount.js";
import { useDocumentTitle } from "../hooks/useDocumentTitle.js";
import { useProfile } from "../hooks/useProfile.js";
import { useT } from "../lib/i18n.js";

const FIELDS = ["education", "workYears", "age", "languageTest", "languageScore"];
const toForm = (profile) => Object.fromEntries(FIELDS.map((key) => [key, String(profile?.[key] ?? "")]));

// One group of the form: a numbered marker, a title and a short reason, then its fields.
function FormStep({ n, icon: Icon, title, text, children }) {
  const { t } = useT();
  return (
    <fieldset className="form-step">
      <legend className="sr-only">{t(title)}</legend>
      <div className="form-step-head" aria-hidden="true">
        <span className="form-step-num">{n}</span>
        <Icon className="size-4.5 text-ink-accent" />
        <span>
          <span className="block font-semibold text-ink-strong">{t(title)}</span>
          <span className="block text-sm text-ink-muted">{t(text)}</span>
        </span>
      </div>
      {children}
    </fieldset>
  );
}

function ProfileForm({ api, profile, shared: savedShared, onDelete }) {
  const { t } = useT();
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
  const errorFor = (field) => (error?.field === field ? t(error.reason) : undefined);
  const test = api.LANGUAGE_TESTS[values.languageTest];

  function submit(event) {
    event.preventDefault();
    const result = api.profileStore.save(
      { ...values, ...(profile?.avatar ? { avatar: profile.avatar } : {}) },
      { shared },
    );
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
        {t(
          "Every field is optional. Leave out what you do not want to give: those requirements are then shown as “Check yourself”.",
        )}
      </p>
      <FormStep n="01" icon={GraduationCap} title="Education" text="The highest level you have finished.">
        <SelectField
          id="profile-education"
          label={t("Highest education you have completed")}
          options={[
            { value: "", label: t("Not given") },
            ...Object.entries(api.EDUCATION_LEVELS).map(([value, label]) => ({ value, label: t(label) })),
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
            label={t("Years of work experience")}
            hint={t("Whole years, 0 to 50.")}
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
            label={t("Age")}
            hint={t("Whole years, 10 to 99.")}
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
            label={t("English test")}
            options={[
              { value: "", label: t("None or not given") },
              ...Object.entries(api.LANGUAGE_TESTS).map(([value, item]) => ({ value, label: item.label })),
            ]}
            value={values.languageTest}
            onChange={set("languageTest")}
            error={errorFor("languageTest")}
          />
          <TextField
            id="profile-languageScore"
            label={t("Overall score")}
            hint={
              test
                ? t("{min} to {max}, in steps of {step}.", { min: test.min, max: test.max, step: test.step })
                : t("Choose a test first.")
            }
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
          <span className="block font-medium text-ink-strong">{t("This is a shared or public device.")}</span>
          <span className="mt-0.5 block text-ink-muted">
            {t("Forget my profile when I close this tab, so the next person does not see it.")}
          </span>
        </span>
      </label>
      <div aria-live="polite">
        {saved && (
          <Alert tone="success" title={t("Profile saved in this browser")}>
            {shared
              ? t("It will be forgotten when you close this tab.")
              : t("Each opportunity's requirements now show whether you meet them.")}
          </Alert>
        )}
      </div>
      <div className="form-actions">
        <Button type="submit" icon={Save}>
          {t("Save profile")}
        </Button>
        {profile && (
          <Button type="button" variant="secondary" icon={Trash2} onClick={onDelete}>
            {t("Delete my profile")}
          </Button>
        )}
      </div>
    </form>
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
  const { t } = useT();
  const account = useAccount();
  const [params] = useSearchParams();
  const [confirming, setConfirming] = useState(false);
  const [notice, setNotice] = useState(null);
  const returned = RETURN_TEXT[params.get("account")] ? t(RETURN_TEXT[params.get("account")]) : null;

  const signOut = async () => {
    const ok = await account.signOut();
    setNotice(
      ok
        ? {
            tone: "success",
            text: t("Signed out. Your data was removed from this browser and stays in your account."),
          }
        : { tone: "error", text: t("Signing out did not work. Check your connection and try again.") },
    );
  };
  const remove = async () => {
    setConfirming(false);
    const ok = await account.deleteAccount();
    setNotice(
      ok
        ? {
            tone: "success",
            text: t(
              "Your account and everything in it were deleted. This browser keeps its copy until you delete it.",
            ),
          }
        : { tone: "error", text: t("The account could not be deleted. Try again.") },
    );
  };

  return (
    <Card
      as="section"
      raised
      aria-labelledby="account-title"
      className="profile-account-card flex flex-col gap-4"
      data-testid="account-card"
    >
      <h2 id="account-title" className="flex items-center gap-2 text-lg">
        <GoogleMark />
        {t("Google account")}
      </h2>
      <div aria-live="polite" className="flex flex-col gap-3">
        {returned && (
          <Alert tone="error">
            {returned}
            {/^[a-z_-]{1,60}$/.test(params.get("reason") ?? "") && (
              <span className="mt-1 block text-xs" data-testid="account-reason">
                {t("Code:")} {params.get("reason")}
              </span>
            )}
          </Alert>
        )}
        {notice && <Alert tone={notice.tone}>{notice.text}</Alert>}
      </div>
      {(account.status === "loading" || account.status === "idle") && (
        <Spinner size="sm" label={t("Checking your account")} />
      )}
      {account.status === "unavailable" && (
        <p className="text-sm text-ink-muted">
          {t("Google sign-in is currently unavailable. Your profile is still available in this browser.")}
        </p>
      )}
      {account.status === "signed_out" && (
        <>
          <p className="text-sm">
            {t(
              "Connect Google to keep your profile, saved opportunities and recently viewed in sync across devices.",
            )}
          </p>
          <a href={account.signInHref("/profile")} className={buttonClasses({ variant: "primary" })}>
            <LogIn aria-hidden="true" className="size-4.5" />
            <span>{t("Sign in with Google")}</span>
          </a>
          <p className="text-xs">
            {t("We keep only your first name and Google's account number: no email, no password.")}
          </p>
        </>
      )}
      {account.status === "signed_in" && (
        <>
          <p className="text-sm">
            <span className="profile-connected">
              <CircleCheck aria-hidden="true" className="size-4" /> {t("Connected")}
            </span>
          </p>
          <p className="text-sm">
            {t("Account name")} <strong className="text-ink-strong">{account.user?.name || t("you")}</strong>.
          </p>
          <p className="text-sm" data-testid="sync-status">
            {t(SYNC_TEXT[account.sync] ?? "Connecting to your account…")}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" icon={LogOut} loading={account.busy} onClick={signOut}>
              {t("Sign out")}
            </Button>
            <Button
              variant="secondary"
              icon={Trash2}
              disabled={account.busy}
              onClick={() => setConfirming(true)}
            >
              {t("Delete account")}
            </Button>
          </div>
          <p className="text-xs">{t("On a shared device, always sign out when you finish.")}</p>
        </>
      )}
      <Modal
        open={confirming}
        onClose={() => setConfirming(false)}
        title={t("Delete your account?")}
        description={t(
          "This deletes your account and the profile, saved list and recently viewed kept in it, on every device. It cannot be undone.",
        )}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirming(false)}>
              {t("Cancel")}
            </Button>
            <Button variant="danger" onClick={remove}>
              {t("Delete account")}
            </Button>
          </>
        }
      />
    </Card>
  );
}

export default function ProfilePage() {
  const { t, formatDate } = useT();
  useDocumentTitle(t("Your profile"));
  const { status, profile, shared, api, retry } = useProfile();
  const [confirming, setConfirming] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const done = profile
    ? FIELDS.filter((key) => profile[key] !== null && profile[key] !== undefined && profile[key] !== "")
        .length
    : 0;
  return (
    <>
      <ProfileIdentity profile={profile} api={api} shared={shared} done={done} total={FIELDS.length} />
      <PageBody>
        <div className="profile-workspace">
          <div className="min-w-0">
            {status === "loading" && <Spinner label={t("Loading your profile")} />}
            {status === "error" && (
              <Alert
                tone="error"
                title={t("The profile page could not load")}
                action={
                  <Button variant="secondary" icon={RotateCcw} onClick={retry}>
                    {t("Try again")}
                  </Button>
                }
              >
                {t("Check your internet connection, then try again.")}
              </Alert>
            )}
            {api && (
              <section
                aria-labelledby="form-title"
                className="form-panel profile-form-panel"
                id="profile-details"
              >
                <div className="form-panel-head">
                  <span aria-hidden="true" className="tile-3d size-11">
                    <SlidersHorizontal className="size-5" />
                  </span>
                  <div>
                    <p className="profile-kicker">{t("Profile details")}</p>
                    <h2 id="form-title" className="text-2xl">
                      {t("About you")}
                    </h2>
                    <p className="text-sm text-ink-muted">
                      {t("Update the details used to compare opportunities.")}
                    </p>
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
          </div>
          <aside className="profile-sidebar" aria-label={t("Account and privacy")}>
            <AccountCard />
            <Card
              as="section"
              className="profile-side-card flex flex-col gap-3"
              aria-labelledby="saved-title"
            >
              <h2 id="saved-title" className="flex items-center gap-2 text-lg">
                <Bookmark aria-hidden="true" className="size-5 text-ink-accent" /> {t("Saved opportunities")}
              </h2>
              <p className="text-sm text-ink-muted">
                {t("Return to the opportunities you have bookmarked.")}
              </p>
              <Link to="/saved" className="profile-side-link">
                {t("View saved list")} <ArrowUpRight aria-hidden="true" className="size-4" />
              </Link>
            </Card>
            <Card
              as="section"
              className="profile-side-card flex flex-col gap-3"
              aria-labelledby="privacy-title"
            >
              <h2 id="privacy-title" className="flex items-center gap-2 text-lg">
                <LockKeyhole aria-hidden="true" className="size-5 text-ink-accent" /> {t("Privacy")}
              </h2>
              {profile && (
                <p className="stored-note" data-testid="profile-stored">
                  {t("Saved on")}{" "}
                  <time dateTime={profile.updatedOn}>
                    {profile.updatedOn ? formatDate(profile.updatedOn) : t("an earlier visit")}
                  </time>
                  . {shared ? t("Forgotten when this tab closes.") : t("Kept until you delete it.")}
                </p>
              )}
              <p className="text-sm text-ink-muted">
                {t(
                  "Kept in this browser. Without signing in there is no server copy. When Google is connected, it also syncs to your account. The assistant can read comparison results, never your answers.",
                )}
              </p>
            </Card>
          </aside>
        </div>
        {api && <ProfileComparison api={api} profile={profile} hasAnswers={done > 0} />}
        <Modal
          open={confirming}
          onClose={() => setConfirming(false)}
          title={t("Delete your profile?")}
          description={t("This removes your profile details and photo. It cannot be undone.")}
          footer={
            <>
              <Button variant="secondary" onClick={() => setConfirming(false)}>
                {t("Cancel")}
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
                {t("Delete my profile")}
              </Button>
            </>
          }
        />
      </PageBody>
    </>
  );
}
