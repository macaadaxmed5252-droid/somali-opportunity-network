// Tests for the reads this site shares with other agent sites (public/bridge/bridge-actions.js),
// through the official runtime's ActionRegistry, as the bridge registers them.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const LIVE = JSON.parse(readFileSync(new URL("../public/data/opportunities.json", import.meta.url)));
globalThis.fetch = async (url) => {
  assert.match(String(url), /\/data\/opportunities\.json$/, "the only request is the site's own data file");
  return { ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(LIVE)) };
};

const { ActionRegistry } = await import("../public/runtime/actions.js");
const bridge = await import("../public/bridge/bridge-actions.js");
const { store } = await import("../public/core/opportunity-store.js");

const scope = { base: "https://son.example.net", network: "somali_opportunity_network" };
const registry = new ActionRegistry();
await bridge.registerActions({ register: (definition) => registry.register(scope, definition) });
const entries = [...registry.entries.values()];
const entry = (name) => entries.find((e) => e.name === name);
const MANIFEST = JSON.parse(readFileSync(new URL("../public/agent-manifest.json", import.meta.url)));
const BRIDGE_MANIFEST = JSON.parse(
  readFileSync(new URL("../public/bridge/agent-manifest.json", import.meta.url)),
);
const IDS = LIVE.records.map((r) => r.id);

async function result(name, args) {
  const plan = registry.prepare({ kind: "action", action: entry(name).ref, arguments: args });
  const [receipt] = await registry.execute(plan, async () => true, "test");
  assert.equal(receipt.status, "succeeded", `${name}: ${receipt.error}`);
  return receipt.result;
}

test("the bridge manifest names the module, and it shares only the four catalogue reads", () => {
  assert.equal(BRIDGE_MANIFEST.actions.module, "./bridge-actions.js");
  assert.deepEqual(entries.map((e) => e.name).sort(), [
    "compare_opportunities",
    "filter_opportunities",
    "get_opportunity_details",
    "search_opportunities",
  ]);
  for (const e of entries) {
    assert.equal(e.effect, "read", e.name);
    assert.equal(e.availability, "bridge", e.name);
    assert.deepEqual(e.callerOrigins, ["*"], e.name);
    assert.ok(MANIFEST.actions.agentTools.includes(e.name), `${e.name} is in agentTools`);
  }
  for (const name of ["check_my_readiness", "save_opportunity", "get_partner_sites"])
    assert.equal(entry(name), undefined, `${name} is not shared`);
});

test("ids are the real catalogue; nothing about one visitor is in a schema or result", async () => {
  assert.deepEqual(entry("get_opportunity_details").inputSchema.properties.id.enum, IDS);
  assert.deepEqual(entry("compare_opportunities").inputSchema.properties.ids.items.enum, IDS);
  for (const e of entries) {
    assert.doesNotMatch(JSON.stringify(e.outputSchema), /"saved/, e.name);
    assert.doesNotMatch(e.description, /visitor saved/, e.name);
  }
  assert.equal(store.save(IDS[0]).ok, true, "a saved item exists, and still is not shared");
  const runs = [
    await result("search_opportunities", { query: "computer science" }),
    await result("filter_opportunities", { category: "scholarship" }),
    await result("get_opportunity_details", { id: IDS[0] }),
    await result("compare_opportunities", { ids: IDS.slice(0, 2) }),
  ];
  for (const r of runs) {
    assert.equal(r.ok, true);
    assert.doesNotMatch(JSON.stringify(r), /"saved/);
  }
  assert.equal(runs[0].results[0].id, "harvard-cs50x", "the same answers as the page's own action");
});

test("withoutSaved removes saved fields at any depth, also from required lists", () => {
  assert.deepEqual(
    bridge.withoutSaved({
      a: 1,
      saved: true,
      list: [{ saved: false, b: 2 }],
      required: ["a", "saved", "saved_count"],
      saved_count: 3,
    }),
    { a: 1, list: [{ b: 2 }], required: ["a"] },
  );
});
