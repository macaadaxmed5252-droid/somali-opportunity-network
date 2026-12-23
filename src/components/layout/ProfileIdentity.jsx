import { useState } from "react";
import { Camera, CircleCheck, ImagePlus, Move, UserRound, X } from "lucide-react";
import { useAccount } from "../../hooks/useAccount.js";
import { openPhoto, openStoredPhoto } from "../../hooks/useProfilePhoto.js";
import { PhotoEditor } from "./PhotoEditor.jsx";

// Google's "G", in Google's own colours. It lives in public/brand/ as an image file, because
// brand colours that are not ours are not design tokens (npm run check:tokens).
export function GoogleMark({ small = false }) {
  const size = small ? 14 : 21;
  return (
    <span className={small ? "google-mark is-small" : "google-mark"} aria-hidden="true">
      <img src="/brand/google-g.svg" alt="" width={size} height={size} />
    </span>
  );
}

export function ProfileIdentity({ profile, api, shared, done, total }) {
  const account = useAccount();
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const signedIn = account.status === "signed_in";
  const percent = Math.round((done / total) * 100);
  const [editing, setEditing] = useState({ key: 0, photo: null });
  const googlePhoto = signedIn ? (account.user?.picture ?? null) : null;

  function keep(avatar, message) {
    const result = api.profileStore.save({ ...(profile ?? {}), avatar }, { shared });
    if (!result.ok) return setNotice(result.reason);
    setNotice(
      result.persisted === false
        ? `${message} Browser storage is unavailable, so only for this visit.`
        : message,
    );
  }
  async function edit(open) {
    setBusy(true);
    setNotice("");
    try {
      const photo = await open();
      setEditing((current) => ({ key: current.key + 1, photo }));
    } catch (error) {
      setNotice(error.message || "This photo could not be opened.");
    } finally {
      setBusy(false);
    }
  }
  function choose(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file && api) edit(() => openPhoto(file));
  }
  const close = () => setEditing((current) => ({ ...current, photo: null }));
  function saveEdited(avatar) {
    close();
    keep(avatar, "Profile photo updated.");
  }

  return (
    <>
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
                  {busy ? "Opening photo…" : profile?.avatar ? "Change photo" : "Add photo"}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={!api || busy}
                    onChange={choose}
                    className="sr-only"
                  />
                </label>
                {profile?.avatar && (
                  <button
                    type="button"
                    className="profile-photo-remove"
                    disabled={!api || busy}
                    onClick={() => edit(() => openStoredPhoto(profile.avatar))}
                  >
                    <Move aria-hidden="true" className="size-4" /> Adjust
                  </button>
                )}
                {googlePhoto && api && profile?.avatar !== googlePhoto && (
                  <button
                    type="button"
                    className="profile-photo-remove"
                    onClick={() => keep(googlePhoto, "Your Google photo is now your profile photo.")}
                  >
                    <GoogleMark small /> Use Google photo
                  </button>
                )}
                {profile?.avatar && (
                  <button
                    type="button"
                    className="profile-photo-remove"
                    onClick={() => keep(null, "Profile photo removed.")}
                  >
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
      {/* Outside the dark header, so the dialog keeps the page's own colours. */}
      <PhotoEditor key={editing.key} photo={editing.photo} onCancel={close} onSave={saveEdited} />
    </>
  );
}
