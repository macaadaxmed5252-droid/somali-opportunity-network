// T1 spike (removed in T5): shaped like a real site-actions.js. The runtime's own loader
// (runtime/action-transport.js, loadActionModule) imports this file by URL and calls
// registerActions, so this proves the runtime and React share the same store instance.
import { store } from "/core/spike-store.js";

export function registerActions(actions) {
  actions.register({
    name: "spike_increment",
    description: "T1 spike: add one to the shared counter.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    effect: "write",
    execute: () => ({ ok: true, storeId: store.id, count: store.increment().count }),
  });
}
