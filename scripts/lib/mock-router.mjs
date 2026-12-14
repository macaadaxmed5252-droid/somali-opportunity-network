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
//   401, 429, 503  that HTTP status with an OpenAI-style error body.
//   broken     starts the stream, then drops the connection.
//   slow       starts the stream and sends nothing more for 60 s.
// It never logs or stores the Authorization header: it records only whether one came.

import { createServer } from "node:http";

const ERRORS = {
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

const toolCall = (name, args) => [
  {
    choices: [
      {
        delta: {
          tool_calls: [
            {
              index: 0,
              id: `call_${name}`,
              type: "function",
              function: { name, arguments: JSON.stringify(args) },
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
function reply(mode, body) {
  const tools = (body.tools || []).map((t) => t.function?.name);
  const results = (body.messages || []).filter((m) => m.role === "tool");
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
    });
    if (ERRORS[mode]) {
      res.writeHead(Number(mode), { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" });
      return res.end(JSON.stringify({ error: { message: ERRORS[mode], code: Number(mode) } }));
    }
    if (mode === "broken") {
      res.writeHead(200, { "Content-Type": "text/event-stream", "Access-Control-Allow-Origin": "*" });
      res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: "Partial" } }] })}\n\n`);
      return setTimeout(() => res.socket.destroy(), 50);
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
  return {
    url: (mode) => `http://127.0.0.1:${port}/${mode}/v1`,
    log,
    close: () => new Promise((resolve) => server.close(resolve)),
    server,
  };
}
