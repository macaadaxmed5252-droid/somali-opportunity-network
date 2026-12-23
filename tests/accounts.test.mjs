// Visitor accounts (server/accounts.js): sign-in with Google, sessions, data sync, delete,
// and the security rules. D1 is stood in for by node:sqlite, Google by a fake token endpoint.
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import {
  handleApi,
  hashToken,
  LIMITS,
  MAX_BODY_BYTES,
  MAX_PICTURE_BYTES,
  OAUTH_COOKIE,
  pictureAddress,
  SESSION_COOKIE,
} from "../server/accounts.js";

const ORIGIN = "https://son.example";
const NOW = Date.parse("2026-12-19T12:00:00Z");

/** The parts of the D1 API the server uses, over an in-memory SQLite database. */
function fakeD1() {
  const sqlite = new DatabaseSync(":memory:");
  const statement = (sql, args = []) => ({
    sql,
    args,
    bind: (...next) => statement(sql, next),
    first: async () => sqlite.prepare(sql).get(...args) ?? null,
    all: async () => ({ results: sqlite.prepare(sql).all(...args) }),
    run: async () => sqlite.prepare(sql).run(...args),
  });
  return {
    sqlite,
    prepare: (sql) => statement(sql),
    batch: async (list) => {
      sqlite.exec("BEGIN");
      try {
        const out = list.map((s) => sqlite.prepare(s.sql).run(...s.args));
        sqlite.exec("COMMIT");
        return out;
      } catch (error) {
        sqlite.exec("ROLLBACK");
        throw error;
      }
    },
  };
}

const b64 = (obj) => Buffer.from(JSON.stringify(obj)).toString("base64url");
const idToken = (claims) => `${b64({ alg: "RS256" })}.${b64(claims)}.sig`;

function setup({ claims = {}, tokenStatus = 200, photo = null } = {}) {
  const env = { DB: fakeD1(), GOOGLE_CLIENT_ID: "client-1", GOOGLE_CLIENT_SECRET: "secret-1" };
  const calls = [];
  let nonce = null;
  const fetchImpl = async (url, init) => {
    calls.push({ url, body: new URLSearchParams(init.body ?? "") });
    if (String(url).startsWith("https://lh")) {
      if (!photo) throw new Error("no photo in this test");
      return photo(url);
    }
    const token = idToken({
      iss: "https://accounts.google.com",
      aud: "client-1",
      exp: NOW / 1000 + 3600,
      sub: "1234567890",
      given_name: "Hodan",
      nonce,
      ...claims,
    });
    if (tokenStatus !== 200)
      return new Response(JSON.stringify({ error: "invalid_client" }), { status: tokenStatus });
    return new Response(JSON.stringify({ id_token: token }), { status: tokenStatus });
  };
  const api = (
    method,
    path,
    { cookie, origin = ORIGIN, body, type = "application/json", ip = "1.2.3.4" } = {},
  ) => {
    const headers = { "CF-Connecting-IP": ip };
    if (cookie) headers.Cookie = cookie;
    if (origin) headers.Origin = origin;
    if (body !== undefined) headers["Content-Type"] = type;
    const init = { method, headers };
    if (body !== undefined) init.body = typeof body === "string" ? body : JSON.stringify(body);
    return handleApi(new Request(`${ORIGIN}${path}`, init), env, { fetchImpl, now: () => NOW });
  };
  /** Runs the whole Google round trip and returns the session cookie. */
  const signIn = async (back = "/profile") => {
    const start = await api("GET", `/api/auth/google?return=${encodeURIComponent(back)}`, { origin: null });
    const google = new URL(start.headers.get("Location"));
    nonce = google.searchParams.get("nonce");
    const oauth = start.headers.getSetCookie()[0].split(";")[0];
    const state = google.searchParams.get("state");
    const done = await api("GET", `/api/auth/callback?code=abc&state=${state}`, {
      cookie: oauth,
      origin: null,
    });
    const session = done.headers.getSetCookie().find((c) => c.startsWith(SESSION_COOKIE));
    return { start, google, done, cookie: session?.split(";")[0] };
  };
  return { env, api, signIn, calls };
}

test("settings pasted with spaces or line breaks still work", async () => {
  const { env, signIn } = setup();
  env.GOOGLE_CLIENT_ID = " client-1\n";
  env.GOOGLE_CLIENT_SECRET = "secret-1 ";
  const { google, cookie } = await signIn();
  assert.equal(google.searchParams.get("client_id"), "client-1");
  assert.ok(cookie, "signed in");
});

test("without the database and Google settings, accounts report unavailable and do nothing", async () => {
  const res = await handleApi(new Request(`${ORIGIN}/api/me`), {});
  assert.deepEqual(await res.json(), { ok: true, available: false, signedIn: false });
  const start = await handleApi(new Request(`${ORIGIN}/api/auth/google`), { DB: fakeD1() });
  assert.equal(start.status, 503);
});

test("sign-in: Google is asked with PKCE, state and nonce, only openid and profile", async () => {
  const { signIn, calls } = setup();
  const { google, start } = await signIn();
  assert.equal(start.status, 303);
  assert.equal(google.origin + google.pathname, "https://accounts.google.com/o/oauth2/v2/auth");
  assert.equal(google.searchParams.get("scope"), "openid profile", "no email is asked for");
  assert.equal(google.searchParams.get("code_challenge_method"), "S256");
  assert.equal(google.searchParams.get("redirect_uri"), `${ORIGIN}/api/auth/callback`);
  const oauth = start.headers.getSetCookie()[0];
  assert.match(
    oauth,
    new RegExp(`^${OAUTH_COOKIE}=.+; Path=/; Max-Age=600; HttpOnly; Secure; SameSite=Lax$`),
  );
  // The token request carries the PKCE verifier that matches the challenge.
  const verifier = calls[0].body.get("code_verifier");
  const digest = Buffer.from(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
  assert.equal(digest.toString("base64url"), google.searchParams.get("code_challenge"));
  assert.equal(calls[0].body.get("client_secret"), "secret-1");
});

test("sign-in creates a session; the database keeps only the token's hash", async () => {
  const { env, signIn, api } = setup();
  const { done, cookie } = await signIn("/saved");
  assert.equal(done.headers.get("Location"), "/saved");
  const full = done.headers.getSetCookie().find((c) => c.startsWith(SESSION_COOKIE));
  assert.match(full, /Max-Age=2592000; HttpOnly; Secure; SameSite=Lax$/);
  const token = cookie.split("=")[1];
  const rows = env.DB.sqlite.prepare("SELECT token_hash FROM sessions").all();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].token_hash, await hashToken(token));
  assert.notEqual(rows[0].token_hash, token);
  const user = env.DB.sqlite.prepare("SELECT * FROM users").get();
  assert.equal(user.google_sub, "1234567890");
  assert.equal(user.name, "Hodan");
  const me = await (await api("GET", "/api/me", { cookie })).json();
  assert.deepEqual(me.user, { name: "Hodan", picture: null });
  assert.deepEqual(me.data, { profile: null, saved: [], recent: [], plan: {}, updatedAt: null });
});

test("signing in again on another device finds the same account", async () => {
  const { env, signIn } = setup();
  await signIn();
  await signIn();
  assert.equal(env.DB.sqlite.prepare("SELECT COUNT(*) AS n FROM users").get().n, 1);
  assert.equal(env.DB.sqlite.prepare("SELECT COUNT(*) AS n FROM sessions").get().n, 2);
});

test("a forged or mismatched Google answer never signs anyone in", async (t) => {
  const cases = {
    audience: { aud: "someone-else" },
    issuer: { iss: "https://evil.example" },
    expired: { exp: NOW / 1000 - 1 },
    nonce: { nonce: "x" },
    subject: { sub: undefined },
  };
  for (const [name, claims] of Object.entries(cases)) {
    await t.test(name, async () => {
      const { signIn, env } = setup({ claims });
      const { done, cookie } = await signIn();
      assert.equal(done.headers.get("Location"), `/profile?account=failed&reason=id-token-${name}`);
      assert.equal(cookie, undefined);
      assert.equal(env.DB.sqlite.prepare("SELECT COUNT(*) AS n FROM sessions").get().n, 0);
    });
  }
  await t.test("state from another browser", async () => {
    const { api } = setup();
    const start = await api("GET", "/api/auth/google", { origin: null });
    const oauth = start.headers.getSetCookie()[0].split(";")[0];
    const res = await api("GET", "/api/auth/callback?code=abc&state=attacker", {
      cookie: oauth,
      origin: null,
    });
    assert.equal(res.headers.get("Location"), "/profile?account=failed&reason=state");
  });
  await t.test("no oauth cookie", async () => {
    const { api } = setup();
    const res = await api("GET", "/api/auth/callback?code=abc&state=s", { origin: null });
    assert.equal(res.headers.get("Location"), "/profile?account=failed&reason=no-sign-in-cookie");
  });
  await t.test("Google refuses the code", async () => {
    const { signIn } = setup({ tokenStatus: 400 });
    assert.equal(
      (await signIn()).done.headers.get("Location"),
      "/profile?account=failed&reason=token-invalid_client",
    );
  });
  await t.test("visitor cancels at Google", async () => {
    const { api } = setup();
    const res = await api("GET", "/api/auth/callback?error=access_denied", { origin: null });
    assert.equal(res.headers.get("Location"), "/profile?account=cancelled");
  });
});

test("the return address after sign-in can only be a path on this site", async () => {
  for (const evil of [
    "https://evil.example",
    "//evil.example",
    "/\\evil",
    "/profile?x=<b>",
    "javascript:alert(1)",
  ]) {
    const { signIn } = setup();
    assert.equal((await signIn(evil)).done.headers.get("Location"), "/profile", evil);
  }
});

test("data sync: saved, read back from any session of the account", async () => {
  const { signIn, api } = setup();
  const a = (await signIn()).cookie;
  const data = {
    profile: {
      education: "bachelor",
      workYears: 1,
      age: 26,
      languageTest: null,
      languageScore: null,
      updatedOn: "2026-12-19",
    },
    saved: ["chevening-scholarships", "exercism"],
    recent: ["harvard-cs50p"],
  };
  const put = await api("PUT", "/api/me/data", { cookie: a, body: data });
  assert.equal(put.status, 200);
  const b = (await signIn()).cookie; // "another device"
  const me = await (await api("GET", "/api/me", { cookie: b })).json();
  assert.equal(me.data.profile.education, "bachelor");
  assert.equal(me.data.profile.updatedOn, "2026-12-19");
  assert.deepEqual(me.data.saved, data.saved);
  assert.deepEqual(me.data.recent, data.recent);
});

test("data writes refuse anything the browser rules would refuse", async () => {
  const { signIn, api } = setup();
  const cookie = (await signIn()).cookie;
  const bad = [
    { profile: { age: 500 } },
    { profile: { password: "x" } },
    { saved: ["<script>"] },
    { saved: "exercism" },
    { recent: ["a", "b", "c", "d", "e", "f", "g"] },
    { extra: 1 },
    [],
  ];
  for (const body of bad) {
    const res = await api("PUT", "/api/me/data", { cookie, body });
    assert.equal(res.status, 400, JSON.stringify(body));
  }
  assert.equal((await api("PUT", "/api/me/data", { cookie, body: "{nope" })).status, 400);
  assert.equal(
    (await api("PUT", "/api/me/data", { cookie, body: "x".repeat(MAX_BODY_BYTES + 1) })).status,
    413,
  );
  assert.equal((await api("PUT", "/api/me/data", { cookie, body: "{}", type: "text/plain" })).status, 415);
});

test("changes from other sites, or without a session, are refused", async () => {
  const { signIn, api } = setup();
  const cookie = (await signIn()).cookie;
  const body = { saved: [] };
  assert.equal(
    (await api("PUT", "/api/me/data", { cookie, body, origin: "https://evil.example" })).status,
    403,
  );
  assert.equal((await api("PUT", "/api/me/data", { cookie, body, origin: null })).status, 403);
  assert.equal((await api("DELETE", "/api/me", { cookie, origin: "https://evil.example" })).status, 403);
  assert.equal(
    (await api("POST", "/api/auth/signout", { cookie, origin: "https://evil.example" })).status,
    403,
  );
  assert.equal((await api("PUT", "/api/me/data", { body })).status, 401);
  const fake = `${SESSION_COOKIE}=${"A".repeat(43)}`;
  assert.equal((await api("PUT", "/api/me/data", { cookie: fake, body })).status, 401);
  const me = await (await api("GET", "/api/me", { cookie: fake })).json();
  assert.equal(me.signedIn, false);
});

test("sign out ends only that session; an old cookie stops working", async () => {
  const { signIn, api } = setup();
  const a = (await signIn()).cookie;
  const b = (await signIn()).cookie;
  const out = await api("POST", "/api/auth/signout", { cookie: a });
  assert.match(out.headers.getSetCookie()[0], new RegExp(`^${SESSION_COOKIE}=; Path=/; Max-Age=0`));
  assert.equal((await (await api("GET", "/api/me", { cookie: a })).json()).signedIn, false);
  assert.equal((await (await api("GET", "/api/me", { cookie: b })).json()).signedIn, true);
});

test("sessions expire after 30 days", async () => {
  const { signIn, env } = setup();
  const cookie = (await signIn()).cookie;
  const later = await handleApi(new Request(`${ORIGIN}/api/me`, { headers: { Cookie: cookie } }), env, {
    now: () => NOW + 31 * 86400_000,
  });
  assert.equal((await later.json()).signedIn, false);
});

test("delete account removes the user, every session and all data", async () => {
  const { signIn, api, env } = setup();
  const a = (await signIn()).cookie;
  const b = (await signIn()).cookie;
  await api("PUT", "/api/me/data", { cookie: a, body: { saved: ["exercism"] } });
  const res = await api("DELETE", "/api/me", { cookie: a });
  assert.deepEqual(await res.json(), { ok: true, deleted: true, signedIn: false });
  for (const table of ["users", "sessions", "user_data"])
    assert.equal(env.DB.sqlite.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n, 0, table);
  assert.equal((await (await api("GET", "/api/me", { cookie: b })).json()).signedIn, false);
});

test("rate limits: sign-in per IP; raw IPs are never stored", async () => {
  const { api, env } = setup();
  const [max] = LIMITS.signIn;
  for (let i = 0; i < max; i++)
    assert.equal((await api("GET", "/api/auth/google", { origin: null })).status, 303);
  assert.equal((await api("GET", "/api/auth/google", { origin: null })).status, 429);
  assert.equal((await api("GET", "/api/auth/google", { origin: null, ip: "5.6.7.8" })).status, 303);
  const keys = env.DB.sqlite
    .prepare("SELECT key FROM rate_limits")
    .all()
    .map((r) => r.key);
  assert.ok(keys.every((k) => !k.includes("1.2.3.4")));
});

test("a visitor without a session cookie is answered without touching the database", async () => {
  const db = { prepare: () => assert.fail("no query"), batch: () => assert.fail("no query") };
  const res = await handleApi(new Request(`${ORIGIN}/api/me`), {
    DB: db,
    GOOGLE_CLIENT_ID: "c",
    GOOGLE_CLIENT_SECRET: "s",
  });
  assert.deepEqual(await res.json(), { ok: true, available: true, signedIn: false });
});

test("API answers are never cached and carry security headers; errors reveal nothing", async () => {
  const { api } = setup();
  const res = await api("GET", "/api/me");
  assert.equal(res.headers.get("Cache-Control"), "no-store");
  assert.equal(res.headers.get("X-Content-Type-Options"), "nosniff");
  assert.match(res.headers.get("Content-Security-Policy"), /default-src 'none'/);
  assert.equal((await api("GET", "/api/nothing")).status, 404);
  const logged = [];
  const original = console.error;
  console.error = (...args) => logged.push(args.join(" "));
  const broken = await handleApi(
    new Request(`${ORIGIN}/api/me`, { headers: { Cookie: `${SESSION_COOKIE}=${"A".repeat(43)}` } }),
    {
      DB: {
        prepare: () => ({}),
        batch: async () => {
          throw new Error("db password=hunter2");
        },
      },
      GOOGLE_CLIENT_ID: "c",
      GOOGLE_CLIENT_SECRET: "s",
    },
  );
  console.error = original;
  assert.equal(broken.status, 500);
  assert.doesNotMatch(logged.join(), /hunter2/, "the log keeps only the error's kind");
  assert.doesNotMatch(await broken.text(), /hunter2|password/);
});

test("setup check: tells whether Google accepts the id and secret, reveals no setting", async () => {
  const run = async (error) => {
    const env = { DB: fakeD1(), GOOGLE_CLIENT_ID: "client-1", GOOGLE_CLIENT_SECRET: "secret-1" };
    const fetchImpl = async () => new Response(JSON.stringify({ error }), { status: 400 });
    const res = await handleApi(new Request(`${ORIGIN}/api/auth/check`), env, { fetchImpl, now: () => NOW });
    const text = await res.text();
    assert.doesNotMatch(text, /secret-1|client-1/);
    return JSON.parse(text);
  };
  assert.deepEqual(await run("invalid_grant"), { ok: true, google: "ok", database: "ok", users: 0 });
  assert.equal((await run("invalid_client")).google, "invalid_client");
});

test("the id and secret are picked out of a pasted JSON file or quoted text", async () => {
  const sent = [];
  const env = {
    DB: fakeD1(),
    GOOGLE_CLIENT_ID: ' "123-abc.apps.googleusercontent.com" ',
    GOOGLE_CLIENT_SECRET:
      '{"web":{"client_id":"123-abc.apps.googleusercontent.com","client_secret":"GOCSPX-Ab_c-1"}}',
  };
  const fetchImpl = async (url, init) => {
    sent.push(new URLSearchParams(init.body));
    return new Response(JSON.stringify({ error: "invalid_grant" }), { status: 400 });
  };
  await handleApi(new Request(`${ORIGIN}/api/auth/check`), env, { fetchImpl, now: () => NOW });
  assert.equal(sent[0].get("client_id"), "123-abc.apps.googleusercontent.com");
  assert.equal(sent[0].get("client_secret"), "GOCSPX-Ab_c-1");
});

// A tiny JPEG: start and end markers around a little data.
const JPEG = Uint8Array.from([0xff, 0xd8, 1, 2, 3, 4, 0xff, 0xd9]);
const jpegAnswer =
  (bytes = JPEG, type = "image/jpeg") =>
  () =>
    new Response(bytes, { status: 200, headers: { "Content-Type": type } });
const GOOGLE_PHOTO = "https://lh3.googleusercontent.com/a/ACg8ocK_example=s96-c";

test("Google photo: fetched once at 256 px from Google's photo host, kept as a data JPEG", async () => {
  const { signIn, api, calls } = setup({ claims: { picture: GOOGLE_PHOTO }, photo: jpegAnswer() });
  const { cookie } = await signIn();
  const photoCalls = calls.filter((c) => String(c.url).startsWith("https://lh"));
  assert.deepEqual(
    photoCalls.map((c) => c.url),
    ["https://lh3.googleusercontent.com/a/ACg8ocK_example=s256-c-rj"],
  );
  const me = await (await api("GET", "/api/me", { cookie })).json();
  assert.equal(me.user.picture, `data:image/jpeg;base64,${Buffer.from(JPEG).toString("base64")}`);
});

test("Google photo: other hosts are never fetched; a bad answer or failure never stops sign-in", async () => {
  for (const picture of [
    "http://lh3.googleusercontent.com/a/x",
    "https://evil.example/a.jpg",
    "https://lh3.googleusercontent.com.evil.example/a",
    "https://lh3.googleusercontent.com/a/x?redirect=1",
    "not a url",
    42,
  ])
    assert.equal(pictureAddress(picture), null, String(picture));

  const answers = [
    jpegAnswer(JPEG, "image/png"), // not a JPEG type
    jpegAnswer(Uint8Array.from([1, 2, 3, 4, 5, 6])), // not JPEG bytes
    jpegAnswer(Uint8Array.from([0xff, 0xd8, ...new Uint8Array(MAX_PICTURE_BYTES), 0xff, 0xd9])), // too big
    () => new Response("", { status: 404 }),
    () => {
      throw new Error("offline");
    },
  ];
  for (const photo of answers) {
    const { signIn, api } = setup({ claims: { picture: GOOGLE_PHOTO }, photo });
    const { cookie } = await signIn();
    assert.ok(cookie, "signed in");
    const me = await (await api("GET", "/api/me", { cookie })).json();
    assert.equal(me.user.picture, null);
  }
});

test("Google photo: a failed fetch on a later sign-in keeps the photo from before", async () => {
  let works = true;
  const photo = (url) => {
    if (!works) throw new Error("offline");
    return jpegAnswer()(url);
  };
  const { signIn, api } = setup({ claims: { picture: GOOGLE_PHOTO }, photo });
  await signIn();
  works = false;
  const { cookie } = await signIn();
  const me = await (await api("GET", "/api/me", { cookie })).json();
  assert.match(me.user.picture, /^data:image\/jpeg;base64,/);
});

test("Google photo: a database from before the photo column gets it added", async () => {
  const { env, signIn } = setup();
  env.DB.sqlite.exec(
    "CREATE TABLE users (id TEXT PRIMARY KEY, google_sub TEXT NOT NULL UNIQUE, name TEXT NOT NULL, created_at INTEGER NOT NULL)",
  );
  const { cookie } = await signIn();
  assert.ok(cookie);
  const columns = env.DB.sqlite
    .prepare("PRAGMA table_info(users)")
    .all()
    .map((c) => c.name);
  assert.ok(columns.includes("picture"));
});

test("plan: document ticks are kept in the account; a bad plan is refused", async () => {
  const { signIn, api } = setup();
  const { cookie } = await signIn();
  const plan = { "chevening-scholarships": ["Photo ID"] };
  const put = await api("PUT", "/api/me/data", {
    cookie,
    body: { profile: null, saved: [], recent: [], plan },
  });
  assert.equal(put.status, 200);
  const me = await (await api("GET", "/api/me", { cookie })).json();
  assert.deepEqual(me.data.plan, plan);
  for (const bad of [{ "Bad Id": ["x"] }, { ok: "not a list" }, ["x"]]) {
    const res = await api("PUT", "/api/me/data", { cookie, body: { saved: [], recent: [], plan: bad } });
    assert.equal(res.status, 400, JSON.stringify(bad));
  }
});
