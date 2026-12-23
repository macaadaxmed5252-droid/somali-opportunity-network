// Keeps this browser's profile, saved list and recently viewed in step with the visitor's
// account while they are signed in.
//
//   - The first time an account is used in this browser, both sides are merged: nothing
//     either side had is lost. After that the account is the source: every change made here
//     is sent to it, so the next visit (on any device) starts from the account's copy.
//   - If a change could not be sent (offline), the next visit merges again.
//   - Signing out removes the data from this browser; it stays in the account.

import { MAX_RECENT, getRecentIds, replaceRecent, subscribeRecent } from "./recentViews.js";

export const SYNC_KEY = "son:account:v1";
// Set once the Google photo has been offered as the profile photo in this browser, so a photo
// the visitor removed or replaced is not put back on the next visit.
export const GOOGLE_PHOTO_KEY = "son:google-photo:v1";
const MAX_SAVED = 200;
const PUSH_DELAY_MS = 800;

const readFlag = () => {
  try {
    const value = JSON.parse(localStorage.getItem(SYNC_KEY) ?? "null");
    return value && typeof value === "object"
      ? { linked: value.linked === true, pending: value.pending === true }
      : null;
  } catch {
    return null;
  }
};
const writeFlag = (flag) => {
  try {
    if (flag) localStorage.setItem(SYNC_KEY, JSON.stringify(flag));
    else localStorage.removeItem(SYNC_KEY);
  } catch {
    // blocked storage: the next visit merges again, which loses nothing
  }
};

const photoOffered = () => {
  try {
    return localStorage.getItem(GOOGLE_PHOTO_KEY) === "offered";
  } catch {
    return true; // blocked storage: never risk putting back a photo the visitor removed
  }
};
const markPhotoOffered = (offered) => {
  try {
    if (offered) localStorage.setItem(GOOGLE_PHOTO_KEY, "offered");
    else localStorage.removeItem(GOOGLE_PHOTO_KEY);
  } catch {
    // blocked storage: nothing to remember
  }
};

/**
 * The Google photo as the default profile photo: used once per browser, only when the profile
 * has no photo of its own. Returns the profile to keep (unchanged when nothing applies).
 */
export function withGooglePhoto(profile, picture, offered) {
  if (offered || typeof picture !== "string" || !picture || profile?.avatar) return profile;
  return { ...(profile ?? {}), avatar: picture };
}

// Document ticks from both sides are kept (a tick is never lost by merging).
function mergePlans(a = {}, b = {}) {
  const out = {};
  for (const id of new Set([...Object.keys(a), ...Object.keys(b)]))
    out[id] = [...new Set([...(a[id] ?? []), ...(b[id] ?? [])])];
  return out;
}

/** Merges this browser's data with the account's: lists are joined, the newer profile wins. */
export function mergeAccountData(local, remote) {
  const newer =
    local.profile && remote.profile
      ? (local.profile.updatedOn ?? "") > (remote.profile.updatedOn ?? "")
        ? local.profile
        : remote.profile
      : (remote.profile ?? local.profile ?? null);
  return {
    profile: newer,
    saved: [...new Set([...remote.saved, ...local.saved])].slice(0, MAX_SAVED),
    recent: [...new Set([...local.recent, ...remote.recent])].slice(0, MAX_RECENT),
    plan: mergePlans(remote.plan, local.plan),
  };
}

const sameData = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Starts syncing. `profileStore` and `store` are the shared public stores; `push` sends data
 * to the account and resolves true when it was kept. Returns a function that stops syncing.
 */
export function startAccountSync({
  remote,
  picture = null,
  profileStore,
  planStore = null,
  store,
  push,
  onStatus = () => {},
}) {
  const localData = () => ({
    profile: profileStore.getSnapshot().profile,
    saved: [...store.getSnapshot().saved.ids],
    recent: [...getRecentIds()],
    plan: planStore ? planStore.getState() : {},
  });
  const apply = (data) => {
    profileStore.replace(data.profile ?? null);
    store.replaceSaved(data.saved);
    replaceRecent(data.recent);
    planStore?.replace(data.plan ?? {});
  };

  const flag = readFlag();
  const remoteData = {
    profile: remote.profile ?? null,
    saved: remote.saved ?? [],
    recent: remote.recent ?? [],
    plan: remote.plan ?? {},
  };
  const start = flag?.linked && !flag.pending ? remoteData : mergeAccountData(localData(), remoteData);
  apply(start);
  if (picture) {
    const current = profileStore.getSnapshot().profile;
    const next = withGooglePhoto(current, picture, photoOffered());
    // Saved through the store's own rules (a bad photo is simply refused).
    if (next !== current) profileStore.save(next);
    markPhotoOffered(true);
  }

  let lastSent = remoteData;
  let timer = null;
  let stopped = false;
  const send = async () => {
    timer = null;
    const data = localData();
    if (sameData(data, lastSent)) return onStatus("synced");
    onStatus("saving");
    writeFlag({ linked: true, pending: true });
    const kept = await push(data);
    if (stopped) return;
    if (kept) {
      lastSent = data;
      writeFlag({ linked: true, pending: false });
    }
    onStatus(kept ? "synced" : "failed");
  };
  const schedule = () => {
    if (stopped) return;
    clearTimeout(timer);
    timer = setTimeout(send, PUSH_DELAY_MS);
  };

  writeFlag({ linked: true, pending: !sameData(localData(), remoteData) });
  const stops = [profileStore.subscribe(schedule), store.subscribe(schedule), subscribeRecent(schedule)];
  if (planStore) stops.push(planStore.subscribe(schedule));
  if (sameData(localData(), remoteData)) onStatus("synced");
  else send();

  return () => {
    stopped = true;
    clearTimeout(timer);
    for (const stop of stops) stop();
  };
}

/** After signing out: this browser forgets the account's data. */
export function forgetAccountData({ profileStore, store, planStore = null }) {
  profileStore.clear();
  planStore?.clear();
  store.clearSaved();
  replaceRecent([]);
  writeFlag(null);
  markPhotoOffered(false);
}

/** The account is gone (deleted, or signed out elsewhere): stop treating it as linked. */
export const unlinkAccount = () => writeFlag(null);
