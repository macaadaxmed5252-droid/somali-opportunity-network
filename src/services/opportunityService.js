// The UI's only way to read opportunity records. Today it serves the demonstration records;
// when the curated, verified dataset arrives, this file switches to the shared store in
// public/core/ (loaded with importPublicModule) and the pages do not change.

import { todayIso } from "../lib/dates.js";
import { queryOpportunities } from "./opportunityQuery.js";

let pending = null;

// Loaded as a separate chunk, like the future store, so loading and error states are real.
function loadRecords() {
  pending ??= import("./demoOpportunities.js").then(
    (module) => ({ records: module.demoOpportunities, notice: module.DEMO_NOTICE }),
    (error) => {
      pending = null; // allow "Try again" to load again
      throw error;
    },
  );
  return pending;
}

/** { items, total, notice }: notice is set while records are demonstrations. */
export async function listOpportunities(filters) {
  const { records, notice } = await loadRecords();
  const items = queryOpportunities(records, filters, todayIso());
  return { items, total: records.length, notice };
}

export async function getOpportunity(id) {
  const { records, notice } = await loadRecords();
  return { record: records.find((r) => r.id === id) || null, notice };
}

export async function getOpportunitiesByIds(ids) {
  const { records, notice } = await loadRecords();
  const byId = new Map(records.map((r) => [r.id, r]));
  return { items: ids.map((id) => byId.get(id)).filter(Boolean), notice };
}

export async function getFeatured(count = 3) {
  const { records, notice } = await loadRecords();
  return { items: records.slice(0, count), notice };
}
