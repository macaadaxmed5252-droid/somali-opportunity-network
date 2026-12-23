// T20: the page in Somali. The language follows the visitor's choice (stored, or ?lang=), every
// page renders with no English text left untranslated, and texts made in public/core (readiness
// reasons, next steps, refusals) are translated through the dictionary's {name} entries.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import * as profileModule from "../../public/core/profile-store.js";
import { evaluateReadiness } from "../../public/core/readiness.js";
import { buildPlan, createPlanStore } from "../../public/core/plan-store.js";
import {
  getActiveLocale,
  getLocale,
  loadDictionary,
  LOCALE_KEY,
  missingTranslations,
  setLocale,
  translate,
  useT,
} from "../../src/lib/i18n.js";
import SO from "../../src/lib/locales/so.js";
import { LanguageToggle } from "../../src/components/layout/LanguageToggle.jsx";
import AboutPage from "../../src/pages/AboutPage.jsx";
import AssistantPage from "../../src/pages/AssistantPage.jsx";
import HomePage from "../../src/pages/HomePage.jsx";
import HowItWorksPage from "../../src/pages/HowItWorksPage.jsx";
import NotFoundPage from "../../src/pages/NotFoundPage.jsx";
import OpportunitiesPage from "../../src/pages/OpportunitiesPage.jsx";
import OpportunityDetailPage from "../../src/pages/OpportunityDetailPage.jsx";
import PrivacyPage from "../../src/pages/PrivacyPage.jsx";
import ProfilePage from "../../src/pages/ProfilePage.jsx";
import SavedPage from "../../src/pages/SavedPage.jsx";
import TermsPage from "../../src/pages/TermsPage.jsx";
import { LIVE, makeStore, renderPage } from "./support.jsx";

let current;
let profileApi;
let plan;
vi.mock("../../src/services/storeClient.js", () => ({
  peekStore: () => current.store,
  loadStore: async () => current.store,
}));
vi.mock("../../src/services/profileClient.js", () => ({
  peekProfileModule: () => profileApi,
  loadProfileModule: async () => profileApi,
}));
vi.mock("../../src/services/planClient.js", () => ({
  peekPlanModule: () => plan,
  loadPlanModule: async () => plan,
}));
vi.mock("../../src/services/partnerSitesClient.js", () => ({
  loadPartnerSites: async () => (await import("../../public/core/partner-sites.js")).PARTNER_SITES,
}));
vi.mock("../../src/hooks/useAssistant.js", () => ({
  useAssistant: () => ({
    ref: { current: null },
    state: { phase: "needs_key", setup: { router: "", model: "", keySaved: false } },
    limits: { seconds: 120, agentCalls: 12, stepsPerAgent: 8 },
    stop: () => {},
  }),
}));

const PROFILE = { education: "bachelor", workYears: 1, age: 24, languageTest: "ielts", languageScore: 6 };

beforeEach(async () => {
  current = makeStore(LIVE);
  profileApi = { ...profileModule, profileStore: profileModule.createProfileStore() };
  plan = { ...(await import("../../public/core/plan-store.js")), planStore: createPlanStore() };
  missingTranslations.clear();
  setLocale("so"); // nothing is mounted yet
  await loadDictionary("so");
});
// Unmount first, so switching back to English re-renders nothing.
afterEach(() => {
  cleanup();
  setLocale("en");
});

describe("the dictionary and the language choice", () => {
  it("fills placeholders, and falls back to the English when an entry is missing", () => {
    expect(translate("so", "{n} days left", { n: 5 })).toBe("5 maalmood ayaa hadhay");
    expect(translate("en", "{n} days left", { n: 5 })).toBe("5 days left");
    expect(translate("so", "A sentence with no entry")).toBe("A sentence with no entry");
    expect(missingTranslations.has("A sentence with no entry")).toBe(true);
  });

  it("translates texts made elsewhere through the {name} entries, values included", () => {
    expect(translate("so", "Needs at least Master's degree. Your profile shows a lower level.")).toBe(
      "Waxay u baahan tahay ugu yaraan Shahaadada labaad (Master). Profile-kaagu wuxuu muujinayaa heer ka hooseeya.",
    );
    expect(translate("so", "Prepare: Passport (and 2 more).")).toBe("Diyaari: Passport (iyo 2 kale).");
  });

  it("every Somali entry keeps its placeholders and is not empty", () => {
    for (const [english, somali] of Object.entries(SO)) {
      const names = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
      expect(names(somali), english).toEqual(names(english));
      if (english.trim().length > 4) expect(somali.trim(), english).not.toBe("");
    }
  });

  it("English visitors download no dictionary; Somali shows once its dictionary is here", async () => {
    vi.resetModules();
    localStorage.removeItem(LOCALE_KEY);
    const fresh = await import("../../src/lib/i18n.js");
    expect(fresh.getLocale()).toBe("en");
    fresh.setLocale("so");
    expect(fresh.getLocale()).toBe("so");
    expect(fresh.getActiveLocale()).toBe("en"); // still downloading: the page stays readable
    await fresh.loadDictionary("so");
    expect(fresh.getActiveLocale()).toBe("so");
    expect(fresh.tr("Saved opportunities")).toBe("Fursadaha la kaydiyay");
    fresh.setLocale("en");
    expect(getActiveLocale()).toBe("so");
  });

  it("remembers the choice, sets <html lang>, and ?lang= wins over storage", async () => {
    expect(getLocale()).toBe("so");
    expect(localStorage.getItem(LOCALE_KEY)).toBe("so");
    expect(document.documentElement.lang).toBe("so");
    act(() => setLocale("en"));
    expect(localStorage.getItem(LOCALE_KEY)).toBeNull();
    expect(document.documentElement.lang).toBe("en");

    // A fresh copy of the module reads the address first.
    vi.resetModules();
    localStorage.setItem(LOCALE_KEY, "en");
    window.history.replaceState(null, "", "/?lang=so");
    const fresh = await import("../../src/lib/i18n.js");
    expect(fresh.getLocale()).toBe("so");
    expect(localStorage.getItem(LOCALE_KEY)).toBe("so");
    window.history.replaceState(null, "", "/");
    act(() => fresh.setLocale("en"));
  });

  it("the pre-paint script sets <html lang> from the same key", () => {
    const source = readFileSync(resolve(process.cwd(), "public/theme-init.js"), "utf8");
    expect(source).toContain(`"${LOCALE_KEY}"`);
    document.documentElement.lang = "en";
    localStorage.setItem(LOCALE_KEY, "so");
    new Function(source)();
    expect(document.documentElement.lang).toBe("so");
    localStorage.setItem(LOCALE_KEY, "<script>");
    document.documentElement.lang = "en";
    new Function(source)();
    expect(document.documentElement.lang).toBe("en");
  });

  it("the header button names the other language in that language, and switches", () => {
    function Probe() {
      const { t } = useT();
      return <p data-testid="probe">{t("Saved opportunities")}</p>;
    }
    render(
      <>
        <LanguageToggle />
        <Probe />
      </>,
    );
    const button = screen.getByTestId("language-toggle");
    expect(button.getAttribute("lang")).toBe("en");
    expect(button.textContent).toContain("English");
    expect(screen.getByTestId("probe").textContent).toBe("Fursadaha la kaydiyay");
    fireEvent.click(button);
    expect(screen.getByTestId("probe").textContent).toBe("Saved opportunities");
    expect(button.getAttribute("lang")).toBe("so");
    expect(button.textContent).toContain("Af-Soomaali");
  });
});

describe("texts made in public/core all have Somali", () => {
  const profiles = [
    null,
    PROFILE,
    { education: "doctoral", workYears: 10, age: 60, languageTest: "toefl", languageScore: 120 },
    { education: "secondary", workYears: 0, age: 16, languageTest: "duolingo", languageScore: 10 },
  ];

  it("every readiness reason, for several profiles", () => {
    for (const record of LIVE.records)
      for (const profile of profiles) {
        const result = evaluateReadiness(
          { requirements: (record.requirements ?? []).map((q) => ({ ...q, text: q.text })) },
          profile,
        );
        for (const item of result.items) {
          missingTranslations.clear();
          translate("so", item.reason);
          expect([...missingTranslations], item.reason).toEqual([]);
        }
      }
  });

  it("every next step on the plan", async () => {
    await current.store.load();
    const records = current.store.search({}).items ?? [];
    for (const profile of profiles) {
      const items = buildPlan(records, profile, {}, "2026-12-23");
      for (const item of items) {
        missingTranslations.clear();
        translate("so", item.nextStep.text);
        expect([...missingTranslations], item.nextStep.text).toEqual([]);
      }
    }
  });
});

describe("every page renders in Somali with nothing left in English", () => {
  const PAGES = [
    ["home", <HomePage key="home" />, "/", "/"],
    ["opportunities", <OpportunitiesPage key="list" />, "/opportunities", "/opportunities"],
    [
      "detail",
      <OpportunityDetailPage key="detail" />,
      "/opportunities/:id",
      `/opportunities/${LIVE.records[0].id}`,
    ],
    ["saved", <SavedPage key="saved" />, "/saved", "/saved"],
    ["profile", <ProfilePage key="profile" />, "/profile", "/profile"],
    ["assistant", <AssistantPage key="assistant" />, "/assistant", "/assistant"],
    ["how it works", <HowItWorksPage key="how" />, "/how-it-works", "/how-it-works"],
    ["about", <AboutPage key="about" />, "/about", "/about"],
    ["privacy", <PrivacyPage key="privacy" />, "/privacy", "/privacy"],
    ["terms", <TermsPage key="terms" />, "/terms", "/terms"],
    ["not found", <NotFoundPage key="404" />, "*", "/nowhere"],
  ];

  it.each(PAGES)("%s", async (name, element, path, url) => {
    if (name === "saved" || name === "detail") {
      profileApi.profileStore.save(PROFILE);
      await current.store.load();
      current.store.save(LIVE.records[0].id);
      current.store.save(LIVE.records[1].id);
    }
    if (name === "profile") profileApi.profileStore.save(PROFILE);
    renderPage(element, { path, url });
    const h1 = await screen.findByRole("heading", { level: 1 });
    await waitFor(() => expect(document.body.textContent).not.toMatch(/waa la soo shubayaa/));
    expect(h1.textContent.length).toBeGreaterThan(0);
    expect([...missingTranslations]).toEqual([]);
  });

  it("the Saved plan in Somali: deadline, checklist and next step", async () => {
    await current.store.load();
    const cs50 = LIVE.records.find((r) => r.id === "harvard-cs50x");
    current.store.save(cs50.id);
    renderPage(<SavedPage />, { path: "/saved" });
    expect(await screen.findByRole("heading", { level: 1 })).toHaveProperty(
      "textContent",
      "Fursadaha la kaydiyay",
    );
    await screen.findByText("Qorshahaaga codsiga");
    expect(screen.getByTestId("plan-calendar").textContent).toBe("Hel xasuusinta deadline-ka");
    expect(screen.getByTestId("plan-next").textContent).toMatch(/^Tallaabada xigta:/);
    expect(document.body.textContent).toMatch(/maalmood ayaa hadhay/);
    expect([...missingTranslations]).toEqual([]);
  });
});
