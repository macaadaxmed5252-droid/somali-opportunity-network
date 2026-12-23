// Optional visitor accounts: "Sign in with Google", so a visitor's profile, saved list and
// recently viewed follow them to any device. Runs as a Cloudflare Pages Function
// (functions/api/[[path]].js) with a D1 database bound as DB.
//
// Security model:
//   - No passwords: Google confirms who the visitor is (OAuth 2.0 code flow with PKCE, state
//     and nonce). The id token comes straight from Google's token endpoint over TLS, and its
//     issuer, audience, expiry and nonce are checked.
//   - Only Google's stable account id ("sub") and first name are kept. No email is asked for.
//   - Sessions: a random 256-bit token in an HttpOnly, Secure, SameSite=Lax __Host- cookie; the
//     database keeps only its SHA-256 hash, so a database leak gives no working sessions.
//   - Every change (sign out, save data, delete account) must come from this site: the Origin
//     header must match, and data writes must be JSON (a cross-site form cannot send that).
//   - Stored data is checked with the same rules the browser uses; anything else is refused.
//   - Rate limits per hashed IP (sign-in) and per account (writes). Raw IPs are never stored.
//   - Errors never reveal internals.
//
// Nothing here runs unless DB, GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are all set: without
// them the site reports accounts as unavailable and keeps working on this browser only.

import { isId } from "../public/core/opportunity-query.js";
import { parseStoredProfile } from "../public/core/profile-store.js";
import { parseStoredPlan } from "../public/core/plan-store.js";
import { MAX_SAVED } from "../public/core/opportunity-store.js";

export const SESSION_COOKIE = "__Host-son_sid";
export const OAUTH_COOKIE = "__Host-son_oauth";
export const SESSION_DAYS = 30;
export const MAX_RECENT = 6;
export const MAX_BODY_BYTES = 96 * 1024;
const OAUTH_MINUTES = 10;
const GOOGLE_AUTH = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN = "https://oauth2.googleapis.com/token";
const GOOGLE_ISSUERS = new Set(["https://accounts.google.com", "accounts.google.com"]);
// [requests, window in seconds]
export const LIMITS = { signIn: [20, 600], write: [120, 600], session: [300, 600] };

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, google_sub TEXT NOT NULL UNIQUE,
     name TEXT NOT NULL, created_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL,
     expires_at INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS sessions_user ON sessions (user_id)`,
  `CREATE TABLE IF NOT EXISTS user_data (user_id TEXT PRIMARY KEY, profile TEXT,
     saved TEXT NOT NULL DEFAULT '[]', recent TEXT NOT NULL DEFAULT '[]', updated_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS rate_limits (key TEXT PRIMARY KEY, window_start INTEGER NOT NULL,
     count INTEGER NOT NULL)`,
];

// ------------------------------------------------------------------------------ helpers

const encoder = new TextEncoder();
const base64url = (bytes) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
const randomToken = (size = 32) => base64url(crypto.getRandomValues(new Uint8Array(size)));
const sha256 = async (text) => new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(text)));
const hex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
export const hashToken = async (token) => hex(await sha256(token));

/** Compares two strings in time that does not depend on where they differ. */
function sameText(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

const SECURITY_HEADERS = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Cross-Origin-Resource-Policy": "same-origin",
  "X-Frame-Options": "DENY",
  "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
};

function json(body, status = 200, cookies = []) {
  const headers = new Headers({ ...SECURITY_HEADERS, "Content-Type": "application/json; charset=utf-8" });
  for (const cookie of cookies) headers.append("Set-Cookie", cookie);
  return new Response(JSON.stringify(body), { status, headers });
}

function redirect(location, cookies = []) {
  const headers = new Headers({ ...SECURITY_HEADERS, Location: location });
  for (const cookie of cookies) headers.append("Set-Cookie", cookie);
  return new Response(null, { status: 303, headers });
}

const refuse = (status, reason) => json({ ok: false, reason }, status);

const cookie = (name, value, maxAge) =>
  `${name}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;
const clearCookie = (name) => cookie(name, "", 0);

function readCookie(request, name) {
  for (const part of (request.headers.get("Cookie") ?? "").split(";")) {
    const at = part.indexOf("=");
    if (at > 0 && part.slice(0, at).trim() === name) return part.slice(at + 1).trim();
  }
  return null;
}

/** Only paths on this site, from a short allow-list of characters, may be returned to. */
const RETURN_PATH = /^\/(?!\/)[a-z0-9/-]{0,80}$/;
const safeReturn = (value) => (typeof value === "string" && RETURN_PATH.test(value) ? value : "/profile");

const cleanSetting = (value, shape) =>
  typeof value === "string" ? (value.match(shape)?.[0] ?? value.trim()) : value;

export const isConfigured = (env) => Boolean(env?.DB && env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);

// ----------------------------------------------------------------------------- database

const ready = new WeakSet();
async function ensureSchema(db) {
  if (ready.has(db)) return;
  await db.batch(SCHEMA.map((sql) => db.prepare(sql)));
  // Columns added later: the Google profile photo and the application plan. Databases made
  // before them get the columns here; where one is already there, SQLite says "duplicate
  // column" and nothing changes.
  for (const sql of [
    `ALTER TABLE users ADD COLUMN picture TEXT`,
    `ALTER TABLE user_data ADD COLUMN plan TEXT`,
  ]) {
    try {
      await db.prepare(sql).run();
    } catch (error) {
      if (!/duplicate column/i.test(String(error?.message))) throw error;
    }
  }
  ready.add(db);
}

/** Counts one request in a fixed window; true while the count is within the limit. */
async function withinLimit(db, key, [max, seconds], nowMs) {
  const windowStart = Math.floor(nowMs / 1000 / seconds);
  const row = await db
    .prepare(
      `INSERT INTO rate_limits (key, window_start, count) VALUES (?, ?, 1)
       ON CONFLICT (key) DO UPDATE SET
         count = CASE WHEN rate_limits.window_start = excluded.window_start THEN rate_limits.count + 1 ELSE 1 END,
         window_start = excluded.window_start
       RETURNING count`,
    )
    .bind(key, windowStart)
    .first();
  return (row?.count ?? 1) <= max;
}

const clientKey = async (request, scope) => {
  const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
  return `${scope}:${hex(await sha256(`son-ip:${ip}`)).slice(0, 32)}`;
};

async function currentUser(request, db, nowMs) {
  const token = readCookie(request, SESSION_COOKIE);
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const row = await db
    .prepare(
      `SELECT users.id AS id, users.name AS name, users.picture AS picture,
         sessions.token_hash AS token_hash
       FROM sessions JOIN users ON users.id = sessions.user_id
       WHERE sessions.token_hash = ? AND sessions.expires_at > ?`,
    )
    .bind(await hashToken(token), nowMs)
    .first();
  return row ? { id: row.id, name: row.name, picture: row.picture ?? null, tokenHash: row.token_hash } : null;
}

const parseList = (text, max) => {
  try {
    const value = JSON.parse(text ?? "[]");
    return Array.isArray(value) ? [...new Set(value.filter(isId))].slice(0, max) : [];
  } catch {
    return [];
  }
};

async function readData(db, userId) {
  const row = await db
    .prepare(`SELECT profile, saved, recent, plan, updated_at FROM user_data WHERE user_id = ?`)
    .bind(userId)
    .first();
  if (!row) return { profile: null, saved: [], recent: [], plan: {}, updatedAt: null };
  let plan;
  try {
    plan = (row.plan && parseStoredPlan(JSON.parse(row.plan))) || {};
  } catch {
    plan = {};
  }
  let profile;
  try {
    profile = row.profile ? parseStoredProfile(JSON.parse(row.profile)) : null;
  } catch {
    profile = null;
  }
  return {
    profile,
    saved: parseList(row.saved, MAX_SAVED),
    recent: parseList(row.recent, MAX_RECENT),
    plan,
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

/** Checks data sent by the browser. Returns { ok, data } or { ok: false, reason }. */
export function checkData(body) {
  if (!body || typeof body !== "object" || Array.isArray(body))
    return { ok: false, reason: "Send an object." };
  const extra = Object.keys(body).filter((k) => !["profile", "saved", "recent", "plan"].includes(k));
  if (extra.length) return { ok: false, reason: `Unknown field: ${extra[0].slice(0, 40)}.` };
  const listOk = (value, max) =>
    Array.isArray(value) && value.length <= max && value.every((id) => typeof id === "string" && isId(id));
  let profile = null;
  if (body.profile !== null && body.profile !== undefined) {
    profile = parseStoredProfile(body.profile);
    if (!profile) return { ok: false, reason: "The profile is not valid." };
  }
  const saved = body.saved ?? [];
  const recent = body.recent ?? [];
  if (!listOk(saved, MAX_SAVED)) return { ok: false, reason: "The saved list is not valid." };
  if (!listOk(recent, MAX_RECENT)) return { ok: false, reason: "The recently viewed list is not valid." };
  const plan = body.plan === undefined || body.plan === null ? {} : parseStoredPlan(body.plan);
  if (!plan) return { ok: false, reason: "The plan is not valid." };
  return {
    ok: true,
    data: { profile, saved: [...new Set(saved)], recent: [...new Set(recent)], plan: { ...plan } },
  };
}

/** A change must come from this site's own pages. */
function sameOrigin(request) {
  const origin = request.headers.get("Origin");
  return origin !== null && origin === new URL(request.url).origin;
}

// ------------------------------------------------------------------------------- routes

async function startSignIn(request, env, nowMs) {
  if (!(await withinLimit(env.DB, await clientKey(request, "signin"), LIMITS.signIn, nowMs)))
    return refuse(429, "Too many sign-in attempts. Try again in a few minutes.");
  const url = new URL(request.url);
  const state = randomToken();
  const verifier = randomToken();
  const nonce = randomToken();
  const back = safeReturn(url.searchParams.get("return"));
  const challenge = base64url(await sha256(verifier));
  const google = new URL(GOOGLE_AUTH);
  google.search = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: `${url.origin}/api/auth/callback`,
    response_type: "code",
    scope: "openid profile",
    state,
    nonce,
    code_challenge: challenge,
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();
  const value = [state, verifier, nonce, encodeURIComponent(back)].join(".");
  return redirect(google.toString(), [cookie(OAUTH_COOKIE, value, OAUTH_MINUTES * 60)]);
}

function decodeIdToken(idToken) {
  const parts = typeof idToken === "string" ? idToken.split(".") : [];
  if (parts.length !== 3) return null;
  try {
    const padded = parts[1].replaceAll("-", "+").replaceAll("_", "/");
    const bytes = Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
}

/** Requests this server sends: Google's token endpoint, and the photo below. */
function exchangeCode(env, origin, code, verifier, fetchImpl) {
  return fetchImpl(GOOGLE_TOKEN, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: `${origin}/api/auth/callback`,
      grant_type: "authorization_code",
      code_verifier: verifier,
    }).toString(),
  });
}

// The Google profile photo, kept as a small JPEG data address like a photo the visitor
// uploads, so the page needs no image from another site (its CSP allows only 'self' and
// data:). Only Google's photo host is fetched, at 256 px, forced to JPEG ("-rj"); anything
// else, or any failure, means no photo, never a failed sign-in.
export const MAX_PICTURE_BYTES = 48_000;
const PICTURE_HOST = /^lh[0-9]\.googleusercontent\.com$/;
export function pictureAddress(picture) {
  let url;
  try {
    url = new URL(picture);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || !PICTURE_HOST.test(url.hostname) || url.search || url.hash) return null;
  return `${url.origin}${url.pathname.replace(/=[a-z0-9-]*$/i, "")}=s256-c-rj`;
}
async function fetchPicture(picture, fetchImpl) {
  const address = pictureAddress(picture);
  if (!address) return null;
  try {
    const response = await fetchImpl(address, { method: "GET", redirect: "error" });
    if (!response.ok || !/^image\/jpeg/i.test(response.headers.get("Content-Type") ?? "")) return null;
    const bytes = new Uint8Array(await response.arrayBuffer());
    const jpeg =
      bytes.length > 4 &&
      bytes[0] === 0xff &&
      bytes[1] === 0xd8 &&
      bytes[bytes.length - 2] === 0xff &&
      bytes[bytes.length - 1] === 0xd9;
    if (!jpeg || bytes.length > MAX_PICTURE_BYTES) return null;
    let text = "";
    for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return `data:image/jpeg;base64,${btoa(text)}`;
  } catch {
    return null;
  }
}

async function finishSignIn(request, env, nowMs, fetchImpl) {
  const url = new URL(request.url);
  const [state, verifier, nonce, back] = (readCookie(request, OAUTH_COOKIE) ?? "").split(".");
  // A failed sign-in says which step failed with a short code (never a secret or a value),
  // so the owner can tell a wrong setting from a stale link.
  const fail = (why, reason) =>
    redirect(`/profile?account=${why}${reason ? `&reason=${reason}` : ""}`, [clearCookie(OAUTH_COOKIE)]);
  if (url.searchParams.has("error")) return fail("cancelled");
  const code = url.searchParams.get("code");
  if (!state || !verifier || !nonce) return fail("failed", "no-sign-in-cookie");
  if (!code || !sameText(url.searchParams.get("state") ?? "", state)) return fail("failed", "state");

  const response = await exchangeCode(env, url.origin, code, verifier, fetchImpl);
  const answer = await response.json().catch(() => ({}));
  if (!response.ok) {
    // Google's error code, such as invalid_client (wrong secret) or invalid_grant.
    const kind =
      typeof answer.error === "string" && /^[a-z_]{1,40}$/.test(answer.error) ? answer.error : "unknown";
    return fail("failed", `token-${kind}`);
  }
  const claims = decodeIdToken(answer.id_token);
  const problem = !claims
    ? "no-id-token"
    : !GOOGLE_ISSUERS.has(claims.iss)
      ? "issuer"
      : claims.aud !== env.GOOGLE_CLIENT_ID
        ? "audience"
        : !(typeof claims.exp === "number" && claims.exp * 1000 > nowMs)
          ? "expired"
          : !sameText(claims.nonce ?? "", nonce)
            ? "nonce"
            : !(typeof claims.sub === "string" && /^[0-9A-Za-z_-]{1,255}$/.test(claims.sub))
              ? "subject"
              : null;
  if (problem) return fail("failed", `id-token-${problem}`);

  const db = env.DB;
  // A first name only, as plain text: control characters and angle brackets are dropped.
  const name = [...(typeof claims.given_name === "string" ? claims.given_name : "")]
    .filter((c) => c.charCodeAt(0) > 31 && c.charCodeAt(0) !== 127 && c !== "<" && c !== ">")
    .join("")
    .trim()
    .slice(0, 60);
  const picture = await fetchPicture(claims.picture, fetchImpl);
  await db
    .prepare(
      `INSERT INTO users (id, google_sub, name, picture, created_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (google_sub) DO UPDATE SET name = excluded.name,
         picture = COALESCE(excluded.picture, users.picture)`,
    )
    .bind(crypto.randomUUID(), claims.sub, name, picture, nowMs)
    .run();
  const user = await db.prepare(`SELECT id FROM users WHERE google_sub = ?`).bind(claims.sub).first();
  const token = randomToken();
  await db.batch([
    db.prepare(`DELETE FROM sessions WHERE expires_at <= ?`).bind(nowMs),
    db
      .prepare(`INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)`)
      .bind(await hashToken(token), user.id, nowMs + SESSION_DAYS * 86400_000),
  ]);
  return redirect(safeReturn(decodeURIComponent(back ?? "")), [
    clearCookie(OAUTH_COOKIE),
    cookie(SESSION_COOKIE, token, SESSION_DAYS * 86400),
  ]);
}

/**
 * Setup check for the owner: does Google accept this site's client id and secret, and does
 * the database answer? It sends Google a code that cannot work: "invalid_grant" means the id
 * and secret were accepted, "invalid_client" means they were not. Reveals no setting.
 */
async function checkSetup(request, env, nowMs, fetchImpl) {
  if (!(await withinLimit(env.DB, await clientKey(request, "check"), LIMITS.signIn, nowMs)))
    return refuse(429, "Too many checks. Try again in a few minutes.");
  const origin = new URL(request.url).origin;
  const response = await exchangeCode(env, origin, "setup-check", "setup-check-".repeat(4), fetchImpl);
  const answer = await response.json().catch(() => ({}));
  const google =
    answer.error === "invalid_grant"
      ? "ok"
      : typeof answer.error === "string" && /^[a-z_]{1,40}$/.test(answer.error)
        ? answer.error
        : "unknown";
  const users = await env.DB.prepare(`SELECT COUNT(*) AS n FROM users`).first();
  return json({ ok: true, google, database: "ok", users: users?.n ?? 0 });
}

async function readBody(request) {
  if (!(request.headers.get("Content-Type") ?? "").startsWith("application/json")) return { error: 415 };
  const text = await request.text();
  if (encoder.encode(text).length > MAX_BODY_BYTES) return { error: 413 };
  try {
    return { body: JSON.parse(text) };
  } catch {
    return { error: 400 };
  }
}

/**
 * Handles every /api/* request. `fetchImpl` and `now` are replaced in tests.
 */
export async function handleApi(request, env, { fetchImpl = fetch, now = () => Date.now() } = {}) {
  const { pathname } = new URL(request.url);
  const route = `${request.method} ${pathname}`;
  // Settings pasted with extra text still work: a stray space, quotes, or the whole JSON file
  // Google offers for download. The id and the secret are picked out by their known shapes.
  env = env && {
    ...env,
    GOOGLE_CLIENT_ID: cleanSetting(env.GOOGLE_CLIENT_ID, /[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com/),
    GOOGLE_CLIENT_SECRET: cleanSetting(env.GOOGLE_CLIENT_SECRET, /GOCSPX-[A-Za-z0-9_-]+/),
  };
  try {
    if (!isConfigured(env)) {
      if (route === "GET /api/me") return json({ ok: true, available: false, signedIn: false });
      return refuse(503, "Accounts are not set up on this site.");
    }
    // Most visitors never sign in: without a session cookie the answer needs no database.
    if (route === "GET /api/me" && !readCookie(request, SESSION_COOKIE))
      return json({ ok: true, available: true, signedIn: false });
    const nowMs = now();
    const db = env.DB;
    await ensureSchema(db);

    if (route === "GET /api/auth/google") return await startSignIn(request, env, nowMs);
    if (route === "GET /api/auth/check") return await checkSetup(request, env, nowMs, fetchImpl);
    if (route === "GET /api/auth/callback") return await finishSignIn(request, env, nowMs, fetchImpl);

    if (request.method !== "GET" && !sameOrigin(request))
      return refuse(403, "Changes must come from this site.");
    if (!(await withinLimit(db, await clientKey(request, "session"), LIMITS.session, nowMs)))
      return refuse(429, "Too many requests. Try again in a few minutes.");
    const user = await currentUser(request, db, nowMs);

    if (route === "GET /api/me") {
      if (!user) return json({ ok: true, available: true, signedIn: false });
      return json({
        ok: true,
        available: true,
        signedIn: true,
        user: { name: user.name, picture: user.picture },
        data: await readData(db, user.id),
      });
    }
    if (route === "POST /api/auth/signout") {
      if (user) await db.prepare(`DELETE FROM sessions WHERE token_hash = ?`).bind(user.tokenHash).run();
      return json({ ok: true, signedIn: false }, 200, [clearCookie(SESSION_COOKIE)]);
    }
    if (!user && (route === "PUT /api/me/data" || route === "DELETE /api/me"))
      return json({ ok: false, reason: "Sign in first." }, 401, [clearCookie(SESSION_COOKIE)]);

    if (route === "PUT /api/me/data") {
      if (!(await withinLimit(db, `write:${user.id}`, LIMITS.write, nowMs)))
        return refuse(429, "Too many changes. Try again in a few minutes.");
      const { body, error } = await readBody(request);
      if (error) return refuse(error, "Send JSON, at most 96 KB.");
      const checked = checkData(body);
      if (!checked.ok) return refuse(400, checked.reason);
      const { profile, saved, recent, plan } = checked.data;
      await db
        .prepare(
          `INSERT INTO user_data (user_id, profile, saved, recent, plan, updated_at) VALUES (?, ?, ?, ?, ?, ?)
           ON CONFLICT (user_id) DO UPDATE SET profile = excluded.profile, saved = excluded.saved,
             recent = excluded.recent, plan = excluded.plan, updated_at = excluded.updated_at`,
        )
        .bind(
          user.id,
          profile ? JSON.stringify(profile) : null,
          JSON.stringify(saved),
          JSON.stringify(recent),
          JSON.stringify(plan),
          nowMs,
        )
        .run();
      return json({ ok: true, updatedAt: new Date(nowMs).toISOString() });
    }
    if (route === "DELETE /api/me") {
      await db.batch([
        db.prepare(`DELETE FROM user_data WHERE user_id = ?`).bind(user.id),
        db.prepare(`DELETE FROM sessions WHERE user_id = ?`).bind(user.id),
        db.prepare(`DELETE FROM users WHERE id = ?`).bind(user.id),
      ]);
      return json({ ok: true, deleted: true, signedIn: false }, 200, [clearCookie(SESSION_COOKIE)]);
    }
    return refuse(404, "No such address.");
  } catch (error) {
    console.error("api error", error?.name ?? "Error"); // the error's kind only, never its text
    return refuse(500, "Something went wrong. Try again later.");
  }
}
