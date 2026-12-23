// The Google photo as the default profile photo (src/services/accountSync.js), and the photo
// editor's placement rules (src/services/profilePhoto.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createProfileStore } from "../public/core/profile-store.js";
import { GOOGLE_PHOTO_KEY, startAccountSync, withGooglePhoto } from "../src/services/accountSync.js";
import { placement } from "../src/services/profilePhoto.js";

const GOOGLE = "data:image/jpeg;base64," + Buffer.from([0xff, 0xd8, 7, 0xff, 0xd9]).toString("base64");
const OWN = "data:image/jpeg;base64," + Buffer.from([0xff, 0xd8, 9, 0xff, 0xd9]).toString("base64");

function memoryStorage() {
  const data = new Map();
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
    removeItem: (k) => data.delete(k),
    clear: () => data.clear(),
  };
}

function startWith({ profile = null, remote = {}, picture = GOOGLE }) {
  globalThis.localStorage ??= memoryStorage();
  globalThis.sessionStorage ??= memoryStorage();
  // recentViews.js listens for other tabs' changes on window.
  globalThis.window ??= { addEventListener: () => {}, removeEventListener: () => {} };
  globalThis.window.localStorage = globalThis.localStorage;
  const profileStore = createProfileStore();
  if (profile) profileStore.save(profile);
  const store = {
    getSnapshot: () => ({ saved: { ids: [] } }),
    replaceSaved: () => {},
    subscribe: () => () => {},
    clearSaved: () => {},
  };
  const stop = startAccountSync({ remote, picture, profileStore, store, push: async () => true });
  stop();
  return profileStore.getSnapshot().profile;
}

test("withGooglePhoto: only when there is no photo yet and it was not offered before", () => {
  assert.equal(withGooglePhoto(null, GOOGLE, false).avatar, GOOGLE);
  assert.equal(withGooglePhoto({ avatar: OWN }, GOOGLE, false).avatar, OWN);
  const profile = { avatar: null };
  assert.equal(withGooglePhoto(profile, GOOGLE, true), profile);
  assert.equal(withGooglePhoto(profile, null, false), profile);
});

test("sign-in: the Google photo becomes the profile photo once; a removed photo stays removed", () => {
  globalThis.localStorage = memoryStorage();
  globalThis.sessionStorage = memoryStorage();
  assert.equal(startWith({}).avatar, GOOGLE);
  assert.equal(localStorage.getItem(GOOGLE_PHOTO_KEY), "offered");
  // Next visit, after the visitor removed it: not put back.
  assert.equal(startWith({ profile: { avatar: null, workYears: 2 } }).avatar ?? null, null);
});

test("sign-in: the visitor's own photo, here or in the account, is never replaced", () => {
  globalThis.localStorage = memoryStorage();
  globalThis.sessionStorage = memoryStorage();
  assert.equal(startWith({ profile: { avatar: OWN } }).avatar, OWN);
  localStorage.clear();
  assert.equal(startWith({ remote: { profile: { avatar: OWN, updatedOn: "2026-12-20" } } }).avatar, OWN);
});

test("photo editor: the photo always covers the circle, zoom stays from 1 to 4", () => {
  const photo = { width: 800, height: 400 };
  const centred = placement(photo, { zoom: 1, x: 0, y: 0 }, 200);
  assert.deepEqual([centred.width, centred.height, centred.top], [400, 200, 0]);
  const far = placement(photo, { zoom: 1, x: 999, y: 999 }, 200);
  assert.deepEqual([far.x, far.y, far.left, far.top], [100, 0, 0, 0]);
  assert.equal(placement(photo, { zoom: 9, x: 0, y: 0 }, 200).zoom, 4);
  assert.equal(placement(photo, { zoom: 0.2, x: 0, y: 0 }, 200).zoom, 1);
  const zoomed = placement(photo, { zoom: 2, x: 0, y: -999 }, 200);
  assert.equal(zoomed.y, -100);
  assert.ok(zoomed.top + zoomed.height >= 200 && zoomed.left <= 0);
});
