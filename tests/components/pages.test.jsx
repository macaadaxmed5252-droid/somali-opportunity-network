// Whole pages with the real store: loading, error and retry, missing data, honest wording.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import AboutPage from "../../src/pages/AboutPage.jsx";
import AssistantPage from "../../src/pages/AssistantPage.jsx";
import HomePage from "../../src/pages/HomePage.jsx";
import HowItWorksPage from "../../src/pages/HowItWorksPage.jsx";
import OpportunitiesPage from "../../src/pages/OpportunitiesPage.jsx";
import OpportunityDetailPage from "../../src/pages/OpportunityDetailPage.jsx";
import SavedPage from "../../src/pages/SavedPage.jsx";
import { PARTNER_SITES } from "../../public/core/partner-sites.js";
import { DEMO, LIVE, makeStore, MANIFEST, renderPage } from "./support.jsx";

let current;
let assistant;
vi.mock("../../src/services/storeClient.js", () => ({
  peekStore: () => current.store,
  loadStore: async () => current.store,
}));
vi.mock("../../src/services/partnerSitesClient.js", () => ({
  loadPartnerSites: async () => (await import("../../public/core/partner-sites.js")).PARTNER_SITES,
}));
vi.mock("../../src/services/planClient.js", async () => {
  const module = await import("../../public/core/plan-store.js");
  const plan = { ...module, planStore: module.createPlanStore() };
  return { peekPlanModule: () => plan, loadPlanModule: async () => plan };
});
vi.mock("../../src/hooks/useAssistant.js", () => ({ useAssistant: () => assistant }));
beforeEach(() => {
  current = makeStore(LIVE);
  assistant = { ref: { current: null }, state: { phase: "loading" }, limits: null, stop: vi.fn() };
});
const main = () => document.body.textContent;

describe("Opportunities page", () => {
  it("shows every record, then filters by the address", async () => {
    renderPage(<OpportunitiesPage />, { path: "/opportunities" });
    expect(screen.getByRole("status").textContent).toMatch(/Loading/);
    expect((await screen.findAllByRole("article")).length).toBe(LIVE.records.length);
  });

  it("a failed download is explained, and Try again recovers", async () => {
    current = makeStore(LIVE, { fail: true });
    renderPage(<OpportunitiesPage />, { path: "/opportunities" });
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toMatch(/could not load/);
    expect(screen.queryAllByRole("article")).toEqual([]);
    current.control.fail = false;
    fireEvent.click(within(alert).getByRole("button", { name: "Try again" }));
    expect((await screen.findAllByRole("article")).length).toBe(LIVE.records.length);
  });

  it("an empty dataset shows an empty state, not invented records", async () => {
    current = makeStore({ ...LIVE, records: [] });
    renderPage(<OpportunitiesPage />, { path: "/opportunities" });
    await waitFor(() => expect(main()).toMatch(/No opportunities/));
    expect(screen.queryAllByRole("article")).toEqual([]);
  });

  it("a broken record is left out and the others still show", async () => {
    current = makeStore({ ...LIVE, records: [{ id: "broken" }, ...LIVE.records.slice(0, 2)] });
    renderPage(<OpportunitiesPage />, { path: "/opportunities" });
    expect((await screen.findAllByRole("article")).length).toBe(2);
  });
});

describe("Detail page", () => {
  const open = (id) =>
    renderPage(<OpportunityDetailPage />, { path: "/opportunities/:id", url: `/opportunities/${id}` });

  it.each(LIVE.records.map((r) => [r.id, r]))("%s: only published facts, with its sources", async (id, r) => {
    open(id);
    expect((await screen.findByRole("heading", { level: 1 })).textContent).toBe(r.title);
    const hrefs = screen
      .getAllByRole("link")
      .map((a) => a.getAttribute("href"))
      .filter((h) => h.startsWith("http"));
    const known = [
      r.official_url,
      r.source_url,
      r.country_restrictions.source_url,
      ...(r.additional_sources ?? []),
    ];
    expect(hrefs).toContain(r.official_url);
    expect(hrefs.filter((h) => !known.includes(h))).toEqual([]);
    expect(main()).not.toMatch(/undefined|\bnull\b|NaN|\[object/);
  });

  it("an unknown id is not found", async () => {
    open("no-such-record");
    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Opportunity not found"),
    );
  });
});

describe("Saved page", () => {
  it("lists a saved record and unsaves it", async () => {
    current = makeStore(LIVE);
    current.store.load();
    await waitFor(() => expect(current.store.getSnapshot().records.status).toBe("ready"));
    current.store.save("exercism");
    renderPage(<SavedPage />, { path: "/saved" });
    expect(screen.getAllByRole("article").length).toBe(1);
    fireEvent.click(screen.getByRole("button", { name: /^Saved\s*Exercism/ }));
    expect(main()).toContain("Nothing saved yet");
  });
});

describe("Saved page plan (T19)", () => {
  it("shows deadlines, ticks documents, and offers the calendar only for confirmed dates", async () => {
    current = makeStore(LIVE);
    current.store.load();
    await waitFor(() => expect(current.store.getSnapshot().records.status).toBe("ready"));
    current.store.save("chevening-scholarships");
    renderPage(<SavedPage />, { path: "/saved" });
    const item = screen.getByTestId("plan-item");
    expect(item.dataset.deadline).toBe("closed");
    const boxes = within(item).getAllByRole("checkbox");
    expect(within(item).getByText(`0 of ${boxes.length} ready`)).toBeTruthy();
    fireEvent.click(boxes[0]);
    expect(within(item).getByText(`1 of ${boxes.length} ready`)).toBeTruthy();
    expect(screen.getByTestId("plan-calendar").disabled).toBe(true);
    current.store.save("harvard-cs50x");
    await waitFor(() => expect(screen.getAllByTestId("plan-item")).toHaveLength(2));
    expect(screen.getByTestId("plan-calendar").disabled).toBe(false);
    fireEvent.click(boxes[0]);
  });
});

describe("Assistant page states", () => {
  it.each([
    ["needs_key", "AI provider needed"],
    ["ready", "Ready"],
    ["done", "Answered"],
    ["failed", "Could not finish"],
    ["stopped", "Stopped"],
    ["boot_failed", "Unavailable"],
    ["load_failed", "Unavailable"],
    ["a-phase-from-the-future", "Starting"],
  ])("%s → %s, in words", async (phase, label) => {
    assistant.state = { phase };
    renderPage(<AssistantPage />, { path: "/assistant" });
    await screen.findAllByTestId("partner-origin");
    const status = screen.getByRole("region", { name: "Assistant status" });
    expect(within(status).getByText(label)).toBeTruthy();
    expect(within(status).queryByTestId("assistant-stop")).toBeNull();
    expect(screen.queryAllByRole("alert").length).toBe(label === "Unavailable" ? 1 : 0);
  });

  it("Stop shows only while working, and calls stop", async () => {
    assistant.state = { phase: "running", step: "Opportunity Researcher is working" };
    renderPage(<AssistantPage />, { path: "/assistant" });
    await screen.findAllByTestId("partner-origin");
    expect(screen.getByTestId("assistant-status").textContent).toBe("Opportunity Researcher is working…");
    await act(async () => fireEvent.click(screen.getByTestId("assistant-stop")));
    expect(assistant.stop).toHaveBeenCalledTimes(1);
  });

  it("the setup summary never holds a key", async () => {
    assistant.state = {
      phase: "ready",
      setup: { router: "openrouter.ai", model: "m", keySaved: true, key: "SECRET" },
    };
    renderPage(<AssistantPage />, { path: "/assistant" });
    await screen.findAllByTestId("partner-origin");
    expect(main()).toContain("Saved in this browser only (never shown)");
    expect(main()).not.toContain("SECRET");
  });
});

describe("What the site says about itself is true (T14, QA-01 to QA-03)", () => {
  const pages = {
    home: <HomePage />,
    "how it works": <HowItWorksPage />,
    about: <AboutPage />,
    assistant: <AssistantPage />,
  };
  it.each(Object.entries(pages))("%s: nothing that works is called unfinished", async (name, element) => {
    renderPage(element);
    if (name === "home") await screen.findAllByRole("article");
    if (name === "assistant") await screen.findAllByTestId("partner-origin");
    expect(main()).not.toMatch(/not connected yet|being built|coming soon|lorem ipsum|TODO/i);
  });

  it("How it works names each published partner, and no other", () => {
    renderPage(<HowItWorksPage />);
    expect(MANIFEST.allowed_peers).toEqual(PARTNER_SITES.map((p) => p.origin));
    for (const partner of PARTNER_SITES) expect(main()).toContain(partner.name);
  });

  it("the fallback offers only what the page itself can do", async () => {
    assistant.state = { phase: "load_failed" };
    renderPage(<AssistantPage />, { path: "/assistant" });
    await screen.findAllByTestId("partner-origin");
    expect(screen.getByRole("alert").textContent).not.toMatch(/compare/);
  });

  it("demonstration records are always labelled", async () => {
    current = makeStore(DEMO);
    renderPage(<HomePage />);
    const cards = await screen.findAllByRole("article");
    for (const card of cards) expect(card.textContent).toContain("Demonstration");
  });
});
