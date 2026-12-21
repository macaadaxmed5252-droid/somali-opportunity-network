import { useState } from "react";
import { Camera, CircleCheck, ImagePlus, UserRound, X } from "lucide-react";
import { useAccount } from "../../hooks/useAccount.js";
import { prepareProfilePhoto } from "../../services/profilePhoto.js";

export function GoogleMark() {
  return (
    <span className="google-mark" aria-hidden="true">
      <svg viewBox="0 0 48 48" width="21" height="21">
        <path fill="#4285F4" d="M43.61 24.46c0-1.36-.12-2.65-.35-3.91H24v7.4h11.03c-.48 2.58-1.94 4.77-4.12 6.24v5.18h6.66c3.89-3.58 6.13-8.86 6.13-14.91z" />
        <path fill="#34A853" d="M24 44c5.51 0 10.13-1.83 13.51-4.96l-6.66-5.18c-1.84 1.23-4.19 1.96-6.85 1.96-5.32 0-9.83-3.59-11.44-8.41H5.69v5.34C9.05 39.34 15.98 44 24 44z" />
        <path fill="#FBBC05" d="M12.56 27.41a12 12 0 0 1 0-7.82v-5.34H5.69a20 20 0 0 0 0 18.5z" />
        <path fill="#EA4335" d="M24 11.18c3 0 5.68 1.03 7.81 3.06l5.85-5.85C34.12 5.09 29.51 4 24 4 15.98 4 9.05 8.66 5.69 15.25l6.87 5.34C14.17 14.77 18.68 11.18 24 11.18z" />
      </svg>
    </span>
  );
}

export function ProfileIdentity({ profile, api, shared, done, total }) {
  const account = useAccount();
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const signedIn = account.status === "signed_in";
  const percent = Math.round((done / total) * 100);
  async function choose(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !api) return;
    setBusy(true);
    setNotice("");
    try {
      const avatar = await prepareProfilePhoto(file);
      const result = api.profileStore.save({ ...(profile ?? {}), avatar }, { shared });
      if (!result.ok) throw new Error(result.reason);
      setNotice(
        result.persisted === false
          ? "Photo updated for this visit. Browser storage is unavailable."
          : "Profile photo updated.",
      );
    } catch (error) {
      setNotice(error.message || "The photo could not be saved.");
    } finally {
      setBusy(false);
    }
  }
  function remove() {
    const result = api.profileStore.save({ ...(profile ?? {}), avatar: null }, { shared });
    setNotice(result.ok ? "Profile photo removed." : result.reason);
  }
  return (
    <header className="on-inverse surface-hero profile-hero">
      <div className="mx-auto max-w-content px-4 py-10 md:px-6 md:py-14">
        <div className="profile-hero-inner">
          <div className="profile-avatar-wrap">
            <div className="profile-avatar">
              {profile?.avatar ? (
                <img src={profile.avatar} alt="Your profile" />
              ) : (
                <UserRound aria-hidden="true" />
              )}
            </div>
            <span className="profile-camera" aria-hidden="true">
              <Camera className="size-4" />
            </span>
          </div>
          <div className="min-w-0">
            <p className="profile-hero-kicker">Member workspace</p>
            <h1 className="mt-2 text-4xl md:text-5xl">Your profile</h1>
            <p className="mt-2 max-w-prose text-ink-inverse-muted">
              Manage your details, account and opportunity comparisons in one place.
            </p>
            <div className="profile-hero-actions">
              <label className={`profile-photo-button ${!api || busy ? "is-disabled" : ""}`}>
                <ImagePlus aria-hidden="true" className="size-4" />
                {busy ? "Preparing photo…" : profile?.avatar ? "Change photo" : "Add photo"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={!api || busy}
                  onChange={choose}
                  className="sr-only"
                />
              </label>
              {profile?.avatar && (
                <button type="button" className="profile-photo-remove" onClick={remove}>
                  <X aria-hidden="true" className="size-4" /> Remove
                </button>
              )}
              <span className="profile-status">
                {signedIn ? <CircleCheck aria-hidden="true" className="size-4" /> : null}
                {signedIn
                  ? `Google connected${account.user?.name ? ` · ${account.user.name}` : ""}`
                  : "Local profile"}
              </span>
            </div>
            {notice && (
              <p role="status" className="mt-2 text-sm text-ink-inverse-muted">
                {notice}
              </p>
            )}
          </div>
          <div className="profile-completion">
            <div className="flex items-center justify-between gap-3">
              <span>Profile completion</span>
              <strong>{percent}%</strong>
            </div>
            <div
              className="profile-progress"
              role="progressbar"
              aria-label="Profile completion"
              aria-valuenow={percent}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <span style={{ width: `${percent}%` }} />
            </div>
            <p>
              {done} of {total} details provided
            </p>
          </div>
        </div>
      </div>
    </header>
  );
}
