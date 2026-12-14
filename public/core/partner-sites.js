// The partner sites this site's assistant may ask: agent networks on other origins, run by
// other teams (T12, docs/PEER_INTEROPERABILITY.md). One list for the page, which shows each
// partner's origin and network, and for the website_get_partner_sites read action.
//
// Each entry must match the network file: network_url is in the concierge's tools and in
// link_labels, and its origin is in agent-manifest.json allowed_peers. The unit tests check
// this. Add a partner only after the official check_partner.mjs passes for it.

export const PARTNER_SITES = Object.freeze([
  Object.freeze({
    name: "Opportunity Compass",
    page_url: "https://opportunity-compass.github.io/",
    origin: "https://opportunity-compass.github.io",
    network_url: "https://opportunity-compass.github.io/opportunity_compass",
    tool_name: "opportunity_compass",
    run_by: "Another team in the Open Agentic Web challenge, not this site.",
    answers:
      "PhD positions and other research calls that its crawler found on university sites, searched by topic. Its bridge shares one read with every site: search_found_calls.",
    receives:
      "Only the short request the assistant writes, which the visitor sees on the consent card first. Never this chat, saved opportunities or the AI key.",
    cannot: "Change anything on this site. It shares no write with this site.",
  }),
]);
