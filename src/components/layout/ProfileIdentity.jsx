import { useState } from "react";
import { Camera, CircleCheck, ImagePlus, UserRound, X } from "lucide-react";
import { useAccount } from "../../hooks/useAccount.js";
import { prepareProfilePhoto } from "../../hooks/useProfilePhoto.js";

// Google's "G", in Google's own colours. It lives in public/brand/ as an image file, because
// brand colours that are not ours are not design tokens (npm run check:tokens).
export function GoogleMark() {
  return (
    <span className="google-mark" aria-hidden="true">
      <img src="/brand/google-g.svg" alt="" width="21" height="21" />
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
