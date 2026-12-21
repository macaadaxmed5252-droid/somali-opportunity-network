import test from "node:test";
import assert from "node:assert/strict";
import { createProfileStore, parseStoredProfile, validateProfile } from "../public/core/profile-store.js";
import { checkData } from "../server/accounts.js";

// A JPEG marker fixture exercises the storage validation boundary.
const photo = "data:image/jpeg;base64," + Buffer.from([0xff, 0xd8, 0xff, 0xd9]).toString("base64");

test("a profile photo survives storage and account validation", () => {
  const store = createProfileStore();
  assert.equal(store.save({ avatar: photo }).ok, true);
  const profile = store.getSnapshot().profile;
  assert.equal(profile.avatar, photo);
  assert.equal(parseStoredProfile(profile).avatar, photo);
  assert.equal(checkData({ profile, saved: [], recent: [] }).data.profile.avatar, photo);
  assert.equal(store.save({ ...profile, avatar: null }).ok, true);
  assert.equal(store.getSnapshot().profile, null);
});

test("invalid and oversized photos are rejected", () => {
  for (const avatar of [
    "data:image/svg+xml;base64,AAAA",
    "data:image/jpeg;base64,AAAA",
    "x".repeat(65537),
    42,
  ]) {
    assert.equal(validateProfile({ avatar }).ok, false);
  }
});
