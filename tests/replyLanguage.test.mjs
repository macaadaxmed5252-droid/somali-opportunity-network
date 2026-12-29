import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { replyLanguage, withReplyLanguage } from "../public/core/reply-language.js";

test("tells Somali and English apart, and says nothing when unsure", () => {
  for (const text of [
    "Compare three free courses for me",
    "Fully funded scholarships I can apply for from Somalia?",
    "Which of them is a loan?",
    "What about Türkiye?",
  ])
    assert.equal(replyLanguage(text), "English", text);
  for (const text of [
    "Deeqda Türkiye iyo IsDB ee bachelor-ka ma deyn baa, goormayse xirmaysaa?",
    "Ma jiraan koorsooyin Python ah oo bilaash ah oo aan Soomaaliya ka qaadan karo?",
    "Deynta",
    "haa",
  ])
    assert.equal(replyLanguage(text), "Somali", text);
  for (const text of ["", "Chevening", "Bonjour les amis", null]) assert.equal(replyLanguage(text), null);
});

test("the sentence goes only into the system message, and the input is not changed", () => {
  const messages = [
    { role: "system", content: "Rules." },
    { role: "user", content: "Hi" },
  ];
  const next = withReplyLanguage(messages, "English");
  assert.match(next[0].content, /^Rules\.\n\n.*in English/);
  assert.deepEqual(next[1], messages[1]);
  assert.equal(messages[0].content, "Rules.");
  assert.equal(withReplyLanguage(messages, null), messages);
});

test("site.js recognises the front agent by the words its instructions start with", () => {
  const site = readFileSync(new URL("../public/site.js", import.meta.url), "utf8");
  const start = /const FRONT_AGENT = "([^"]+)"/.exec(site)[1];
  const network = JSON.parse(
    readFileSync(new URL("../public/somali_opportunity_network.network.json", import.meta.url)),
  );
  const matching = network.tools.filter((t) =>
    t.instructions
      ?.replace(
        "{site_name}",
        network.commondefs?.replacement_strings?.site_name ?? "Somali Opportunity Network",
      )
      .trimStart()
      .startsWith(start),
  );
  assert.deepEqual(
    matching.map((t) => t.name),
    ["opportunity_concierge"],
  );
});
