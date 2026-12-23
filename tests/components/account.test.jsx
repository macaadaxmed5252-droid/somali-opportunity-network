// Optional accounts in the browser: the profile page's account card and the sync between this
// browser and the account. The server is stood in for by a fake fetch (server/accounts.js has
// its own tests in tests/accounts.test.mjs).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import * as profileModule from "../../public/core/profile-store.js";
import ProfilePage from "../../src/pages/ProfilePage.jsx";
import { useAccountSync } from "../../src/hooks/useAccount.js";
import { loadAccount } from "../../src/services/accountClient.js";
import { mergeAccountData, SYNC_KEY } from "../../src/services/accountSync.js";
import { clearRecent, getRecentIds, recordView } from "../../src/services/recentViews.js";
import { LIVE, makeStore, renderPage } from "./support.jsx";

let current;
let api;
vi.mock("../../src/services/storeClient.js", () => ({
  peekStore: () => current.store,
  loadStore: async () => current.store,
}));
vi.mock("../../src/services/planClient.js", async () => {
  const module = await import("../../public/core/plan-store.js");
  const plan = { ...module, planStore: module.createPlanStore() };
  return { peekPlanModule: () => plan, loadPlanModule: async () => plan };
});
vi.mock("../../src/services/profileClient.js", () => ({
  peekProfileModule: () => api,
  loadProfileModule: async () => api,
}));

const PROFILE = {
  education: "masters",
  workYears: 3,
  age: 30,
  languageTest: null,
  languageScore: null,
  updatedOn: "2026-12-01",
};
let server; // what the fake account server holds and receives

function fakeFetch(path, init = {}) {
  const method = init.method ?? "GET";
  server.calls.push({ method, path, body: init.body ? JSON.parse(init.body) : undefined });
  const reply = (body) =>
    Promise.resolve(new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json" } }));
  if (server.mode === "static")
    return Promise.resolve(new Response("<!doctype html>", { headers: { "Content-Type": "text/html" } }));
  if (method === "GET" && path === "/api/me")
    return reply(
      server.signedIn
        ? { ok: true, available: true, signedIn: true, user: { name: "Hodan" }, data: server.data }
        : { ok: true, available: true, signedIn: false },
    );
  if (method === "PUT" && path === "/api/me/data") {
    server.data = { ...JSON.parse(init.body), updatedAt: "now" };
    return reply({ ok: true });
  }
  if (method === "POST" && path === "/api/auth/signout") {
    server.signedIn = false;
    return reply({ ok: true, signedIn: false });
  }
  if (method === "DELETE" && path === "/api/me") {
    server.signedIn = false;
    server.data = null;
    return reply({ ok: true, deleted: true });
  }
  return reply({ ok: false });
}

function Shell() {
  useAccountSync();
  return <ProfilePage />;
}
const open = async (url = "/profile") => {
  await loadAccount({ force: true });
  return renderPage(<Shell />, { path: "/profile", url });
};
const puts = () => server.calls.filter((c) => c.method === "PUT");

beforeEach(() => {
  current = makeStore(LIVE);
  api = { ...profileModule, profileStore: profileModule.createProfileStore() };
  clearRecent();
  localStorage.removeItem(SYNC_KEY);
  server = { mode: "api", signedIn: false, data: null, calls: [] };
  vi.stubGlobal("fetch", vi.fn(fakeFetch));
});
afterEach(() => vi.unstubAllGlobals());

describe("Account card", () => {
  it("explains when the account server is unavailable", async () => {
    server.mode = "static";
    await open();
    await screen.findByRole("heading", { level: 1, name: "Your profile" });
    expect(await screen.findByText(/Google sign-in is currently unavailable/)).toBeTruthy();
  });

  it("signed out: offers Sign in with Google, coming back to the profile page", async () => {
    await open();
    const link = await screen.findByRole("link", { name: "Sign in with Google" });
    expect(link.getAttribute("href")).toBe("/api/auth/google?return=%2Fprofile");
    expect(screen.getByTestId("account-card").textContent).toMatch(/no email, no password/);
  });

  it("says when signing in failed or was cancelled", async () => {
    await open("/profile?account=cancelled");
    expect(await screen.findByText("Signing in was cancelled. Nothing changed.")).toBeTruthy();
  });
});

describe("Sync", () => {
  it("first sign-in in this browser merges both sides and sends the result", async () => {
    current.store.replaceSaved(["exercism"]); // made here before signing in
    recordView("harvard-cs50p");
    server.signedIn = true;
    server.data = { profile: PROFILE, saved: ["chevening-scholarships"], recent: [], updatedAt: null };
    await open();
    expect(await screen.findByText("Hodan")).toBeTruthy();
    await waitFor(() => expect(screen.getByTestId("sync-status").textContent).toBe("Saved in your account."));
    expect(api.profileStore.getSnapshot().profile).toMatchObject({ education: "masters", age: 30 });
    expect(current.store.getSnapshot().saved.ids).toEqual(["chevening-scholarships", "exercism"]);
    expect(puts()).toHaveLength(1);
    expect(server.data.saved).toEqual(["chevening-scholarships", "exercism"]);
    expect(server.data.recent).toEqual(["harvard-cs50p"]);
  });

  it("later visits take the account's copy, and changes here are sent to it", async () => {
    localStorage.setItem(SYNC_KEY, JSON.stringify({ linked: true, pending: false }));
    current.store.replaceSaved(["exercism"]); // removed on another device since
    server.signedIn = true;
    server.data = { profile: PROFILE, saved: ["chevening-scholarships"], recent: [], updatedAt: null };
    await open();
    await waitFor(() => expect(current.store.getSnapshot().saved.ids).toEqual(["chevening-scholarships"]));
    expect(puts()).toHaveLength(0);
    fireEvent.change(screen.getByLabelText(/^Age/), { target: { value: "31" } });
    fireEvent.click(screen.getByRole("button", { name: "Save profile" }));
    await waitFor(() => expect(server.data?.profile?.age).toBe(31), { timeout: 3000 });
  });

  it("sign out removes the account's data from this browser", async () => {
    server.signedIn = true;
    server.data = { profile: PROFILE, saved: ["exercism"], recent: ["exercism"], updatedAt: null };
    await open();
    await waitFor(() => expect(current.store.getSnapshot().saved.ids).toEqual(["exercism"]));
    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(await screen.findByText(/Signed out. Your data was removed from this browser/)).toBeTruthy();
    expect(api.profileStore.getSnapshot().profile).toBeNull();
    expect(current.store.getSnapshot().saved.ids).toEqual([]);
    expect(getRecentIds()).toEqual([]);
    expect(localStorage.getItem(SYNC_KEY)).toBeNull();
    expect(server.data.saved).toEqual(["exercism"], "the account keeps it");
    expect(await screen.findByRole("link", { name: "Sign in with Google" })).toBeTruthy();
  });

  it("delete account asks first, then deletes it", async () => {
    server.signedIn = true;
    server.data = { profile: null, saved: [], recent: [], updatedAt: null };
    await open();
    fireEvent.click(await screen.findByRole("button", { name: "Delete account" }));
    const dialog = await screen.findByRole("dialog");
    expect(dialog.textContent).toMatch(/on every device/);
    fireEvent.click(screen.getAllByRole("button", { name: "Delete account" }).at(-1));
    expect(await screen.findByText(/Your account and everything in it were deleted/)).toBeTruthy();
    expect(server.calls.some((c) => c.method === "DELETE" && c.path === "/api/me")).toBe(true);
  });
});

describe("mergeAccountData", () => {
  const empty = { profile: null, saved: [], recent: [] };
  it("joins lists without repeats and keeps the newer profile", () => {
    const older = { ...PROFILE, updatedOn: "2026-11-01" };
    const merged = mergeAccountData(
      { profile: PROFILE, saved: ["a", "b"], recent: ["x"] },
      { profile: older, saved: ["b", "c"], recent: ["y", "x"] },
    );
    expect(merged).toEqual({ profile: PROFILE, saved: ["b", "c", "a"], recent: ["x", "y"], plan: {} });
    expect(
      mergeAccountData(
        { ...empty, plan: { a: ["Passport"] } },
        { ...empty, plan: { a: ["Photo"], b: ["CV"] } },
      ).plan,
    ).toEqual({ a: ["Photo", "Passport"], b: ["CV"] });
    expect(mergeAccountData(empty, { ...empty, profile: older }).profile).toBe(older);
    expect(mergeAccountData({ ...empty, profile: older }, empty).profile).toBe(older);
  });
  it("caps recently viewed at six", () => {
    const ids = ["a", "b", "c", "d", "e", "f", "g"];
    expect(mergeAccountData({ ...empty, recent: ids }, empty).recent).toHaveLength(6);
  });
});
