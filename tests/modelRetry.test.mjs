// Tests for the automatic retries (public/core/model-retry.js), alone and around the official
// runtime's own model client with Google's error shape.
import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import {
  callWithRetry,
  classify,
  forgetBusy,
  modelsFor,
  newBudget,
  pause,
  RETRY,
  watchFirstReply,
} from "../public/core/model-retry.js";

const GOOGLE = "https://generativelanguage.googleapis.com/v1beta/openai";
const FLASH = "models/gemini-3.8-flash";
const LITE = "models/gemini-3.5-flash-lite";
const OLDER = "models/gemini-3.1-flash-lite";
beforeEach(forgetBusy);
const httpError = (status, body = "") =>
  Object.assign(new Error(`HTTP ${status}`), { code: "LLM_HTTP_ERROR", status, body });

/** Run one call against a list of outcomes: an error to throw, or a value to return. */
async function run(outcomes, options = {}) {
  const used = [];
  const waits = [];
  const notes = [];
  const outcome = await callWithRetry({
    call: async (model) => {
      used.push(model);
      const next = outcomes.shift();
      if (next instanceof Error) throw next;
      return next;
    },
    model: FLASH,
    baseUrl: GOOGLE,
    budget: newBudget(),
    wait: async (ms) => waits.push(ms),
    random: () => 1,
    onRetry: (note) => notes.push(note.backup),
    ...options,
  }).then(
    (value) => ({ value }),
    (error) => ({ error }),
  );
  return { ...outcome, used, waits, notes };
}

test("a working call is made once, on the chosen model", async () => {
  const r = await run(["answer"]);
  assert.deepEqual([r.value, r.used, r.waits], ["answer", [FLASH], []]);
});

test("503: the backup answers at once, and stays for the rest of the question", async () => {
  const budget = newBudget();
  const first = await run([httpError(503), "answer"], { budget });
  assert.deepEqual(
    [first.value, first.used, first.waits, first.notes],
    ["answer", [FLASH, LITE], [], [LITE]],
  );
  assert.equal(budget.backup, LITE);
  forgetBusy();
  assert.deepEqual((await run(["more"], { budget })).used, [LITE]);
});

test("a model that was busy is skipped by the next question, then tried again later", async () => {
  await run([httpError(503), "answer"]);
  assert.deepEqual((await run(["answer"])).used, [LITE]);
  const later = Date.now() + RETRY.busyMs + 1000;
  const r = await run(["answer"], { now: () => later, budget: newBudget(later) });
  assert.deepEqual(r.used, [FLASH]);
});

test("everything busy: four calls at most, and the message names every model", async () => {
  const errors = [1, 2, 3, 4, 5].map((n) => httpError(503, `busy ${n}`));
  const r = await run([...errors]);
  assert.equal(r.error, errors[0]);
  assert.deepEqual(r.used, [FLASH, LITE, OLDER, OLDER]);
  assert.match(
    r.error.message,
    /Models tried: gemini-3.8-flash \(HTTP 503\), gemini-3.5-flash-lite \(HTTP 503\)/,
  );
  assert.equal((await run(["answer"])).used[0], FLASH, "with every model busy, the chosen one is tried");
});

test("a backup that is missing or refused does not stop the next one", async () => {
  assert.deepEqual((await run([httpError(503), httpError(404), "answer"])).used, [FLASH, LITE, OLDER]);
});

test("a provider without a backup gets one more try after a short wait", async () => {
  const other = { baseUrl: "https://router.example.net/v1", model: "m" };
  const r = await run([httpError(503), "answer"], other);
  assert.deepEqual([r.value, r.used, r.waits, r.notes], ["answer", ["m", "m"], [1000], [null]]);
  assert.equal((await run([httpError(503), httpError(503), "never"], other)).error.status, 503);
  assert.deepEqual(modelsFor("not a url", "m"), ["m"]);
  assert.deepEqual(modelsFor(GOOGLE, "gemini-3.5-flash-lite"), ["gemini-3.5-flash-lite", OLDER]);
});

test("a wrong key, a bad request and a lost connection are not retried", async () => {
  for (const error of [httpError(400), httpError(401), httpError(403), httpError(404), new TypeError("x")]) {
    const r = await run([error, "never"]);
    assert.deepEqual([r.error, r.used.length], [error, 1]);
  }
});

test("429: a short limit is waited for, a used-up day goes to the backup, billing stops", async () => {
  const minute = httpError(429, '[{"error":{"details":[{"quotaId":"PerMinute"},{"retryDelay":"7s"}]}}]');
  const other = { baseUrl: "https://router.example.net/v1", model: "m" };
  assert.deepEqual((await run([minute, "answer"], other)).waits, [7000]);
  const day = httpError(
    429,
    '[{"error":{"details":[{"quotaId":"GenerateRequestsPerDayPerProjectPerModel-FreeTier"},{"retryDelay":"34s"}]}}]',
  );
  const daily = await run([day, "answer"]);
  assert.deepEqual([daily.used, daily.waits], [[FLASH, LITE], []]);
  assert.equal(classify(httpError(429, '{"retryDelay":"58s"}')).retry, false);
  assert.equal((await run([httpError(429, '{"code":"insufficient_quota"}'), "never"])).used.length, 1);
});

test("one question's budget caps the retries and leaves time for an answer", async () => {
  const spent = { ...newBudget(), retries: RETRY.turnRetries };
  assert.equal((await run([httpError(503), "never"], { budget: spent })).used.length, 1);
  const late = newBudget(0);
  const r = await run([httpError(503), "never"], { budget: late, now: () => 80000 });
  assert.equal(r.used.length, 1);
});

test("Stop ends the wait at once", async () => {
  const controller = new AbortController();
  const waiting = pause(60000, controller.signal);
  controller.abort(new DOMException("Stopped by you.", "AbortError"));
  await assert.rejects(waiting, /Stopped by you/);
  const r = await run([httpError(503), "never"], { signal: controller.signal });
  assert.equal(r.used.length, 1);
});

test("with the runtime's own client and Google's reply, the answer comes from the backup", async (t) => {
  const { LlmClient } = await import("../public/runtime/llm.js");
  const sent = [];
  t.mock.method(globalThis, "fetch", async (url, init) => {
    const { model } = JSON.parse(init.body);
    sent.push([new URL(url).host, model]);
    if (model === FLASH)
      return new Response(
        '[{"error":{"code":503,"message":"This model is currently experiencing high demand.","status":"UNAVAILABLE"}}]',
        { status: 503 },
      );
    return new Response('data: {"choices":[{"delta":{"content":"Chevening"},"finish_reason":"stop"}]}\n\n');
  });
  const client = new LlmClient({ baseUrl: GOOGLE, apiKey: "test-key-not-a-secret" });
  const result = await callWithRetry({
    call: (model) => client.chat({ model, messages: [{ role: "user", content: "Hi" }] }),
    model: FLASH,
    baseUrl: client.baseUrl,
    budget: newBudget(),
    wait: async () => {},
  });
  assert.equal(result.content, "Chevening");
  const host = "generativelanguage.googleapis.com";
  assert.deepEqual(sent, [
    [host, FLASH],
    [host, LITE],
  ]);
});

/** A provider whose chosen model behaves as `flash` says; the backup answers in two pieces. */
async function slowProvider(t, flash) {
  const { LlmClient } = await import("../public/runtime/llm.js");
  const encode = (text) => new TextEncoder().encode(text);
  const piece = (text) => encode(`data: {"choices":[{"delta":{"content":"${text}"}}]}\n\n`);
  const real = globalThis.fetch;
  t.after(() => (globalThis.fetch = real));
  const sent = [];
  const ended = (signal) =>
    new Promise((_, reject) => signal.addEventListener("abort", () => reject(signal.reason)));
  globalThis.fetch = watchFirstReply(async (url, { body, signal }) => {
    const { model } = JSON.parse(body);
    sent.push(model);
    if (model === FLASH && flash === "no headers") return ended(signal);
    return new Response(
      new ReadableStream({
        async start(controller) {
          if (model === FLASH && flash === "no data")
            return ended(signal).catch((error) => controller.error(error));
          controller.enqueue(piece("Chev"));
          await new Promise((resolve) => setTimeout(resolve, 120)); // longer than the limit below
          controller.enqueue(piece("ening"));
          controller.close();
        },
      }),
    );
  });
  const client = new LlmClient({ baseUrl: GOOGLE, apiKey: "test-key-not-a-secret" });
  const result = await callWithRetry({
    call: (model, signal) => client.chat({ model, signal, messages: [{ role: "user", content: "Hi" }] }),
    model: FLASH,
    baseUrl: GOOGLE,
    budget: newBudget(),
    signal: new AbortController().signal,
    firstReplyMs: 50,
  });
  return { sent, content: result.content };
}

test("a model that never starts to answer is left for the backup", async (t) => {
  for (const flash of ["no headers", "no data"]) {
    forgetBusy();
    assert.deepEqual(await slowProvider(t, flash), { sent: [FLASH, LITE], content: "Chevening" }, flash);
  }
});

test("an answer that has started is never cut off by the time limit", async (t) => {
  assert.deepEqual(await slowProvider(t, "works"), { sent: [FLASH], content: "Chevening" });
});
