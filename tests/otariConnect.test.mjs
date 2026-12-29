import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { OtariConnect } from "../public/runtime/otari-connect.js";

// Otari moved its sign-in from otari.ai to its API host in December 2026, and the button of an
// older runtime opened a 404. The manifest names the same API host, so the two must agree.
test("Connect with Otari signs in on the API host the manifest names", () => {
  const manifest = JSON.parse(readFileSync(new URL("../public/agent-manifest.json", import.meta.url)));
  const host = new URL(manifest.llm_router.byok_router).host;
  assert.equal(new URL(OtariConnect.AUTHORIZE_URL).host, host);
  assert.equal(new URL(OtariConnect.TOKEN_URL).host, host);
});
