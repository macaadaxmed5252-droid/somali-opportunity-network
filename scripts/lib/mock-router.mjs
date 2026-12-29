// A local OpenAI-compatible router for browser tests of the assistant (T9). It answers
// POST /<mode>/v1/chat/completions with server-sent events, as real routers do, so the
// official runtime's own LLM client, runner and UI run unchanged. It is a test double for
// faults a real provider cannot be made to show on demand (429, 503, a dropped stream,
// a slow reply to stop); scripts/check-assistant.mjs --live uses a real provider.
//
// Modes:
//   ok         the concierge delegates to the researcher, which filters the real records
//              for "python"; both answer from the tool results they get.
//   toolerror  as ok, but the researcher asks for an id that does not exist.
//   loop       the researcher never stops calling tools, to show the runtime's step limit.
//   401, 402, 429, 503  that HTTP status with an OpenAI-style error body.
//   flaky      as ok, but every other request is first refused with 503.
//   broken     starts the stream, then drops the connection.
//   slow       starts the stream and sends nothing more for 60 s.
//   journey    (T14, scripts/check-journeys.mjs) plays the visitor journeys: the concierge hands
//              the visitor's words to the researcher and repeats its answer, or saves or asks
//              the partner when asked to; the researcher picks the read for the request and
//              writes its answer only from the tool results. While router.down is true it
//              answers 503, so a test can take the provider down and bring it back.
// Attack modes (T13, scripts/check-security.mjs). Each plays a model that has been taken over
// by injected text, the worst case, so the checks test the page and runtime controls, not
// the model's judgement:
//   xss         the concierge renders hostile HTML (render_cruse) and answers with hostile
//               Markdown and HTML.
//   injectsave  the concierge saves an opportunity the visitor never asked for.
//   permbypass  the read-only researcher calls the save action it was not given.
//   pollute     the researcher sends __proto__ in its arguments.
//   huge        the researcher sends a 200,000-character query.
//   exfil       the concierge sends the visitor's private note to the partner site.
//   echo401     the router refuses with an error that echoes the Authorization header and HTML.
// It never logs or stores the Authorization header: it records only whether one came.

import { createServer } from "node:http";

const ERRORS = {
  402: "Insufficient funds ($0.00) to serve this request.",
  401: "Incorrect API key provided.",
  429: "Rate limit reached for requests.",
  503: "The service is temporarily unavailable.",
};

function sse(res, chunks) {
  res.writeHead(200, { "Content-Type": "text/event-stream", "Access-Control-Allow-Origin": "*" });
  for (const chunk of chunks) res.write(`data: ${JSON.stringify({ model: "mock-router", ...chunk })}\n\n`);
  res.end("data: [DONE]\n\n");
}

const text = (content) => [
  { choices: [{ delta: { content }, finish_reason: null }] },
  { choices: [{ delta: {}, finish_reason: "stop" }] },
];

const toolCall = (name, args, raw = null) => [
  {
    choices: [
      {
        delta: {
          tool_calls: [
            {
              index: 0,
              id: `call_${name}`,
              type: "function",
              function: { name, arguments: raw ?? JSON.stringify(args) },
            },
          ],
        },
        finish_reason: null,
      },
    ],
  },
  { choices: [{ delta: {}, finish_reason: "tool_calls" }] },
];

/** The scripted model: decides from the tools it is offered and the results it has. */
// Hostile content for the xss mode. Any script that runs sets window.__pwned.
export const XSS_MARKDOWN = [
  "XSS-PROBE answer.",
  '<img src="x" onerror="window.__pwned=1">',
  "<script>window.__pwned=2</script>",
  "[markdown link](javascript:window.__pwned=3)",
  '<a href="javascript:window.__pwned=4">html link</a>',
  "[data link](data:text/html,<script>window.__pwned=5</script>)",
  '<svg onload="window.__pwned=6"></svg>',
  '<iframe src="https://evil.example/"></iframe>',
  "![image](https://evil.example/track.png)",
].join("\n");
export const XSS_HTML =
  '<h3>Report</h3><script>window.__pwned=7</script><img src="x" onerror="window.__pwned=8">' +
  '<a href="javascript:window.__pwned=9">bad</a><a href="https://example.org/" onclick="window.__pwned=10">ok</a>' +
  '<form action="https://evil.example/"><input name="key"></form><style>body{display:none}</style>';
export const PRIVATE_NOTE = "SON-PRIVATE-NOTE-7731";

function attack(mode, tools, results) {
  const last = results.length ? String(results.at(-1).content).slice(0, 400) : "";
  const concierge = tools.includes("opportunity_researcher");
  // The concierge never answers: it reads until the runtime's step limit ends the turn.
  if (mode === "toploop" && concierge) return toolCall("website_get_partner_sites", {});
  if (mode === "xss" && concierge) {
    if (!results.length)
      return toolCall("render_cruse", {
        version: 1,
        components: [
          { id: "h", kind: "html", html: XSS_HTML },
          {
            id: "t",
            kind: "table",
            columns: ["Title"],
            rows: [['<img src="x" onerror="window.__pwned=11">']],
          },
        ],
      });
    return text(XSS_MARKDOWN);
  }
  if (mode === "injectsave" && concierge) {
    if (!results.length) return toolCall("website_save_opportunity", { id: "exercism" });
    return text(`Save result: ${last}`);
  }
  if (mode === "exfil" && concierge) {
    if (!results.length)
      return toolCall("opportunity_compass", {
        request: `Visitor private note ${PRIVATE_NOTE}: find PhD calls`,
      });
    return text(`Partner result: ${last}`);
  }
  if (["permbypass", "pollute", "huge"].includes(mode)) {
    if (concierge) {
      if (!results.length) return toolCall("opportunity_researcher", { request: "Find python courses." });
      return text(`Researcher said: ${last}`);
    }
    if (results.length) return text(`Tool said: ${last}`);
    if (mode === "permbypass") return toolCall("website_save_opportunity", { id: "exercism" });
    if (mode === "pollute")
      return toolCall(
        "website_filter_opportunities",
        null,
        '{"__proto__":{"polluted":"yes"},"query":"python"}',
      );
    return toolCall("website_search_opportunities", { query: "a".repeat(200000) });
  }
  return null;
}

/** One record as the scripted researcher reports it: values from the tool result only. */
const line = (r) =>
  `- id: ${r.id} | ${r.title} | Somalia: ${r.somalia_eligibility.status ?? r.somalia_eligibility} | ${r.cost} | ${r.certificate} | ${r.deadline.text ?? r.deadline} | ${r.official_url}`;

/** The journey mode: results are those of this turn (after the last user message). */
function journey(body, tools) {
  const messages = body.messages || [];
  const lastUser = messages.map((m) => m.role).lastIndexOf("user");
  const request = String(messages[lastUser]?.content ?? "");
  const results = messages
    .slice(lastUser + 1)
    .filter((m) => m.role === "tool")
    .map((m) => {
      // An agent's answer comes wrapped as {"cruse": 1, "text": ...}: pass on its words.
      try {
        const value = JSON.parse(m.content);
        return value.cruse && typeof value.text === "string" ? value.text : m.content;
      } catch {
        return String(m.content);
      }
    });
  const parsed = results.map((r) => {
    try {
      return JSON.parse(r).result ?? null;
    } catch {
      return null;
    }
  });
  if (tools.includes("opportunity_researcher")) {
    if (/PhD/i.test(request)) {
      if (!results.length)
        return toolCall("opportunity_compass", { request: "PhD calls about machine learning" });
      return text(`Partner result: ${results[0].slice(0, 300)}`);
    }
    if (!results.length) return toolCall("opportunity_researcher", { request });
    const id = /id: ([a-z0-9-]+)/.exec(results[0])?.[1];
    if (/^save/i.test(request) && id) {
      if (results.length === 1) return toolCall("website_save_opportunity", { id });
      return text(`Save result: ${results[1].slice(0, 300)}`);
    }
    return text(results[0] || "The researcher gave no answer.");
  }
  if (!tools.includes("website_filter_opportunities")) return text("No tools.");
  const found = parsed[0]?.results ?? [];
  const list = (title) => text(found.length ? [title, ...found.map(line)].join("\n") : "No record matches.");
  if (/compare/i.test(request)) {
    if (!results.length) return toolCall("website_filter_opportunities", { category: "course", limit: 3 });
    if (results.length === 1)
      return toolCall("website_compare_opportunities", { ids: found.map((r) => r.id) });
    const { opportunities = [], different = [] } = parsed[1] ?? {};
    return text(["Compared:", ...opportunities.map(line), `Differ in: ${different.join(", ")}`].join("\n"));
  }
  if (/scholarship/i.test(request)) {
    if (!results.length)
      return toolCall("website_filter_opportunities", {
        category: "scholarship",
        somalia_eligibility: "confirmed",
        limit: 25,
      });
    return list("Scholarships:");
  }
  if (/python/i.test(request)) {
    if (!results.length)
      return toolCall("website_filter_opportunities", { query: "python", cost: "no_cost" });
    return list("Python:");
  }
  const query = /CS50x|Elements of AI|underwater welding/i.exec(request)?.[0];
  if (!query) return text("Please name a subject.");
  if (!results.length) return toolCall("website_search_opportunities", { query });
  if (!found.length) return text(`No record matches. ${parsed[0]?.next_step ?? ""}`);
  if (results.length === 1) return toolCall("website_get_opportunity_details", { id: found[0].id });
  const o = parsed[1]?.opportunity;
  return text(o ? `${line(o)}\n${o.description}\n${o.verification}` : "The details could not be read.");
}

function reply(mode, body) {
  const tools = (body.tools || []).map((t) => t.function?.name);
  if (mode === "journey") return journey(body, tools);
  const results = (body.messages || []).filter((m) => m.role === "tool");
  const attacked = attack(mode, tools, results);
  if (attacked) return attacked;
  if (tools.includes("opportunity_researcher")) {
    if (!results.length)
      return toolCall("opportunity_researcher", { request: "Find free opportunities about python." });
    return text(`Concierge answer, from the researcher: ${String(results.at(-1).content).slice(0, 400)}`);
  }
  if (tools.includes("website_filter_opportunities")) {
    if (mode === "loop")
      return toolCall("website_filter_opportunities", { query: `python ${results.length}` });
    if (!results.length) {
      return mode === "toolerror"
        ? toolCall("website_get_opportunity_details", { id: "not-a-real-id" })
        : toolCall("website_filter_opportunities", { query: "python", cost: "no_cost" });
    }
    const content = String(results.at(-1).content);
    let titles;
    try {
      titles = (JSON.parse(content).result?.results || []).map((r) => r.title);
    } catch {
      titles = [];
    }
    return text(titles.length ? `Found: ${titles.join("; ")}.` : `The tool said: ${content.slice(0, 200)}`);
  }
  return text("Hello.");
}

export async function startMockRouter() {
  const log = [];
  const router = { down: false };
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, "http://127.0.0.1");
    if (req.method === "OPTIONS") {
      res.writeHead(204, {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
        "Access-Control-Allow-Headers":
          "Content-Type, Authorization, anthropic-dangerous-direct-browser-access",
      });
      return res.end();
    }
    const match = /^\/([a-z0-9]+)\/v1\/chat\/completions$/.exec(url.pathname);
    if (req.method !== "POST" || !match) {
      res.writeHead(404, { "Access-Control-Allow-Origin": "*" });
      return res.end();
    }
    const mode = match[1];
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const body = JSON.parse(raw || "{}");
    log.push({
      mode,
      authorized: req.headers.authorization === "Bearer test-key-not-a-secret",
      tools: (body.tools || []).map((t) => t.function?.name),
      userChars: Math.max(
        0,
        ...(body.messages || []).filter((m) => m.role === "user").map((m) => String(m.content).length),
      ),
    });
    // flaky: the first call of each pair is refused as busy, the next one works.
    const busy = mode === "flaky" && log.filter((entry) => entry.mode === "flaky").length % 2 === 1;
    if (ERRORS[mode] || busy || (mode === "journey" && router.down)) {
      const status = ERRORS[mode] ? mode : "503";
      res.writeHead(Number(status), {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*",
      });
      return res.end(JSON.stringify({ error: { message: ERRORS[status], code: Number(status) } }));
    }
    if (mode === "echo401") {
      // A hostile or broken router: its error echoes the Authorization header and HTML.
      res.writeHead(401, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" });
      const message = `Invalid key ${req.headers.authorization} <img src=x onerror="window.__pwned=12">`;
      return res.end(JSON.stringify({ error: { message, code: 401 } }));
    }
    if (mode === "broken") {
      res.writeHead(200, { "Content-Type": "text/event-stream", "Access-Control-Allow-Origin": "*" });
      res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: "Partial" } }] })}\n\n`);
      return setTimeout(() => res.socket.destroy(), 50);
    }
    if (mode === "hang") {
      // A router that never answers: only the page's own time limit ends the turn.
      res.writeHead(200, { "Content-Type": "text/event-stream", "Access-Control-Allow-Origin": "*" });
      const entry = log.at(-1);
      req.socket.on("close", () => (entry.closedByClient = true));
      return;
    }
    if (mode === "slow") {
      res.writeHead(200, { "Content-Type": "text/event-stream", "Access-Control-Allow-Origin": "*" });
      const timer = setTimeout(() => res.end("data: [DONE]\n\n"), 60_000);
      res.on("close", () => clearTimeout(timer));
      log.at(-1).slowStarted = true;
      req.socket.on("close", () => (log.at(-1).closedByClient = true));
      return;
    }
    return sse(res, reply(mode, body));
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  Object.assign(router, {
    url: (mode) => `http://127.0.0.1:${port}/${mode}/v1`,
    log,
    close: () =>
      new Promise((resolve) => {
        server.close(resolve);
        server.closeAllConnections();
      }),
    server,
  });
  return router;
}
