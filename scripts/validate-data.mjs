// Validates public/data/opportunities.json with the publishing rules of the schema:
// every record valid and verified, no duplicate ids, no passed deadline, no verification
// older than the limit. Usage:
//   npm run validate:data                 rules only (offline; used before every commit)
//   npm run validate:data -- --online     also requests every URL in the file (GET, no cookies)
//   npm run validate:data -- --today=YYYY-MM-DD   check as of another day
import { readFileSync } from "node:fs";
import { STALE_AFTER_DAYS, validateDataset } from "../public/core/opportunity-schema.js";

const args = process.argv.slice(2);
const today = args.find((a) => a.startsWith("--today="))?.slice(8) ?? new Date().toISOString().slice(0, 10);
const file = new URL("../public/data/opportunities.json", import.meta.url);

let data;
try {
  data = JSON.parse(readFileSync(file, "utf8"));
} catch (error) {
  console.error(`FAILED: the data file is not valid JSON (${error.message})`);
  process.exit(1);
}

const result = validateDataset(data, { today, publish: true });
console.log(`Checked ${result.count} records as of ${today} (stale after ${STALE_AFTER_DAYS} days).`);
for (const problem of result.errors) console.log(`  - ${problem}`);

let urlFailures = 0;
if (args.includes("--online") && Array.isArray(data.records)) {
  const urls = new Set();
  for (const r of data.records) {
    [r.official_url, r.source_url, r.country_restrictions?.source_url, ...(r.additional_sources ?? [])]
      .filter(Boolean)
      .forEach((u) => urls.add(u));
  }
  console.log(`Requesting ${urls.size} URLs...`);
  for (const url of urls) {
    let status;
    try {
      const response = await fetch(url, {
        redirect: "follow",
        signal: AbortSignal.timeout(20000),
        headers: { "user-agent": "Mozilla/5.0 (data link check)" },
      });
      status = response.status;
      await response.body?.cancel();
    } catch (error) {
      status = error.name === "TimeoutError" ? "timeout" : error.cause?.code || error.message;
    }
    const ok = typeof status === "number" && status < 400;
    if (!ok) urlFailures++;
    console.log(`  ${ok ? "ok  " : "FAIL"} ${status}  ${url}`);
  }
}

if (result.ok && urlFailures === 0) console.log("OK: the dataset passes validation.");
else {
  console.log(`FAILED: ${result.errors.length} rule problem(s), ${urlFailures} unreachable URL(s).`);
  process.exit(1);
}
