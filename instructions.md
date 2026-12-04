# STEVEDORE — Setup & Operations Instructions

**Version:** 1.0.0 · 2026-12-02
**Audience:** whoever runs this locally, in CI, or on the AlmaLinux box.
**Truth:** `npm run dev` works from a clean clone with **no database, no API keys, no external
services**. Every integration below is optional and activated by env.

---

## 1. Requirements

| Tool | Version | Notes |
|---|---|---|
| Node.js | ≥20.9 (LTS 22 recommended) | Node 26 also works; `engines` says `>=20.9.0` |
| npm | ≥10 | `package-lock.json` is committed |
| Podman | 4.x (prod) | rootless preferred; Docker works for local parity |
| PostgreSQL | 16 (production only) | **not** needed for dev |
| Browser | current Chrome/Firefox/Safari | xterm.js requires a modern engine |

No Docker daemon, Kubernetes cluster, cloud account, or Stripe/Google account is required to run the
product in demo mode.

## 2. First run

```bash
cd docker_kubenetes_container_managemnet_empty
npm install
cp .env.example .env.local   # optional; the app runs without it
npm run dev
```

Open <http://localhost:3014>. The port is pinned; do not use 3000 (sibling apps use 3000/3010/3012).

The one-command local test is `npm install` then `npm run dev`; no database, keys, or services are
needed.

What you should see: landing page → "Start the free shift" → `/login` → choose a demo identity →
`/ops` Command Center with a running simulation. If the simulation does not tick, check that the tab
is visible and not paused in the header.

## 3. Scripts

| Script | Command | Purpose |
|---|---|---|
| `npm run dev` | `next dev -p 3014` | local development, hot reload |
| `npm run build` | `next build` | production build (required gate) |
| `npm start` | `next start -p 3014` | serve the production build |
| `npm test` | `node --test tests/*.test.mjs` | pure engine/parser/selector tests |
| `npm run smoke` | `node scripts/smoke.mjs` | route + auth + health smoke checks |

`npm run build` must pass before any "done" claim. `npm test` must pass for simulation, shell,
grader, rollback, and backup changes.

## 4. Environment variables

All are optional for local dev. Copy `.env.example` to `.env.local` and fill only what you need.

| Variable | Required | Purpose |
|---|---|---|
| `NEXT_PUBLIC_APP_URL` | prod | absolute URL used for OAuth redirects and Stripe return URLs; `http://localhost:3014` in dev |
| `AUTH_SECRET` | prod | HMAC-SHA256 signing key for session cookies; ≥32 random chars; rotating it invalidates sessions |
| `GOOGLE_CLIENT_ID` | no | enables real Google sign-in |
| `GOOGLE_CLIENT_SECRET` | no | server-side token exchange |
| `STRIPE_SECRET_KEY` | no | enables hosted Checkout and the billing portal |
| `STRIPE_PRICE_PRO_MONTHLY` | no | Stripe price ID for $24/mo |
| `STRIPE_PRICE_PRO_YEARLY` | no | Stripe price ID for $199/yr |
| `STRIPE_PRICE_TEAM_MONTHLY` | no | Stripe price ID for $99/mo (5 seats) |
| `STRIPE_WEBHOOK_SECRET` | no | verifies webhook signatures (`whsec_…`) |
| `NEXT_PUBLIC_POSTHOG_KEY` | no | enables PostHog; absent = silent no-op |
| `NEXT_PUBLIC_POSTHOG_HOST` | no | defaults to `https://us.i.posthog.com` |

Generate a secret with `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`.

Never commit `.env.local`; it is gitignored. `.env.example` contains only empty placeholders.

Demo hardening: when Google OAuth is configured, demo identities are disabled unless
`ALLOW_DEMO=true`. When Stripe is configured, demo billing is disabled unless
`ALLOW_DEMO_BILLING=true`. This prevents the demo path from bypassing real auth/payments.

## 5. Demo accounts

Without Google credentials, `/login` offers two clearly labelled demo identities:

| Identity | Role | Plan | Use |
|---|---|---|---|
| **Maya Chen** | SRE II | Free | the default learning path; Module 1 + incidents 1–2 |
| **Sam Rivera** | Platform Engineer | Free | alternate voice/context; same entitlements |

Demo sign-in writes the same signed HttpOnly session as Google, with `demo: true`. It is not a real
account, has no password, and must never be presented as production authentication. Demo activation
of Pro (when Stripe is unconfigured) writes a signed entitlement cookie labelled `source: demo`.

## 6. Google OAuth (optional)

1. Google Cloud Console → APIs & Services → Credentials → Create OAuth client ID → **Web application**.
2. Authorised JavaScript origin: `http://localhost:3014` (and your production origin).
3. Authorised redirect URI: `http://localhost:3014/api/auth/google/callback`
   (production: `https://your-domain/api/auth/google/callback`).
4. Copy client ID/secret into `.env.local`; restart the dev server.
5. Verify: `/login` shows "Continue with Google"; consent returns to `/ops`; a cancelled consent
   returns to `/login` with a readable error and no session.

Implementation contract: Authorization Code flow with `state` + PKCE, server-side token exchange,
`openid email profile` scopes, signed HttpOnly session (7 days, `SameSite=Lax`, `Secure` in prod).
No passwords, no magic links, no open redirects; `next` is same-origin only.

## 7. Stripe (optional)

1. Create products/prices in test mode: Operator monthly $24, yearly $199, Team monthly $99.
2. Put the price IDs and `STRIPE_SECRET_KEY` (`sk_test_…`) in `.env.local`.
3. Forward webhooks locally:

```bash
stripe listen --forward-to localhost:3014/api/billing/webhook
# copy the printed whsec_… into STRIPE_WEBHOOK_SECRET and restart
```

4. Subscribe the endpoint to `checkout.session.completed`,
   `customer.subscription.updated`, `customer.subscription.deleted`,
   `invoice.payment_failed`.
5. Verify: upgrade with test card `4242 4242 4242 4242`, any future expiry, any CVC → success page
   verifies the session server-side → Pro badge appears. Replay the webhook: no duplicate
   entitlement.

Without Stripe keys, upgrade shows **demo activation**, never a fake card form. Prices are
env-configurable; changing them does not require a code change.

## 8. PostHog (optional)

Set `NEXT_PUBLIC_POSTHOG_KEY` (project API key) and host. Analytics initializes only after consent
and only when the key exists. With no key, no requests are made and no errors are logged.

Allowed events are enumerated in [`technical_design.md`](technical_design.md) §8. The wrapper
rejects raw command text, log lines, search queries, emails, and backup contents.
`terminal_command_run` carries family/subcommand/exit status only.

## 9. Production build and Podman

For the full AlmaLinux 9 + rootless Podman + systemd + Caddy/nginx + Google/Stripe/Postgres runbook,
use [`production.md`](production.md). The short version is below.

```bash
npm run build
npm start                 # http://localhost:3014
```

Container (`Containerfile`, multi-stage, non-root, Node 20 Alpine):

```bash
podman build -t stevedore:1.0.0 -f Containerfile .
podman run -d --name stevedore \
  --restart=unless-stopped \
  -p 127.0.0.1:3014:3014 \
  --env-file /etc/stevedore/stevedore.env \
  --read-only --tmpfs /tmp --tmpfs /app/.next/cache:rw,size=128m \
  stevedore:1.0.0
curl -fsS http://127.0.0.1:3014/api/health
```

AlmaLinux notes:

- Rootless Podman: bind port ≥1024 (3014 is fine); keep the service under a systemd user unit or
  `podman generate systemd` equivalent.
- SELinux: add `:Z` to bind mounts; do not disable SELinux.
- Reverse proxy (Caddy/nginx) terminates TLS and forwards to `127.0.0.1:3014`. Set
  `NEXT_PUBLIC_APP_URL=https://your-domain` and rebuild (public env is baked at build time).
- Logs go to stdout/journald; do not write log files inside the container.
- Healthcheck: `GET /api/health` returns `{ ok, app, mode, time }`. `npm run build` runs `postbuild` to copy `.next/static` and `public` into the standalone output; `npm start` serves `node .next/standalone/server.js` on 3014.
- No Postgres required for launch. When enabling it, apply `db/schema.sql` and set `DATABASE_URL`
  (server-only, never `NEXT_PUBLIC_`).

## 10. Reset and data

| Action | What it clears |
|---|---|
| Settings → Simulation → Reset simulation | sim state, backups, restore points, rollout history; progress and terminal history stay |
| Settings → Simulation → Reset all progress | XP, lesson/incident history, quiz answers, terminal history; sim state stays |
| Settings → Simulation → Pause live data | freezes ticks only |
| Clear site data / `localStorage.clear()` | everything, including prefs; auth cookie persists |

localStorage keys: `stevedore:v1:sim`, `:progress`, `:prefs`, `:history`, `:log-searches`. A schema-version
mismatch forces a backup + reset with a clear message instead of a crash.

## 11. Tests and gates

```bash
npm test          # pure modules
npm run build     # production build
npm run smoke     # routes/auth/health (dev server or start must be running, per script)
```

Manual gate: [`testcases.md`](testcases.md) P0 rows at 1440/1024/768/390, keyboard-only pass,
reduced-motion pass, and a seeded deterministic run. A "done" claim requires build + tests + smoke
green and no dead controls.

## 12. Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `EADDRINUSE :3014` | previous dev server | find the PID with `lsof -ti:3014`, kill it, then restart |
| Blank page after a big change | stale `.next` cache | `rm -rf .next && npm run dev` |
| Hydration mismatch warning | state read from localStorage during SSR | ensure the mounted gate; never branch on `window` in render |
| Terminal renders nothing | xterm imported during SSR | confirm `dynamic(..., { ssr: false })` and client-only import |
| OAuth `redirect_uri_mismatch` | URI not registered | add the exact callback URI in Google Console |
| Stripe webhook 400 | wrong `STRIPE_WEBHOOK_SECRET` or raw body parsed | use the raw body for signature verification; restart after changing the secret |
| PostHog 404/CORS | wrong host/key | check `NEXT_PUBLIC_POSTHOG_HOST`; remove the key to run no-op |
| Sim frozen | tab hidden or paused | bring tab to front, press Resume |
| Corrupt sim after manual edits | localStorage schema mismatch | Settings → Reset, or clear `stevedore:v1:*` |
| Build fails on Node 18 | unsupported runtime | use Node ≥20.9 |
| Fonts fall back | fontsource import missing | confirm the three fontsource packages are installed and imported in the root layout |

If a route 500s, check the server terminal for the first stack trace; error boundaries show a styled
fallback, not a blank screen.

## 13. Security notes for operators

- Put TLS in front; cookies are `Secure` only when `NODE_ENV=production`.
- Set a strong `AUTH_SECRET`; never reuse the example value. Rotating it signs everyone out.
- Keep `STRIPE_SECRET_KEY` and `GOOGLE_CLIENT_SECRET` server-side. Only `NEXT_PUBLIC_*` values reach
  the browser.
- No command in the terminal executes on the host. Do not add one.
- Rate-limit auth/checkout endpoints at the proxy too; the app limits are defence in depth.
- Apply `db/schema.sql` with a migration role, run the app as a non-owner role, and set
  `app.org_id` per request so RLS applies.
- See [`security.md`](security.md) for the threat model and launch checklist.

## 14. Support and status

In-app: Settings → About (version, build SHA). Health: `GET /api/health`. STEVEDORE is a simulated
cluster; no real Docker, Kubernetes, etcd, or object storage is touched. Recovery semantics are
modelled faithfully, but this is not a real production environment.
