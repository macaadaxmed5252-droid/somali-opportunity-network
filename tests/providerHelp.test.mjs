import { test } from "node:test";
import assert from "node:assert/strict";
import { ProviderHttpError } from "../public/runtime/provider-http-error.js";
import { explainProviderError, isFinal, providerProblem } from "../public/core/provider-help.js";

const reply = (status, text = "") => ProviderHttpError.fromReply(status, text, "https://api.example.com/v1");

test("names the cause of a refusal", () => {
  for (const [status, text, problem] of [
    [402, "Insufficient funds ($0.00) to serve this request.", "money"],
    [429, '{"error":{"code":"insufficient_quota"}}', "money"],
    [401, "", "key"],
    [400, '{"error":{"message":"API key not valid. Please pass a valid API key."}}', "key"],
    [404, "", "model"],
    [429, "", "limit"],
    [503, "", "busy"],
    [400, "", "other"],
  ])
    assert.equal(providerProblem(reply(status, text)), problem, `${status} ${text}`);
  assert.equal(providerProblem(new Error("a fault on the page")), null);
  assert.equal(providerProblem(new DOMException("Stopped", "AbortError")), null);
});

test("says what happened and what to do, in the visitor's language, and keeps the status", () => {
  const english = explainProviderError(reply(402), { language: "English", host: "api.example.com" });
  assert.match(english.message, /no credit left.*Google Gemini.*\(HTTP 402, api\.example\.com\)$/);
  assert.equal(english.status, 402);
  const somali = explainProviderError(reply(402), { language: "Somali", host: "api.example.com" });
  assert.match(somali.message, /lacagi kuma harin.*HTTP 402/);
  assert.match(explainProviderError(reply(500), { demo: true }).message, /^The demo could not answer/);
});

test("explains once, keeps the models tried, and leaves other errors alone", () => {
  const error = reply(503);
  error.message += " Models tried: a (HTTP 503), b (HTTP 503).";
  const once = explainProviderError(error, { language: "English" }).message;
  assert.match(once, /Models tried: a \(HTTP 503\), b \(HTTP 503\)\./);
  assert.equal(explainProviderError(error, { language: "Somali" }).message, once);
  assert.equal(explainProviderError(new Error("x"), {}).message, "x");
});

test("only a missing credit or a refused key ends the whole question", () => {
  assert.deepEqual(
    [402, 401, 429, 503].map((s) => isFinal(reply(s))),
    [true, true, false, false],
  );
});
