import { readFileSync } from "node:fs";
import path from "node:path";
import { createMemoryRouter, RouterProvider } from "react-router";
import { render } from "@testing-library/react";
import { createOpportunityStore } from "../../public/core/opportunity-store.js";

const read = (file) => JSON.parse(readFileSync(path.resolve(process.cwd(), file), "utf8"));
export const DEMO = read("tests/fixtures/demo-opportunities.json");
export const LIVE = read("public/data/opportunities.json");
export const MANIFEST = read("public/agent-manifest.json");

/** The real store, on a given data file and an in-memory saved list. */
export function makeStore(data = DEMO, { fail = false } = {}) {
  const map = new Map();
  const control = { fail, loads: 0 };
  const store = createOpportunityStore({
    loadData: async () => {
      control.loads++;
      if (control.fail) throw new Error("The opportunity data could not be downloaded (HTTP 503).");
      return structuredClone(data);
    },
    storage: { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v) },
    now: () => new Date("2026-12-14T10:00:00Z"),
  });
  return { store, control, map };
}

/** Renders one page at a path, with the routes its links go to. */
export function renderPage(element, { path: route = "/", url = route } = {}) {
  const router = createMemoryRouter(
    [
      { path: route, element },
      { path: "*", element: <p>Other page</p> },
    ],
    {
      initialEntries: [url],
    },
  );
  return { router, ...render(<RouterProvider router={router} />) };
}
