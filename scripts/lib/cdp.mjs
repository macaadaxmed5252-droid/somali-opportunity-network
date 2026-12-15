// Minimal headless-Chrome driver over the DevTools protocol (no dependencies), shared by the
// browser test scripts. Records console errors/warnings, exceptions, failed requests and
// HTTP errors in `problems` unless `quiet` is set.

import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function launch({ args = [] } = {}) {
  const chromePath = process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe";
  const port = 9800 + Math.floor(Math.random() * 150);
  const chrome = spawn(
    chromePath,
    [
      "--headless=new",
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${mkdtempSync(join(tmpdir(), "cdp-"))}`,
      "--no-first-run",
      // A clean browser: extensions installed for this computer load even in a new profile,
      // and one broke the partner bridge handshake in T13 (docs/SECURITY_TEST_RESULTS.md).
      "--disable-extensions",
      ...args,
      "about:blank",
    ],
    { stdio: "ignore" },
  );
  let target;
  for (let i = 0; i < 60 && !target; i++) {
    try {
      target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === "page");
    } catch {
      await sleep(200);
    }
  }
  if (!target) throw new Error("Chrome did not start");
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener("open", r, { once: true }));

  let seq = 0;
  const pending = new Map();
  const listeners = new Set();
  const page = { problems: [], quiet: false, requests: [], contexts: [] };
  ws.addEventListener("message", (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) return (pending.get(msg.id)(msg), pending.delete(msg.id));
    for (const l of [...listeners]) l(msg);
    if (msg.method === "Network.requestWillBeSent") page.requests.push(msg.params.request.url);
    const p = msg.params;
    if (msg.method === "Runtime.executionContextCreated") page.contexts.push(p.context);
    if (msg.method === "Runtime.executionContextDestroyed")
      page.contexts = page.contexts.filter((c) => c.id !== p.executionContextId);
    if (msg.method === "Runtime.executionContextsCleared") page.contexts = [];
    if (page.quiet) return;
    if (msg.method === "Runtime.exceptionThrown")
      page.problems.push(`exception: ${p.exceptionDetails.exception?.description}`);
    if (msg.method === "Runtime.consoleAPICalled" && ["error", "warning"].includes(p.type))
      page.problems.push(`console.${p.type}: ${p.args.map((a) => a.value ?? a.description).join(" ")}`);
    if (msg.method === "Log.entryAdded" && ["error", "warning"].includes(p.entry.level))
      page.problems.push(`log.${p.entry.level}: ${p.entry.text}`);
    if (msg.method === "Network.loadingFailed" && !p.canceled)
      page.problems.push(`request failed: ${p.errorText}`);
    if (msg.method === "Network.responseReceived" && p.response.status >= 400)
      page.problems.push(`HTTP ${p.response.status} ${p.response.url}`);
  });

  page.send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = ++seq;
      pending.set(id, (m) =>
        m.error ? reject(new Error(`${method}: ${m.error.message}`)) : resolve(m.result),
      );
      ws.send(JSON.stringify({ id, method, params }));
    });
  page.evaluate = async (expression) => {
    const r = await page.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails)
      throw new Error(
        `${r.exceptionDetails.exception?.description || "evaluate failed"}\n  in: ${expression.slice(0, 200)}`,
      );
    return r.result.value;
  };
  // Evaluates in a child frame's main world through DevTools, as page.evaluate does for the
  // page. DevTools evaluation is not script on the page, so the page's CSP does not apply.
  page.evaluateInFrame = async (urlPart, expression) => {
    const { frameTree } = await page.send("Page.getFrameTree");
    const frame = (frameTree.childFrames || []).find((c) => c.frame.url.includes(urlPart))?.frame;
    if (!frame) throw new Error(`No child frame with ${urlPart}`);
    const contexts = page.contexts.filter((c) => c.auxData?.frameId === frame.id && c.auxData?.isDefault);
    if (!contexts.length) throw new Error(`No main-world context for frame ${frame.url}`);
    const r = await page.send("Runtime.evaluate", {
      expression,
      contextId: contexts.at(-1).id,
      awaitPromise: true,
      returnByValue: true,
    });
    if (r.exceptionDetails)
      throw new Error(
        `${r.exceptionDetails.exception?.description || "evaluate failed"}\n  in frame: ${expression.slice(0, 200)}`,
      );
    return r.result.value;
  };
  page.waitFor = async (expression, timeout = 8000) => {
    const end = Date.now() + timeout;
    while (Date.now() < end) {
      if (await page.evaluate(expression)) return true;
      await sleep(50);
    }
    return false;
  };
  const nextLoad = () =>
    new Promise((resolve, reject) => {
      const done = (settle, value) => (clearTimeout(timer), listeners.delete(l), settle(value));
      const l = (m) => m.method === "Page.loadEventFired" && done(resolve);
      // Going to another #place on the same page fires no load event, for example.
      const timer = setTimeout(() => done(reject, new Error("No page load within 60 s")), 60000);
      listeners.add(l);
    });
  page.goto = async (url) => {
    const loaded = nextLoad();
    await page.send("Page.navigate", { url });
    await loaded;
  };
  page.reload = async () => {
    const loaded = nextLoad();
    await page.send("Page.reload");
    await loaded;
  };
  page.key = async (key, { shift = false, text } = {}) => {
    const codes = { Enter: 13, Tab: 9, Escape: 27, ArrowRight: 39, ArrowLeft: 37, ArrowDown: 40, " ": 32 };
    const base = {
      key,
      code: key === " " ? "Space" : key,
      windowsVirtualKeyCode: codes[key],
      modifiers: shift ? 8 : 0,
    };
    await page.send("Input.dispatchKeyEvent", {
      type: "keyDown",
      ...base,
      text: text ?? (key === "Enter" ? "\r" : key === " " ? " " : undefined),
    });
    await page.send("Input.dispatchKeyEvent", { type: "keyUp", ...base });
  };
  page.type = (text) => page.send("Input.insertText", { text });
  page.viewport = (width, height, mobile = false) =>
    page.send("Emulation.setDeviceMetricsOverride", {
      width,
      height,
      deviceScaleFactor: mobile ? 2 : 1,
      mobile,
    });
  /** Adds a listener for raw protocol events; returns a function that removes it. */
  page.on = (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };
  /**
   * Answers requests whose URL ends with a given path with fixed content, through the
   * DevTools protocol, so test-only files are never deployed: { path: { type, body, status } }.
   * Calling it again replaces the routes; an empty object turns interception off.
   */
  let removeRoutes = null;
  page.serve = async (routes) => {
    removeRoutes?.();
    removeRoutes = null;
    const entries = Object.entries(routes);
    if (!entries.length) return page.send("Fetch.disable");
    await page.send("Fetch.enable", { patterns: entries.map(([path]) => ({ urlPattern: `*${path}*` })) });
    removeRoutes = page.on((msg) => {
      if (msg.method !== "Fetch.requestPaused") return;
      const path = new URL(msg.params.request.url).pathname;
      const route = entries.find(([p]) => path.endsWith(p));
      if (!route) return page.send("Fetch.continueRequest", { requestId: msg.params.requestId });
      page.send("Fetch.fulfillRequest", {
        requestId: msg.params.requestId,
        responseCode: route[1].status ?? 200,
        responseHeaders: [{ name: "Content-Type", value: route[1].type }],
        body: Buffer.from(route[1].body).toString("base64"),
      });
    });
  };
  /**
   * A public https site that calls the test's model router on 127.0.0.1 needs the visitor's
   * Local Network Access permission (Chrome asks; headless Chrome says no). This grants it for
   * `base`, as a visitor who clicks Allow, when `base` is not itself on this computer (T15).
   */
  page.allowLocalNetwork = async (base) => {
    const { origin, hostname } = new URL(base);
    if (["localhost", "127.0.0.1", "[::1]"].includes(hostname)) return;
    for (const name of ["localNetworkAccess", "localNetwork", "loopbackNetwork"])
      await page.send("Browser.grantPermissions", { permissions: [name], origin }).catch(() => {});
  };
  page.close = () => {
    ws.close();
    chrome.kill();
  };

  await page.send("Page.enable");
  await page.send("Runtime.enable");
  await page.send("Log.enable");
  await page.send("Network.enable");
  return page;
}

/** Collects pass/fail lines and prints a summary. */
export function reporter() {
  const results = [];
  return {
    check(name, ok, detail = "") {
      results.push({ name, ok });
      console.log(`${ok ? "pass" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
    },
    section: (title) => console.log(`\n${title}`),
    finish() {
      const failed = results.filter((r) => !r.ok).length;
      console.log(
        failed
          ? `\nFAILED: ${failed} of ${results.length} checks`
          : `\nOK: all ${results.length} checks passed`,
      );
      return failed ? 1 : 0;
    },
  };
}
