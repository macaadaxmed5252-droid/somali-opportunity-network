// The readiness profile (T18): the profile page's form, the detail page's requirements with
// their statuses, and the "hide what I miss" filter. The real profile store, in memory.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import * as profileModule from "../../public/core/profile-store.js";
import ProfilePage from "../../src/pages/ProfilePage.jsx";
import OpportunityDetailPage from "../../src/pages/OpportunityDetailPage.jsx";
import OpportunitiesPage from "../../src/pages/OpportunitiesPage.jsx";
import { LIVE, makeStore, renderPage } from "./support.jsx";

let current;
let api;
vi.mock("../../src/services/storeClient.js", () => ({
  peekStore: () => current.store,
  loadStore: async () => current.store,
}));
vi.mock("../../src/services/profileClient.js", () => ({
  peekProfileModule: () => api,
  loadProfileModule: async () => api,
}));
beforeEach(() => {
  current = makeStore(LIVE);
  api = { ...profileModule, profileStore: profileModule.createProfileStore() };
});
const main = () => document.body.textContent;
const change = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe("Profile page", () => {
  it("saves the answers, then lists how the visitor compares, best fit first", async () => {
    renderPage(<ProfilePage />, { path: "/profile" });
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Your profile");
    expect(screen.queryByTestId("readiness-list")).toBeNull();
    change("Highest education you have completed", "bachelor");
    change(/Years of work experience/, "1");
    fireEvent.click(screen.getByRole("button", { name: "Save profile" }));
    expect(main()).toContain("Profile saved in this browser");
    expect(api.profileStore.getSnapshot().profile).toMatchObject({ education: "bachelor", workYears: 1 });
    const list = await screen.findByTestId("readiness-list");
    const rows = within(list).getAllByRole("listitem");
    expect(rows.length).toBe(LIVE.records.filter((r) => r.requirements).length);
    expect(rows[0].textContent).toMatch(/Meets every listed requirement/);
    expect(rows.at(-1).textContent).toMatch(/Misses a listed requirement/);
  });

  it("a bad value is explained on its field and nothing is saved", () => {
    renderPage(<ProfilePage />, { path: "/profile" });
    change(/^Age/, "7");
    fireEvent.click(screen.getByRole("button", { name: "Save profile" }));
    expect(screen.getByLabelText(/^Age/).getAttribute("aria-invalid")).toBe("true");
    expect(main()).toContain("Age must be a whole number from 10 to 99.");
    expect(api.profileStore.getSnapshot().profile).toBeNull();
  });

  it("the score waits for a test; delete asks first, then removes everything", () => {
    api.profileStore.save({ age: "30" });
    renderPage(<ProfilePage />, { path: "/profile" });
    expect(screen.getByLabelText(/Overall score/).disabled).toBe(true);
    change("English test", "ielts");
    expect(screen.getByLabelText(/Overall score/).disabled).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Delete my profile" }));
    const dialog = screen.getByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete my profile" }));
    expect(api.profileStore.getSnapshot().profile).toBeNull();
    expect(screen.getByLabelText(/^Age/).value).toBe("");
  });

  it("says plainly where the answers are kept and what the assistant sees", () => {
    renderPage(<ProfilePage />, { path: "/profile" });
    expect(main()).toMatch(/Kept in this browser only/);
    expect(main()).toMatch(/never your answers/);
  });
});

describe("Detail page requirements", () => {
  const open = (id) =>
    renderPage(<OpportunityDetailPage />, { path: "/opportunities/:id", url: `/opportunities/${id}` });

  it("without a profile: the provider's wording and a link to fill one in, no statuses", async () => {
    open("chevening-scholarships");
    const panel = await screen.findByTestId("readiness-panel");
    expect(panel.textContent).toMatch(/2,800 hours/);
    expect(within(panel).getByRole("link", { name: "Fill in your profile" }).getAttribute("href")).toBe(
      "/profile",
    );
    expect(panel.textContent).not.toMatch(/Not met|Met\b/);
    expect(main()).toMatch(/Documents to prepare/);
  });

  it("with a profile: each requirement shows met, not met or check yourself", async () => {
    api.profileStore.save({ education: "masters", workYears: "1" });
    open("chevening-scholarships");
    const panel = await screen.findByTestId("readiness-panel");
    const items = within(panel).getAllByRole("listitem");
    expect(items[0].textContent).toMatch(/^Met/);
    expect(items[1].textContent).toMatch(/^Not met/);
    expect(items[2].textContent).toMatch(/^Check yourself/);
    expect(panel.textContent).toMatch(/not a decision/);
  });

  it("a record without requirements shows no panel", async () => {
    open("freecodecamp");
    await screen.findByRole("heading", { level: 1, name: "freeCodeCamp" });
    expect(screen.queryByTestId("readiness-panel")).toBeNull();
  });
});

describe("Opportunities filter", () => {
  it("appears only with a profile and hides only clear misses", async () => {
    renderPage(<OpportunitiesPage />, { path: "/opportunities" });
    await screen.findAllByRole("article");
    expect(screen.queryByLabelText(/Hide ones where my profile misses/)).toBeNull();
  });

  it("hides records where a listed requirement is not met", async () => {
    api.profileStore.save({ education: "secondary", age: "20" });
    renderPage(<OpportunitiesPage />, { path: "/opportunities" });
    expect((await screen.findAllByRole("article")).length).toBe(LIVE.records.length);
    fireEvent.click(screen.getByLabelText(/Hide ones where my profile misses/));
    await waitFor(() => expect(screen.getAllByRole("article").length).toBeLessThan(LIVE.records.length));
    const titles = screen.getAllByRole("article").map((a) => a.textContent);
    expect(titles.some((t) => t.includes("Chevening"))).toBe(false);
    expect(titles.some((t) => t.includes("freeCodeCamp"))).toBe(true);
  });
});
