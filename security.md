# STEVEDORE — Security & Threat Model

**Version:** 1.0.0 · 2026-12-02
**Scope:** the local-first build, its optional Google/Stripe/PostHog integrations, and the documented
Postgres production seam.
**Non-negotiable:** no command executes on the host, no user input reaches a shell, and no paid
content is sent to an unentitled client.

---

## 1. Assets

| Asset | Why it matters | Where it lives |
|---|---|---|
| Accounts and sessions | impersonation, cross-tenant access | signed HttpOnly cookie; Postgres `users`/`sessions` in production |
| Entitlement | revenue, paid content protection | signed cookie (local), `subscriptions`/`entitlements` (prod) |
| Payment data | fraud, chargebacks, PCI scope | **never** in our app; Stripe-hosted Checkout |
| Paid content | the product itself | server-gated lesson/incident payloads |
| Simulation integrity | the core truth claim | client reducer + localStorage; no server trust |
| User progress/audit | support, readiness, dispute | localStorage now; Postgres in production |
| Secrets | full compromise if leaked | server env only; never `NEXT_PUBLIC_` |
| Availability | learning flow | stateless Next.js behind a proxy |

## 2. Trust boundaries

```mermaid
flowchart LR
  U[Untrusted browser input<br/>commands, manifests, queries] -->|validated| APP[Next.js server<br/>auth, entitlement, billing]
  APP -->|HMAC cookie| B[Browser]
  B -->|hosted redirect| S[Stripe]
  S -->|signed webhook| APP
  B -->|consent-gated events| P[PostHog]
  B -->|OAuth redirect| G[Google]
  APP -->|server-only| DB[(Postgres<br/>production)]
  B -->|no network from commands| SIM[Local simulation<br/>pure functions]
```

Boundaries: browser ↔ server (cookies, JSON), browser ↔ Stripe (hosted redirect), Stripe ↔ server
(webhook), server ↔ Google (token exchange), server ↔ Postgres (server-only). The terminal is inside
the sandbox and has **no** outbound boundary.

## 3. Threat model

| Threat | Vector | Impact | Controls |
|---|---|---|---|
| Host/code execution | terminal command, "eval" feature, crafted flag | critical | command registry allowlist; no `eval`/`Function`/`child_process`; no network; virtual FS only |
| Auth bypass | forged/tampered cookie, missing route guard | critical | HMAC-SHA256 constant-time verify; server guard on `/ops/*`; no client-only gate for paid data |
| Entitlement tampering | edit cookie/localStorage | high | signed entitlement; server re-check; paid body omitted, not hidden |
| Paid content leak | RSC payload, source map, API response | high | server-gated routes; no paid content in free bundle; source maps off in prod |
| Open redirect | `next` param | medium | same-origin path allowlist; reject `//`, schemes, backslashes |
| OAuth CSRF / code interception | missing state/PKCE | high | single-use state cookie + PKCE S256 + exact redirect URI |
| XSS via logs/terminal/manifests | crafted strings rendered as HTML | high | React text rendering; no `dangerouslySetInnerHTML` for untrusted output; ANSI allowlist |
| XSS via lesson markdown | author or compromised content | medium | markdown authored in-repo, rendered to safe elements; raw HTML disabled |
| Stripe webhook spoof/replay | forged POST, repeated event | high | signature verify with raw body; event-id idempotency; type allowlist |
| Card data exposure | building a card form | critical | never render a card form; hosted Checkout only |
| Secret leakage | client bundle, logs, error pages | high | server-only env; no secrets in errors; redaction; rotation runbook |
| CSRF on state-changing APIs | cross-site POST | medium | SameSite=Lax; Origin/Host check; JSON content-type requirement; no GET mutations |
| Analytics PII leak | raw commands/log text/email | high | event/property allowlist; no raw strings; consent; DNT |
| Brute force / cost abuse | auth, checkout, demo, webhook | medium | per-IP rate limits; body caps; Stripe signature; no expensive server work |
| Multi-tenant data leak | missing `org_id`, RLS bypass | critical | RLS on every `org_id` table; app role not owner; explicit `org_id` filters |
| Simulation poisoning | malicious localStorage | low (self-only) | schema validation; no server trust; reset path |
| Destructive restore misuse | wrong target, partial, silent success | high | typed confirm, preflight, verified checksums, audit; never silent success |
| Backup data exposure | bucket/env misconfig | high | server-only credentials; encrypted/immutable targets in production; no backup contents in Postgres |
| Dependency supply chain | npm package compromise | high | small dependency set; lockfile; `npm ci` in build; review new deps |

Out of scope for this build: real cluster exploitation, container escape (no containers per user),
DDoS at scale (proxy/provider), physical access, and insider threats on the host.

## 4. Authentication and sessions

- Google OAuth 2.0 Authorization Code flow, `openid email profile`, exact redirect URI, `state`
  (single-use, HttpOnly, short TTL) and PKCE S256 (verifier stored server-side/cookie, never in the
  URL).
- Token exchange happens server-side. Access/refresh tokens are not stored in the browser, not
  logged, and not put in URLs.
- Accept only `email_verified === true`; if a Google Workspace domain restriction is ever required,
  enforce it server-side, not by UI hint.
- Session cookie: base64url JSON + HMAC-SHA256, `HttpOnly`, `SameSite=Lax`, `Secure` in production,
  `Path=/`, 7-day expiry, `jti` for correlation. Verification uses `crypto.timingSafeEqual`.
- `AUTH_SECRET` must be ≥32 random bytes in production. The app refuses to boot with the example
  value when `NODE_ENV=production` (or logs a fatal, documented error).
- Demo login is a POST to `/api/auth/demo` with a fixed identity key (`maya`/`sam`), rate-limited,
  and issues a cookie with `demo: true`. It cannot mint arbitrary identities or plans.
- `/ops/*` guard is server-side and redirects to `/login?next=`; `next` is sanitized to a local path.
- Sign-out deletes the cookie with matching attributes. Production adds a `sessions` row and
  revocation; local mode relies on expiry/secret rotation.
- CSRF: `SameSite=Lax` plus an Origin check on all non-GET API routes; APIs require
  `Content-Type: application/json`; no state-changing GETs.

## 5. Entitlement and paid content

- Entitlement is derived from subscription status (prod) or a signed `source: demo|stripe` cookie
  (local). It is never a client-writable boolean.
- Paid lesson/incident **bodies and solutions are fetched server-side after the entitlement check**.
  The free payload does not contain them, and CSS/JS does not hide them.
- Locked pages render an outline and an upgrade CTA; they do not render the lab/answers.
- The client-side lock badge is an affordance only; it is not a security control.
- A tampered cookie fails signature verification and is treated as Free.
- Assessment content is gated and timed server-side in production; local mode is honest about being
  a simulation and not an exam-integrity product.

## 6. Stripe and webhooks

- Hosted Checkout only. No card number, CVC, or expiry ever touches our DOM or server.
- `POST /api/billing/checkout` validates plan + interval against env price IDs; it never accepts an
  arbitrary price or amount from the client.
- Webhook: read the **raw body**, verify `Stripe-Signature` with `STRIPE_WEBHOOK_SECRET` and a
  tolerance window; reject unknown event types and malformed payloads with 400.
- Idempotency: event ID is the primary key (`stripe_events` in production, in-memory LRU locally).
  A replayed event must not duplicate entitlements or invoices.
- Success page: retrieve the Checkout Session server-side, verify `payment_status`, mode, and metadata
  `plan`; never trust query params alone.
- Subscription status is the source of truth; `cancel_at_period_end` keeps entitlement until
  `current_period_end`. Failed payments move to `past_due` per policy, not an instant lockout.
- All billing mutations are audit-logged with actor, event, and amount; no card data in logs.

## 7. Terminal and output safety

- The terminal is a deterministic interpreter over state. The command registry is an allowlist:
  unknown commands and flags fail honestly; there is no dynamic dispatch to code.
- No `eval`, no `new Function`, no `child_process`, no `fs`, no outbound `fetch` from command code.
  `curl`/`dig`/`ping` resolve only simulated services.
- Output is sanitized before xterm writes it: allow a small ANSI SGR subset, strip OSC sequences
  (including clipboard/title), strip control characters, cap line length and total output.
- Log lines, pod names, event messages, and manifest values are treated as untrusted text. They are
  rendered with React text nodes or xterm `write`, never `innerHTML`.
- xterm is configured with `allowProposedApi: false`; link handling is explicit and same-origin only.
- The virtual filesystem is in-memory. No host path is mounted; `..` traversal cannot escape.
- Secrets shown in the UI are redacted at the model layer; commands cannot read a value the UI would
  redact.
- Copy/paste is user-initiated; clipboard writes are explicit, not automatic.

## 8. Content and rendering

- Lesson prose is authored markdown compiled at build time; raw HTML is not enabled.
- YAML/manifest viewers use `<pre>` text with token spans, not HTML from user input.
- Diff views highlight lines by index/type, never by injecting markup.
- URLs from data (docs links, trace links) are validated to `https:`/same-origin before rendering.
- Images are local assets or none; no remote image proxy, no user-supplied avatars beyond Google's
  URL (rendered as an image with `referrerpolicy="no-referrer"`).
- Error pages never echo stack traces, env values, SQL, or file paths in production.

## 9. Secrets

| Secret | Exposure | Rotation |
|---|---|---|
| `AUTH_SECRET` | server only | rotate → all sessions invalidate |
| `GOOGLE_CLIENT_SECRET` | server only | rotate in Google Console + env |
| `STRIPE_SECRET_KEY` | server only | rotate in Stripe dashboard |
| `STRIPE_WEBHOOK_SECRET` | server only | rotate endpoint secret |
| `DATABASE_URL` | server only | credential rotation, least-privilege role |
| `NEXT_PUBLIC_POSTHOG_KEY` | public by design | project key, not a personal key |

Rules: `.env*` gitignored except `.env.example`; no secrets in client bundles, logs, error messages,
PostHog, or docs; CI uses injected secrets; production env file is `0600` and owned by the service
user. `NEXT_PUBLIC_*` is limited to app URL and PostHog key/host.

## 10. Headers and CSP

| Header | Value |
|---|---|
| `Content-Security-Policy` | `default-src 'self'; script-src 'self' 'nonce-<request>'` + PostHog/Stripe hosts only when configured; `style-src 'self' 'unsafe-inline'`; `img-src 'self' data: https://lh3.googleusercontent.com`; `connect-src 'self'` + PostHog/Stripe; `frame-src https://js.stripe.com`; `frame-ancestors 'none'`; `object-src 'none'`; `base-uri 'self'`; `form-action 'self' https://checkout.stripe.com` |
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains` (prod) |
| `X-Frame-Options` | `DENY` |
| `X-Content-Type-Options` | `nosniff` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=(), payment=()` (payment allowed only on checkout redirect if needed) |
| `Cache-Control` | private/no-store on authenticated HTML and API responses |

No `unsafe-eval` in production. `style-src 'unsafe-inline'` is a deliberate allowance for CSS
variables/inline styles; scripts stay strict. Next.js's inline bootstrap gets a per-request nonce
from middleware — never fall back to `script-src 'unsafe-inline'`. CSP is set at the app and mirrored
at the proxy.

## 11. Rate limits and abuse

| Endpoint | Limit | Notes |
|---|---|---|
| `/api/auth/demo` | 5/min/IP | prevents identity-spam |
| `/api/auth/google/*` | 10/min/IP | state cookie issued per attempt |
| `/api/billing/checkout` | 5/min/IP | no session creation for bots |
| `/api/billing/webhook` | 100/min/IP | signature + idempotency make volume safe |
| `/api/entitlement/*` | 30/min/IP | server-gated content fetch |
| JSON APIs | 16KB body | reject oversized payloads |
| Webhook | 256KB body | Stripe events are small |
| Terminal commands | client-side only | no server cost; output capped |

Limits are in-memory per instance at launch; production uses a shared store or proxy limit. Rate
limit responses are 429 with `Retry-After`, no internal detail.

## 12. Privacy and analytics

- PostHog loads only with a key **and** consent; no key = no-op; DNT respected.
- Event/property allowlist is enforced in the wrapper. Rejected: raw command text/arguments, log
  lines, log queries, backup contents, email addresses, names beyond display, IP-based location.
- `terminal_command_run` sends family/subcommand/exit status only.
- `log_search_run` sends filter presence and length bucket only.
- Identify by opaque user/org id, not email. No session replay, no autocapture of input fields.
- Settings explains what is collected in plain language and can turn it off. Opt-out is honored
  immediately and persists.
- Data deletion: auth cookie clear + local reset clears the browser; production deletion cascades
  from `users`/`organizations` with a 30-day grace.

## 13. Multi-tenancy (production)

- `org_id` on every tenant table; RLS enabled with `org_id = current_org_id()`.
- The app connects as a non-owner role without `BYPASSRLS`; route handlers set
  `SET LOCAL app.org_id` from the verified session, never from a header/param.
- Every repository query also filters `org_id` (defence in depth).
- Admin/service tasks use a separate role and never serve user requests.
- Cross-tenant access is a Sev-1 incident with an audit query ready.
- Content tables are global by design; writes go through the migration role.

## 14. Backup and restore data safety

- Recovery is simulated locally: no host filesystem, etcd, or object storage is touched.
- Restore requires a typed confirmation naming the target; preflight checks capacity, version,
  conflicts, and PDB; a partial restore is explicitly marked partial.
- Verification compares checksums and object counts and runs a smoke check; a mismatch cannot be
  dismissed as success.
- Production backup credentials are server-only; targets are encrypted and immutable per policy.
  Backup contents never enter Postgres.
- Restore jobs and audit entries are append-only; the audit records who, what, from where, to where,
  result, and duration.
- Do not claim a restore succeeded because the job finished; success is a verification result.

## 15. Launch security checklist

**Auth and sessions**
- [ ] `/ops/*` redirects unauthenticated requests server-side; `next` is same-origin only.
- [ ] Cookie is `HttpOnly`, `SameSite=Lax`, `Secure` in production, 7d expiry.
- [ ] Tampered cookie is rejected; no stack trace or secret in the response.
- [ ] OAuth uses state + PKCE; redirect URI exact; cancelled consent leaves no session.
- [ ] Demo login cannot choose an arbitrary email/plan; rate-limited.

**Entitlement and billing**
- [ ] Paid lesson/incident body absent from free HTML/RSC payload.
- [ ] Entitlement cookie is signed; tampering falls back to Free.
- [ ] No fake card form anywhere; demo activation is labelled.
- [ ] Webhook signature verified on raw body; replay is idempotent.
- [ ] Checkout success is verified server-side, not by query param.

**Terminal and rendering**
- [ ] No `eval`/`Function`/`child_process`/host `fetch` in the command layer.
- [ ] Command output sanitized (ANSI allowlist, OSC stripped, length capped).
- [ ] No `dangerouslySetInnerHTML` on untrusted data.
- [ ] Lesson markdown has raw HTML disabled.
- [ ] Unknown command/flag fails honestly; no silent ignore.

**Platform**
- [ ] CSP, HSTS, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy set.
- [ ] No `unsafe-eval` in production; source maps not served.
- [ ] Rate limits active on auth/checkout/webhook/entitlement.
- [ ] Secrets only in server env; `.env*` not committed; example file has no values.
- [ ] Production app role is non-owner; RLS enabled; `app.org_id` set per request.
- [ ] PostHog no-ops without key; no raw command/log/query text in events.
- [ ] Errors are styled and non-revealing; logs redact cookies/tokens.
- [ ] Dependency lockfile committed; `npm ci` used in build.
- [ ] Podman container runs non-root, no host network, no docker socket, healthcheck green.
- [ ] `npm run build` and `npm test` pass; P0 manual security rows in
      [`testcases.md`](testcases.md) pass.

## 16. Reporting a vulnerability

Security issues should go to the maintainer privately, not a public issue. Include a reproduction,
affected route/version, and impact. This is a simulation product: reports about simulated cluster
output are product bugs, not infrastructure vulnerabilities, unless they cross a trust boundary above.


---

## 13. v1.0.0 hardening notes

- Demo identity login is disabled when Google OAuth is configured unless `ALLOW_DEMO=true`.
- Demo billing activation is disabled when Stripe is configured unless `ALLOW_DEMO_BILLING=true`;
  `/api/billing/demo-upgrade` cannot be used to bypass a real checkout.
- Auth/billing POST endpoints check same-origin and apply a small in-memory rate limit. This is a
  defence-in-depth layer, not a replacement for an edge/WAF rate limit in production.
- `AUTH_SECRET` is required when the app URL is HTTPS in production; the app fails closed rather
  than signing sessions with the development fallback.
- Cookies are `Secure` only for HTTPS app URLs; local `npm start` over HTTP still works.
- Demo/action endpoints never return fake success when disabled; they return 403 with a clear reason.
- Remaining production work: distributed rate limiting, CSRF tokens for any cookie-authenticated
  mutation, Stripe webhook persistence/idempotency in Postgres, and a CSP nonce pipeline. A minimal
  CSP (`frame-ancestors 'none'; base-uri 'self'; object-src 'none'`) is shipped in `next.config.js`.
