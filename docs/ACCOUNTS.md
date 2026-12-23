# Optional visitor accounts

Visitors can use the whole site without an account: their profile, saved list and recently
viewed stay in their browser. Signing in with Google is optional and makes the same data
follow them to any phone or computer.

## How it works

| Part           | Where                                                    | What it does                                                   |
| -------------- | -------------------------------------------------------- | -------------------------------------------------------------- |
| Pages Function | `functions/api/[[path]].js`                              | Sends every `/api/*` request to `server/accounts.js`           |
| Account server | `server/accounts.js`                                     | Google sign-in, sessions, data, delete, rate limits            |
| Database       | Cloudflare D1, bound as `DB`                             | Tables are created on first use (`CREATE TABLE IF NOT EXISTS`) |
| Browser client | `src/services/accountClient.js`                          | `/api/me`, sign out, save data, delete account                 |
| Sync           | `src/services/accountSync.js`, `src/hooks/useAccount.js` | Keeps the browser and the account in step                      |
| UI             | `src/pages/ProfilePage.jsx` (`AccountCard`)              | Sign in, signed-in state, sync status, sign out, delete        |

API:

| Request                                | Answer                                                                                 |
| -------------------------------------- | -------------------------------------------------------------------------------------- |
| `GET /api/me`                          | `{ available, signedIn, user: { name }, data: { profile, saved, recent, updatedAt } }` |
| `GET /api/auth/google?return=/profile` | Redirects to Google (PKCE, state, nonce, scope `openid profile`)                       |
| `GET /api/auth/callback`               | Checks Google's answer, starts a session, returns to the page                          |
| `POST /api/auth/signout`               | Ends this session                                                                      |
| `PUT /api/me/data`                     | Saves `{ profile, saved, recent }` (JSON, at most 16 KB)                               |
| `DELETE /api/me`                       | Deletes the account, every session and all its data                                    |

Sync rules: the first sign-in in a browser merges both sides (lists are joined, and the newer
profile wins). After that the account is the source, and every change made in the browser is
sent to it. Signing out removes the data from that browser; the account keeps it.

## Security

- **No passwords.** Google confirms identity. The id token comes straight from Google's token
  endpoint over TLS, and its issuer, audience, expiry and nonce are checked.
- **Minimal data.** The site keeps Google's account number (`sub`), the visitor's first name
  and their Google profile photo. It never asks for an email.
- **Plan.** The document ticks of the application plan (Saved page) are kept with the saved
  list, in `user_data.plan` (added to older databases at start). Merging keeps ticks from both
  sides.
- **Profile photo.** At sign-in the server fetches the photo once from Google's photo host only
  (`lh*.googleusercontent.com`, 256 px, JPEG, at most 48 KB) and keeps it as a `data:` JPEG, so
  pages never load an image from another site. A failed fetch keeps the old photo and never
  stops sign-in. The first time an account is used in a browser with no profile photo, the
  Google photo becomes the profile photo; after that the visitor can replace, adjust or remove
  it, and a removed photo stays removed in that browser.
- **Sessions.** Each session is a random 256-bit token in an `HttpOnly; Secure; SameSite=Lax`
  `__Host-` cookie that lasts 30 days. The database stores only the token's SHA-256 hash.
- **CSRF.** Every change must carry this site's `Origin`, and data writes must be
  `application/json`.
- **Validation.** Data is checked with the same rules the browser uses
  (`parseStoredProfile`, id patterns, list limits). Unknown fields are refused.
- **Rate limits.** Sign-in is limited per hashed IP, and writes per account. Raw IPs are never
  stored.
- **Logs.** Only the kind of an unexpected error is logged, never its message.
- **Safe redirects.** After sign-in the visitor is sent back only to a site path that matches a
  strict pattern (no open redirect).
- **Graceful fallback.** Without `DB`, `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`, `/api/me`
  answers `available: false` and the site works as before.

## Setting it up (owner, once)

1. **Google Cloud Console** → APIs & Services → Credentials → Create credentials → OAuth
   client ID → Web application.
   - Authorised redirect URI: `https://somali-opportunity-network.pages.dev/api/auth/callback`
   - Fill in the OAuth consent screen with the app name, support email and the `openid` and
     `profile` scopes, then publish it.
2. **Cloudflare dashboard** → Storage & Databases → D1 → Create database, for example `son-accounts`.
3. Go to **Cloudflare Pages** → the project → Settings:
   1. Under **Bindings** → Add → D1 database, set the variable name to `DB` and the database to `son-accounts`.
   2. Under **Variables and secrets**, add `GOOGLE_CLIENT_ID` (text) and `GOOGLE_CLIENT_SECRET`
      (secret). Add both for Production.
4. Redeploy: push any commit, or retry the latest deployment.
5. Check: `https://somali-opportunity-network.pages.dev/api/me` should answer `"available":true`.

## Status and troubleshooting

Live since 2026-12-20. The Google app is published ("In production") with the home page,
`/privacy` and `/terms` links, and no logo, so no Google verification is needed for
`openid profile`.

- `GET /api/auth/check` returns `{ google, database, users }`. `google: "ok"` means Google
  accepts the client id and secret, and `"invalid_client"` means the secret is wrong. It never
  shows a setting.
- When sign-in fails, `/profile` shows a code under the error:
  - `token-invalid_client`: wrong secret
  - `state` or `no-sign-in-cookie`: stale tab, try again
  - `id-token-…`: Google's answer was refused
- Settings pasted with quotes, spaces or the whole downloaded JSON still work, because the id
  and the secret are picked out by their shapes.

## Tests

- `tests/accounts.test.mjs` tests the server against an in-memory SQLite stand-in for D1 and a
  fake Google. It covers sign-in, forged answers, open redirects, CSRF, expiry, delete, rate
  limits and headers.
- `tests/components/account.test.jsx` covers the account card, the merge and sync, sign out and
  delete.
- The dev and preview servers answer `/api/*` with the same code and no settings
  (`available: false`). `SON_LOCAL_ACCOUNTS=signed-out npx vite preview` shows the signed-out
  card instead.
