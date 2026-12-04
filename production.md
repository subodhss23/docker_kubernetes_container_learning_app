# STEVEDORE — Production Deployment (AlmaLinux / Podman)

**Version:** 1.1.0 · 2026-12-02
**Target:** AlmaLinux 9 (x86_64), rootless Podman, systemd user services, Caddy or nginx TLS.
**Scope:** this is the exact runbook for the v1.0.0 app. It is a **stateless Next.js standalone**
container with a signed-cookie session and a local-first simulation. Postgres is **not required**
by v1.0.0; the connection steps are included for the next milestone.

> Read this before you copy-paste. The app is safe to expose because the terminal is a simulation
> and never executes host commands. The real security boundary is auth, billing, and the reverse proxy.

---

## 1. What you are deploying

```
Internet
  │ 443/TLS (Caddy or nginx)
  ▼
127.0.0.1:3014  ──  Podman container: stevedore:1.1.0 (non-root nextjs)
                    ├── Next.js standalone server
                    ├── /api/health
                    ├── signed HttpOnly session cookie
                    ├── optional Google OAuth
                    ├── optional Stripe Checkout/webhook
                    └── optional PostHog (build-time public key)
```

- **No database** for v1.0.0. Simulation/progress live in the learner's browser (`localStorage`).
- **No real Docker/Kubernetes/etcd** is touched. The terminal is a JS interpreter.
- **Two ways to run:** rootless Podman (recommended) or systemd + `npm start` (fallback).

---

## 2. Server prerequisites

```bash
# As a sudo-capable admin on AlmaLinux 9
sudo dnf update -y
sudo dnf install -y podman podman-docker buildah skopeo git curl wget firewalld
sudo systemctl enable --now podman.socket firewalld
sudo firewall-cmd --permanent --add-service=http
sudo firewall-cmd --permanent --add-service=https
sudo firewall-cmd --reload
```

Create a dedicated deploy user (no login shell needed for the container, but a home for rootless
Podman and systemd user units):

```bash
sudo useradd --create-home --shell /bin/bash stevedore
sudo passwd -l stevedore
sudo loginctl enable-linger stevedore
```

Install the app source:

```bash
sudo -iu stevedore
git clone <your-repo-url> ~/stevedore
cd ~/stevedore
```

If you are copying from a tarball instead, put the repo at `/home/stevedore/stevedore`.

---

## 3. Build and run the image (rootless Podman)

### 3.1 Build arguments

`NEXT_PUBLIC_*` values are **baked at build time** into the client bundle. Pass them as build args:

```bash
cd ~/stevedore
podman build -t stevedore:1.1.0 -f Containerfile \
  --build-arg NEXT_PUBLIC_APP_URL="https://stevedore.example.com" \
  --build-arg NEXT_PUBLIC_POSTHOG_KEY="" \
  --build-arg NEXT_PUBLIC_POSTHOG_HOST="https://us.i.posthog.com" \
  .
```

If you do not use PostHog, leave the key empty; analytics is a no-op.

### 3.2 Create the secret env file

Do **not** put secrets in the image or a git-tracked file.

```bash
sudo install -d -m 0750 -o stevedore -g stevedore /etc/stevedore
sudo -u stevedore sh -c 'umask 077; cat > /etc/stevedore/stevedore.env' <<'ENV'
NEXT_PUBLIC_APP_URL=https://stevedore.example.com
AUTH_SECRET=REPLACE_WITH_64_RANDOM_CHARS
ALLOW_DEMO=false
ALLOW_DEMO_BILLING=false

# Optional Google OAuth (https://console.cloud.google.com/apis/credentials)
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=

# Optional Stripe (test mode first). If set, demo billing is disabled.
STRIPE_SECRET_KEY=
STRIPE_PRICE_PRO_MONTHLY=
STRIPE_PRICE_PRO_YEARLY=
STRIPE_PRICE_TEAM_MONTHLY=
STRIPE_WEBHOOK_SECRET=

# Optional PostHog (server-side values are not used; public key is built into the client)
NEXT_PUBLIC_POSTHOG_KEY=
NEXT_PUBLIC_POSTHOG_HOST=https://us.i.posthog.com
ENV
```

Generate the auth secret on the server:

```bash
openssl rand -hex 32
# paste the output into AUTH_SECRET in /etc/stevedore/stevedore.env
```

Set permissions:

```bash
sudo chown root:stevedore /etc/stevedore/stevedore.env
sudo chmod 0640 /etc/stevedore/stevedore.env
```

### 3.3 Run once (foreground test)

```bash
podman run --rm --name stevedore-test \
  -p 127.0.0.1:3014:3014 \
  --env-file /etc/stevedore/stevedore.env \
  --read-only --tmpfs /tmp:rw,size=64m \
  stevedore:1.1.0
```

In another shell:

```bash
curl -fsS http://127.0.0.1:3014/api/health
# {"ok":true,"app":"stevedore","mode":"demo","time":"..."}
```

Stop with `Ctrl+C`. If this fails, check `podman logs stevedore-test` and fix before continuing.

### 3.4 Run as a systemd user service (rootless)

Create a Quadlet unit (Podman 4.4+ on AlmaLinux 9):

```bash
mkdir -p ~/.config/containers/systemd
cat > ~/.config/containers/systemd/stevedore.container <<'UNIT'
[Unit]
Description=STEVEDORE container ops simulator
After=network-online.target
Wants=network-online.target

[Container]
Image=localhost/stevedore:1.1.0
ContainerName=stevedore
PublishPort=127.0.0.1:3014:3014
EnvironmentFile=/etc/stevedore/stevedore.env
ReadOnly=true
Tmpfs=/tmp:rw,size=64m
HealthCmd=wget -qO- http://127.0.0.1:3014/api/health
HealthInterval=30s
HealthStartPeriod=20s
HealthRetries=3

[Service]
Restart=always
TimeoutStartSec=120

[Install]
WantedBy=default.target
UNIT

systemctl --user daemon-reload
systemctl --user enable --now stevedore.container
systemctl --user status stevedore.container
podman healthcheck run stevedore
```

If your Podman version has no Quadlet, use the older generated unit:

```bash
podman generate systemd --new --name stevedore --files
mkdir -p ~/.config/systemd/user
mv container-stevedore.service ~/.config/systemd/user/
systemctl --user daemon-reload
systemctl --user enable --now container-stevedore.service
```

Rootless containers bind `127.0.0.1:3014`; only the reverse proxy should reach it.

---

## 4. TLS reverse proxy

### Option A — Caddy (simplest)

```bash
sudo dnf install -y caddy
sudo tee /etc/caddy/Caddyfile >/dev/null <<'CADDY'
stevedore.example.com {
  encode zstd gzip
  reverse_proxy 127.0.0.1:3014
  header {
    Strict-Transport-Security "max-age=31536000; includeSubDomains"
    X-Content-Type-Options "nosniff"
    Referrer-Policy "strict-origin-when-cross-origin"
  }
}
CADDY
sudo systemctl enable --now caddy
sudo systemctl reload caddy
```

Caddy obtains and renews TLS automatically. Point DNS `A/AAAA` at the server first.

### Option B — nginx + certbot

```bash
sudo dnf install -y nginx certbot python3-certbot-nginx
sudo tee /etc/nginx/conf.d/stevedore.conf >/dev/null <<'NGINX'
server {
  listen 80;
  server_name stevedore.example.com;
  location /.well-known/acme-challenge/ { root /var/www/html; }
  location / { return 301 https://$host$request_uri; }
}
server {
  listen 443 ssl http2;
  server_name stevedore.example.com;
  # certbot fills these in:
  # ssl_certificate /etc/letsencrypt/live/stevedore.example.com/fullchain.pem;
  # ssl_certificate_key /etc/letsencrypt/live/stevedore.example.com/privkey.pem;
  client_max_body_size 2m;
  location / {
    proxy_pass http://127.0.0.1:3014;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }
}
NGINX
sudo nginx -t && sudo systemctl enable --now nginx
sudo certbot --nginx -d stevedore.example.com
```

After TLS works, confirm the app sees HTTPS in `NEXT_PUBLIC_APP_URL`; otherwise session cookies are
not marked `Secure` and Google OAuth redirects can be wrong.

---

## 5. Optional integrations

### 5.1 Google OAuth

1. Google Cloud Console → APIs & Services → Credentials → OAuth client ID → Web application.
2. Authorized redirect URI: `https://stevedore.example.com/api/auth/google/callback`.
3. Put `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in `/etc/stevedore/stevedore.env`.
4. Rebuild the image (the server reads env at runtime, but rebuild for consistency), restart the unit.
5. Demo identities are **disabled by default** when Google is configured. Do not enable `ALLOW_DEMO`
   in production.

### 5.2 Stripe

1. Create two recurring prices (Pro monthly, Pro yearly) and optionally a Team monthly price.
2. Put the IDs in `STRIPE_PRICE_PRO_MONTHLY`, `STRIPE_PRICE_PRO_YEARLY`, `STRIPE_PRICE_TEAM_MONTHLY`.
3. Set `STRIPE_SECRET_KEY` (start with a test key).
4. Webhook endpoint: `https://stevedore.example.com/api/billing/webhook`; events:
   `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`.
5. Copy the signing secret to `STRIPE_WEBHOOK_SECRET`.
6. Demo billing is disabled by default when Stripe is configured; do not set `ALLOW_DEMO_BILLING=true`
   in production.

Current limitation: v1.0.0 verifies Checkout success and sets a signed entitlement cookie, but the
webhook does not persist subscriptions (no Postgres connection yet). Treat the Stripe path as
**staging-ready**, not revenue-grade, until the Postgres subscription tables are wired.

### 5.3 PostHog (build-time public key)

1. Create a PostHog project; copy the project API key.
2. Build with `--build-arg NEXT_PUBLIC_POSTHOG_KEY=phc_...` (and host if EU).
3. Analytics is consent-aware and no-ops without a key. No raw commands, logs, or emails are sent.

---

## 6. PostgreSQL (next milestone — not required for v1.0.0)

v1.0.0 **does not connect to Postgres**. The simulation and progress are in the browser. The DDL in
`db/schema.sql` (74 tables, RLS policies) is the production seam. Do not set `DATABASE_URL` and expect
persistence yet; it is not wired.

When the repository layer is connected:

```bash
sudo dnf install -y postgresql-server postgresql
sudo postgresql-setup --initdb
sudo systemctl enable --now postgresql

sudo -u postgres psql <<'SQL'
CREATE ROLE stevedore LOGIN PASSWORD 'use-a-real-secret';
CREATE DATABASE stevedore OWNER stevedore;
SQL

# Apply schema as the app user
PGPASSWORD='use-a-real-secret' psql -h 127.0.0.1 -U stevedore -d stevedore -f db/schema.sql
```

Then in `/etc/stevedore/stevedore.env`:

```bash
DATABASE_URL=postgresql://stevedore:use-a-real-secret@127.0.0.1:5432/stevedore
```

Networking notes:
- Prefer a local socket or `127.0.0.1`; do not expose 5432 publicly.
- If Postgres is on another host, use a private network/VPN, `pg_hba.conf` host rules, TLS, and a
  least-privilege role. Do not use the `postgres` superuser.
- Set `PGSSLMODE=require` when the connection crosses a network.
- The app is multi-tenant (`org_id`) by design; apply RLS and set the tenant context per request.

---

## 7. Verify the deployment

```bash
# health
curl -fsS https://stevedore.example.com/api/health

# headers
curl -sSI https://stevedore.example.com/ | grep -Ei 'strict-transport|x-frame|content-security|referrer'

# login page and app
curl -fsS https://stevedore.example.com/login | grep -o 'Clock in' | head -1
curl -fsS https://stevedore.example.com/pricing | grep -o 'Pay for the reps' | head -1

# container and service
systemctl --user status stevedore.container
podman healthcheck run stevedore
podman logs --tail 100 stevedore

# if you use the fallback systemd unit
systemctl status container-stevedore.service
journalctl -u container-stevedore.service -n 100 --no-pager
```

In a browser:
1. Sign in with Google (or a demo identity only if explicitly enabled in staging).
2. Open Command Center, confirm live tick and charts.
3. Resolve Incident 01 in the embedded terminal.
4. Upgrade with Stripe test card `4242 4242 4242 4242` if Stripe is configured.
5. Open Recovery, run a drill, restore a point.

---

## 8. Updates and rollback

```bash
cd ~/stevedore
git fetch --tags
git checkout v1.0.0
podman build -t stevedore:1.1.0 -f Containerfile .
systemctl --user restart stevedore.container
podman healthcheck run stevedore
```

Keep the previous image tagged (`stevedore:previous`) so rollback is a tag swap, not a rebuild.
Back up `db/schema.sql` and (when Postgres is connected) the database before migrations.

---

## 9. Security hardening checklist

- [ ] TLS only; HSTS enabled at the proxy.
- [ ] `AUTH_SECRET` is 32+ random bytes; never the dev fallback.
- [ ] `ALLOW_DEMO=false`, `ALLOW_DEMO_BILLING=false` in production.
- [ ] Google/Stripe secrets only in `/etc/stevedore/stevedore.env` (0600/0640), not in git/image.
- [ ] Postgres not publicly exposed; least-privilege role; TLS if remote.
- [ ] Firewall open only 80/443 (and SSH from a restricted source).
- [ ] Rootless Podman, read-only container, tmpfs for `/tmp`.
- [ ] SELinux enforcing; do not disable it.
- [ ] Logs go to journald; no secrets in logs.
- [ ] Rate limiting at the edge/WAF in addition to the app's in-memory limit.
- [ ] Backups of `.env` and Postgres (once connected) stored encrypted off-host.
- [ ] Demo identities/billing are disabled; verify a direct POST to `/api/billing/demo-upgrade` returns 403.

---

## 10. Troubleshooting

| Symptom | Check |
|---|---|
| 502 from proxy | `podman ps`, `podman logs`, `curl 127.0.0.1:3014/api/health` |
| login loops | `NEXT_PUBLIC_APP_URL` must be the public HTTPS URL; cookie Secure matches |
| Google redirect mismatch | Redirect URI must exactly match the Google console value |
| Stripe checkout 400 | `STRIPE_PRICE_*` IDs, secret key, and mode (test vs live) must match |
| static assets 404 | `npm run build` must run `postbuild`; image must copy `.next/static` and `public` |
| analytics missing | build arg `NEXT_PUBLIC_POSTHOG_KEY` empty, or consent disabled |
| Postgres connection refused | Postgres not installed/connected in v1.0.0; expected. Do not fake it. |

---

## 11. One-command local test (for comparison)

```bash
npm install
npm run dev
# http://localhost:3014
```

The production path above is intentionally more involved. A simulation that pretends to be production
is worse than one that tells you exactly where the line is.
