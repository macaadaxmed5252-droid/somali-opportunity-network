// The reads this site shares with other agent sites, through its action bridge
// (agentify-website, references/linking.md "Share reads"). The build names this file in
// bridge/agent-manifest.json. When another site's assistant calls this network, the bridge
// loads it in a hidden frame on this site's origin, which has no page.
//
// Only the four catalogue reads are shared. They return the same verified, public records
// every visitor sees on the Opportunities pages, so the owner chose "*" (every site) for
// them (2026-12-23). Nothing that belongs to one visitor is shared: not the saved list
// (the "saved" fields are removed), not the readiness profile (check_my_readiness) and no
// write (save_opportunity).
//
// The definitions and their code are the page's own (site-actions.js), so the rules, the
// argument checks and the network's instructions are the same on both sides. site-actions.js
// and the modules it imports read or change no page when they load.
import { actionDefinitions, registerActions as registerPageActions } from "../site-actions.js";

class BridgeActions {
  /** The page actions shared, by name. All are effect "read" and change nothing. */
  static SHARED = [
    "search_opportunities",
    "filter_opportunities",
    "get_opportunity_details",
    "compare_opportunities",
  ];

  /** Every site on the web: these reads return only what the public pages show. */
  static EVERY_SITE = ["*"];

  /**
   * Register the shared reads, with the catalogue's real ids as their id enums.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static async registerActions(actions) {
    const ids = await BridgeActions.loadIds();
    for (const definition of actionDefinitions(ids)) {
      if (BridgeActions.SHARED.includes(definition.name)) {
        actions.register(BridgeActions.share(definition));
      }
    }
  }

  /**
   * Load the catalogue the way the page does and return its ids. The page's own
   * registerActions loads the store; registering into a throwaway registry reuses that.
   *
   * :return: A promise of the verified opportunity ids.
   */
  static async loadIds() {
    let ids = [];
    await registerPageActions({
      register(definition) {
        if (definition.name === "get_opportunity_details") {
          ids = definition.inputSchema.properties.id.enum;
        }
      },
    });
    return ids;
  }

  /**
   * The page's definition, shared through the bridge without the visitor's saved state.
   *
   * :param definition: A page action definition from actionDefinitions.
   * :return: The bridge definition.
   */
  static share(definition) {
    return {
      ...definition,
      description: definition.description.replace(" and whether the visitor saved it", ""),
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      outputSchema: BridgeActions.withoutSaved(definition.outputSchema),
      execute: async (args) => BridgeActions.withoutSaved(await definition.execute(args)),
    };
  }

  /**
   * A copy of a result or schema with every "saved" and "saved_count" field removed, also
   * from "required" lists.
   *
   * :param value: A result or a JSON schema.
   * :return: The copy.
   */
  static withoutSaved(value) {
    if (Array.isArray(value)) return value.map(BridgeActions.withoutSaved);
    if (!value || typeof value !== "object") return value;
    const out = {};
    for (const [key, item] of Object.entries(value)) {
      if (key === "saved" || key === "saved_count") continue;
      if (key === "required" && Array.isArray(item)) {
        out.required = item.filter((name) => name !== "saved" && name !== "saved_count");
      } else {
        out[key] = BridgeActions.withoutSaved(item);
      }
    }
    return out;
  }
}

// The bridge calls the module's registerActions export.
export const registerActions = BridgeActions.registerActions;
export const SHARED_ACTIONS = BridgeActions.SHARED;
export const withoutSaved = BridgeActions.withoutSaved;
