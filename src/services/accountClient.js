// The visitor's optional account (server/accounts.js): who is signed in, and the calls that
// sign out, save data and delete the account. One shared state for the whole page.
//
// When the site has no account server (local preview, or accounts not set up), /api/me does
// not answer with JSON and the state becomes "unavailable": everything then keeps working on
// this browser only, as before.

export const SIGN_IN_PATH = "/api/auth/google";

let state = Object.freeze({ status: "idle", user: null, data: null });
const listeners = new Set();

function set(next) {
  state = Object.freeze({ ...state, ...next });
  for (const listener of [...listeners]) listener();
}

export const getAccount = () => state;
export function subscribeAccount(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

async function call(method, path, body) {
  const init = { method, credentials: "same-origin", headers: { Accept: "application/json" } };
  if (body !== undefined) {
    init.headers["Content-Type"] = "application/json";
    init.body = JSON.stringify(body);
  }
  const response = await fetch(path, init);
  const type = response.headers.get("Content-Type") ?? "";
  const json = type.includes("application/json") ? await response.json().catch(() => null) : null;
  return { status: response.status, json };
}

let loading = null;
/** Asks the server who is signed in, once per page load (or again with force). */
export function loadAccount({ force = false } = {}) {
  if (loading && !force) return loading;
  set({ status: "loading" });
  loading = call("GET", "/api/me").then(
    ({ json }) => {
      if (!json?.ok || !json.available) set({ status: "unavailable", user: null, data: null });
      else if (!json.signedIn) set({ status: "signed_out", user: null, data: null });
      else set({ status: "signed_in", user: json.user, data: json.data });
      return state;
    },
    () => {
      set({ status: "unavailable", user: null, data: null });
      return state;
    },
  );
  return loading;
}

/** The address that starts "Sign in with Google" and comes back to `returnPath`. */
export const signInHref = (returnPath = "/profile") =>
  `${SIGN_IN_PATH}?return=${encodeURIComponent(returnPath)}`;

/** Saves the visitor's data in their account. Returns true when the server kept it. */
export async function pushAccountData(data) {
  try {
    const { status, json } = await call("PUT", "/api/me/data", data);
    if (status === 401) set({ status: "signed_out", user: null, data: null });
    return status === 200 && json?.ok === true;
  } catch {
    return false;
  }
}

export async function signOut() {
  const { json } = await call("POST", "/api/auth/signout");
  if (!json?.ok) throw new Error("Sign out failed.");
  set({ status: "signed_out", user: null, data: null });
}

export async function deleteAccount() {
  const { json } = await call("DELETE", "/api/me");
  if (!json?.ok) throw new Error("The account could not be deleted.");
  set({ status: "signed_out", user: null, data: null });
}
