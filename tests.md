# STEVEDORE — Test Strategy & Cases

**Version:** 1.1.0 · 2026-12-02
**Scope:** pre-launch verification of the local-first build and the documented production seams.
**Rule:** a check that only proves a page rendered is not a test. Tests prove state changed, and that
the terminal, charts, checks, and audit agree about the change.

---

## 1. Strategy

| Layer | Tool | What it proves | Gate |
|---|---|---|---|
| Static | `next build`, ESLint (if configured), `node --check` | imports, routes, syntax, server/client boundaries | required |
| Unit | `node --test tests/*.test.mjs` | pure sim, selectors, parsers, shell, graders, backup logic | required |
| Integration | `npm run smoke` + route handlers | auth redirects, demo cookie, entitlement gate, health, webhook shape | required |
| Manual functional | this document | end-to-end flows, destructive actions, states | P0 all pass |
| Visual | screenshots at 4 widths, diff review | layout fidelity, overflow, panel chrome | P0 all pass |
| A11y | keyboard-only, screen reader spot check, contrast scan | operable without mouse, announced state | P0 all pass |
| Performance | Lighthouse/DevTools on warm local | JS budget, LCP, long tasks | advisory, fail on >2× budget |
| Cross-browser | current Chrome, Firefox, Safari | terminal, fonts, charts | P0 all pass |

**Seed control:** every run starts from the documented seed (`0x5EED10DE`) and a known clock. A test
that needs a different state uses the seed override or the deterministic action sequence — never
clicking around until it looks right.

**Entry:** build passes, demo login works, no console errors on `/ops`. **Exit:** all P0 pass; P1
passed or waived with a logged reason; no open Sev-1/2; build + unit + smoke green; a11y/visual recorded.

## 2. Environments

| Env | Config | Use |
|---|---|---|
| Clean demo | no `.env.local`, `npm run dev` | default manual + smoke |
| Demo Pro | demo sign-in, demo activation | paywall, advanced tabs |
| Stripe test | `STRIPE_SECRET_KEY` + price IDs + webhook secret, `stripe listen` | checkout/webhook |
| Google test | OAuth test client, `AUTH_SECRET` | real OAuth flow |
| PostHog test | test project key | event payload audit |
| Production-like | `npm run build && npm start`, Podman image | headers, cookies, health |

Reset between suites: Settings → Simulation → Reset all progress (two-step), hard reload, clear
`stevedore:v1:*` for migration tests. Never reuse a dirty sim for a P0 evidence test.

## 3. Severity

- **Sev-1:** data loss, auth bypass, entitlement leak, host execution, secret exposure, payment
  charged incorrectly.
- **Sev-2:** P0 flow broken (cannot resolve incident, restore never completes, terminal unusable).
- **Sev-3:** P1 visual/state defect, misleading number, missing empty state. **Sev-4:** copy,
  spacing, non-blocking polish.

A failing chart that disagrees with terminal state is **Sev-2**: it breaks the core truth claim.

## 4. Auth & session

| ID | P | Precondition | Steps | Expected | Type |
|---|---|---|---|---|---|
| TC-AUTH-001 | P0 | no env keys | Open `/ops` unauthenticated | 302 to `/login?next=%2Fops`; after demo sign-in, lands on `/ops` | Integration |
| TC-AUTH-002 | P0 | clean demo | Click "Use demo identity" → Maya | Signed `stevedore_session` cookie HttpOnly, SameSite=Lax, 7d; avatar/name "Maya Chen"; plan Free | Manual |
| TC-AUTH-003 | P0 | signed in | DevTools → inspect cookie value → flip one char → reload `/ops` | Signature rejected, cookie cleared, redirect to login; no stack trace | Manual |
| TC-AUTH-004 | P0 | Google keys | Start Google sign-in, cancel consent | Returns to `/login` with a human error; no partial session | Manual |
| TC-AUTH-005 | P0 | Google keys | Complete OAuth; inspect network | Token exchange server-side only; no access token in URL or localStorage; state+PKCE verified | Manual |
| TC-AUTH-006 | P1 | signed in | Visit `/login?next=https://evil.example` then sign out | `next` rejected (same-origin only); lands `/`; no open redirect | Manual |
| TC-AUTH-007 | P1 | signed in | Settings → Sign out | Cookie deleted with matching attributes; `/ops` redirects; back button cannot restore session | Manual |
| TC-AUTH-008 | P1 | session >7d old (clock skew) | Load `/ops` | Expired session rejected; redirect; no stale identity flash | Unit (token) |

## 5. Paywall, entitlement, billing

| ID | P | Precondition | Steps | Expected | Type |
|---|---|---|---|---|---|
| TC-PAY-001 | P0 | Free demo | Open Module 2 lesson URL directly | Server returns locked page with outline + upgrade CTA; **paid body/solutions absent from HTML** | Integration |
| TC-PAY-002 | P0 | Free demo | Open incident #10 directly | Locked state; terminal not populated with paid scenario; upgrade CTA names what unlocks | Manual |
| TC-PAY-003 | P0 | Free demo | Complete Module 1 lesson 6 | Progress persists; Module 1 badge; next module remains locked | Manual |
| TC-PAY-004 | P0 | no Stripe keys | Click upgrade → demo activate → confirm | Explicit "demo activation" label; signed entitlement cookie; Pro badge; no card form rendered | Manual |
| TC-PAY-005 | P0 | Stripe test keys | Checkout with `4242…` | Success page verifies session server-side, sets entitlement, shows receipt summary; no raw session id in UI | Integration |
| TC-PAY-006 | P0 | Stripe test | Replay `checkout.session.completed` webhook 3× | Idempotent: one entitlement, one invoice record; subsequent replays no-op | Integration |
| TC-PAY-007 | P0 | Stripe test | Webhook with bad signature | 400, no state change, no secret in response | Integration |
| TC-PAY-008 | P1 | signed in | Tamper entitlement cookie plan → Pro | Rejected; falls back to Free; logged server-side | Manual |
| TC-PAY-009 | P1 | Pro | Cancel subscription in portal (test) | Copy states end-of-period; entitlement remains until `current_period_end`; no instant lockout | Manual |
| TC-PAY-010 | P1 | any | Load `/pricing` | Prices match env; no countdown; cancel-anytime copy; Team plan card shows 5 seats | Visual |

## 6. Shell, navigation, onboarding

| ID | P | Precondition | Steps | Expected |
|---|---|---|---|---|
| TC-SHELL-001 | P0 | signed in | Tab through sidebar, top bar, status bar | Visible focus on every control, logical order, no keyboard trap |
| TC-SHELL-002 | P0 | signed in | Press ⌘K → type "recovery" → Enter | Palette opens, fuzzy match, navigates; Esc restores focus |
| TC-SHELL-003 | P0 | signed in | Press `g` then `i` outside an input | Navigate to Incidents; sequence ignored while typing in input/terminal |
| TC-SHELL-004 | P1 | 390px | Open nav | Bottom nav 5 items + More; no horizontal page scroll; active item clear |
| TC-SHELL-005 | P0 | fresh learner | Complete shift handoff + tour | 8–10 steps, skippable, replayable from Help/Settings; choice of level does not lock content |
| TC-SHELL-006 | P1 | any | Load a bad `/ops/...` URL | Styled 404 with route back; no blank screen |

## 7. Simulation core

| ID | P | Precondition | Steps | Expected | Type |
|---|---|---|---|---|---|
| TC-SIM-001 | P0 | clean seed | Observe `/ops` for 5 ticks | Numbers change per tick; UTC clock advances; last-updated updates; no NaN/Infinity | Manual |
| TC-SIM-002 | P0 | live | Click Pause; wait 10s; resume | All panels freeze, "Paused" visible, no hidden interval; resume continues from paused clock (bounded catch-up) | Manual |
| TC-SIM-003 | P0 | live | Change range 15m → 7d | Every panel re-queries; x-axis + step change; point count ≤240; no reload flash | Manual |
| TC-SIM-004 | P0 | hidden tab | Hide tab 2 min, return | No backlog burst; one bounded tick; no duplicated events | Manual |
| TC-SIM-005 | P0 | clean seed | Reload page | State, progress, prefs restored; tick continues; no hydration mismatch warning | Integration |
| TC-SIM-006 | P0 | mutated state | Run same action sequence twice from same seed | Identical revision numbers, pod names, metric values, check results | Unit |
| TC-SIM-007 | P0 | n/a | Set `stevedore:v1:sim` version to 999 | Backup old payload + reset with explanation; no crash loop | Unit |
| TC-SIM-008 | P0 | 2h of play | Inspect localStorage size | <2MB; logs truncated first; app still loads; history capped | Manual |

## 8. Terminal

| ID | P | Precondition | Steps | Expected | Type |
|---|---|---|---|---|---|
| TC-TERM-001 | P0 | terminal | `kubectl get pods -n checkout` | Aligned table, real pod names from state, status/restarts/age, exit 0 | Unit + manual |
| TC-TERM-002 | P0 | crashing pod | `kubectl logs <pod> --previous` | Last lines of the crashed container, not current; if none, honest message | Unit |
| TC-TERM-003 | P0 | terminal | `kubectl describe pod <crashloop>` | Events, Conditions, Containers with last state, exit code, restarts, probes | Unit |
| TC-TERM-004 | P0 | terminal | Tab-complete command → subcommand → pod name | Completion works; no bogus suggestions; unknown resource returns no match | Manual |
| TC-TERM-005 | P0 | terminal | `kubectl logs -f deploy/checkout-api -n checkout`, Ctrl+C | Streaming indicator; lines append; Ctrl+C stops; no orphan interval after unmount | Manual |
| TC-TERM-006 | P0 | terminal | `kubectl scale deploy checkout-api --replicas=5 -n checkout` then `get pods` | 5 pods appear within ticks; Deploy/Command Center reflect it; event emitted | Unit |
| TC-TERM-007 | P0 | terminal | `rm -rf /` / `curl http://169.254.169.254` / backticks | No host or network access; command fails honestly or is unsupported; no injection | Manual |
| TC-TERM-008 | P0 | terminal | `kubectl get pods --bogus-flag` | Explicit unknown-flag error, non-zero exit, no silent ignore | Unit |
| TC-TERM-009 | P0 | terminal | `docker run --memory 32m` image known to exceed; `docker inspect` | Container OOM state + exit 137; inspect shows health/state; surfaces agree | Unit |
| TC-TERM-010 | P0 | terminal | `kubectl apply -f -` with heredoc, then `diff -f` | Creates resource; diff shows no changes; invalid manifest gives field-specific error | Unit |
| TC-TERM-011 | P1 | terminal | `history`, Ctrl+R, ↑ | Persistent capped history; reverse search; no duplicates of consecutive commands | Manual |
| TC-TERM-012 | P1 | 390px | Open terminal, tap key bar | Tab/Esc/Ctrl/arrows/pipe work; keyboard does not cover prompt after fit | Manual |
| TC-TERM-013 | P0 | terminal | Paste ANSI escape + very long line | Rendered safely, capped, no terminal corruption, no HTML injection | Unit |

## 9. Incidents, lessons, checks

| ID | P | Precondition | Steps | Expected |
|---|---|---|---|---|
| TC-INC-001 | P0 | Free demo | Open incident #1, run no commands, press Resolve | Disabled with reason listing failed checks and observed values |
| TC-INC-002 | P0 | incident #1 | Follow runbook/hints: inspect logs, fix env var | Checks pass; Resolve enabled; debrief shows root cause, XP, next incident |
| TC-INC-003 | P0 | incident #1 | Open hints in order | Nudge → strategy → concrete; no auto-reveal of answer; progress tracked |
| TC-INC-004 | P0 | incident #2 | Fix image tag typo | Registry/events/log evidence consistent; resolution produces events; pager clears |
| TC-INC-005 | P0 | incident #6 | Roll back wrong probe revision | Correct revision active; pods ready; 5xx recovers; audit entry + verification check |
| TC-INC-006 | P1 | incident #12 | Roll back to the wrong revision on purpose | Check fails with evidence ("revision 13 still active"); learner can recover |
| TC-INC-007 | P0 | any incident | Reload mid-incident | Status, acknowledged owner, commands history, checks preserved |
| TC-INC-008 | P0 | lesson lab | Submit with 2/3 pods ready | Specific failure with observed value + which pod/node and why |
| TC-EDU-001 | P0 | Free | Complete Module 1 all 6 lessons | XP, progress ring, badge; no duplicate XP on replay |
| TC-EDU-002 | P0 | Pro | Open a 90-min deep lab | Timer/estimated time shown; sticky lab panel on desktop; inline terminal on mobile |
| TC-EDU-003 | P1 | Pro | Start assessment, reload, resume | Time box persists fairly; no answer leakage; rubric visible on completion |
| TC-EDU-004 | P1 | completed modules | Open spaced review | Cards due with reason; 10–15 min drills; completion schedules next due date |

## 10. Logs, observability, charts

| ID | P | Precondition | Steps | Expected | Type |
|---|---|---|---|---|---|
| TC-LOG-001 | P0 | `/ops/observability?view=logs` | Filter `level:error service:checkout-api timeout` | Correct subset; histogram and table in sync; query errors point at position | Unit + manual |
| TC-LOG-002 | P0 | crashlooping pod | Toggle "Previous container" | Previous lines shown with correct container id/state; current tail resumes cleanly | Manual |
| TC-LOG-003 | P0 | logs view | Live tail 20s, then Pause | New lines append while streaming; pause freezes; "streaming" indicator truthful | Manual |
| TC-LOG-004 | P0 | logs view | Brush histogram range | Table + count update to selection; clear brush restores range | Manual |
| TC-LOG-005 | P0 | logs view | Create saved search + alert rule (error > 20/5m) | Fires alert once per window; visible in Alerts; acknowledge works; no duplicate pages | Manual |
| TC-LOG-006 | P0 | incident #11 | Inspect log gap | Retention banner shows dropped lines/volume; histogram gap matches evidence | Manual |
| TC-VIZ-001 | P0 | Command Center | Hover traffic chart | Shared crosshair, tooltip with unit + UTC + relative time + annotation | Manual |
| TC-VIZ-002 | P0 | any chart | Toggle "Table" from overflow | Semantic table matches rendered series values exactly; keyboard reachable | Manual |
| TC-VIZ-003 | P0 | any chart | Expand → Esc | Full-screen panel; Esc restores prior layout and focus | Manual |
| TC-VIZ-004 | P0 | traffic chart | Click annotation (deploy/incident/restore) | Opens underlying event/tab; annotation source matches action history | Manual |
| TC-VIZ-005 | P0 | node heatmap | Hover/click cell | Tooltip names node/pressure; click opens node drawer | Manual |
| TC-VIZ-006 | P0 | topology | Click region → cluster → service | Correct drill-down; edges reflect real service dependencies; no fake physics | Manual |
| TC-VIZ-007 | P0 | reduced motion on | Load Command Center | No path draw/easing; values appear instantly; live dot static or absent | Manual |
| TC-VIZ-008 | P1 | 1024/768/390 | Resize all dashboard pages | No overflow, no clipped axes, no overlapping legends; charts reflow | Visual |
| TC-VIZ-009 | P0 | paused | Wait, hover charts | No data changes; tooltips show frozen values; "paused" clear on every panel | Manual |
| TC-VIZ-010 | P0 | fresh empty range | Select range with no points | "No data in this range" + hint; axes retained; retry/range action present | Manual |

## 11. Rollbacks and deploys

| ID | P | Precondition | Steps | Expected |
|---|---|---|---|---|
| TC-RB-001 | P0 | Deploy | Start canary with known-good image | Pods rise per region; progress; events; Command Center reflects new replicas |
| TC-RB-002 | P0 | Deploy | Start rollout with known-bad image | Canary pods crash; rollout pauses; error visible; rollback offered with blast radius |
| TC-RB-003 | P0 | rollout paused | Abort | In-flight pods cleaned per strategy; previous revision serves; audit entry |
| TC-RB-004 | P0 | revisions | Roll back to revision N | New revision N+1 with old template; history not rewritten; verification checks pass |
| TC-RB-005 | P0 | revision diff | Compare current vs target | Image/probe/env/resource changes highlighted; unchanged noise not marked |
| TC-RB-006 | P0 | change freeze active | Start rollout | Blocked; override requires reason; reason appears in audit |
| TC-DEP-001 | P1 | Deploy | Promote 25 → 50 → 100 | Each step confirms blast radius; percentage + pods consistent; no skipping stages |

## 12. Backups, restore, DR

| ID | P | Precondition | Steps | Expected |
|---|---|---|---|---|
| TC-BKP-001 | P0 | Recovery | Run backup now on prod-use1 etcd | Running → verifying → succeeded; size/duration/checksum; coverage matrix updates; audit entry |
| TC-BKP-002 | P0 | Recovery | Force failure (expired credentials scenario) | Failed with human reason + log link; coverage shows stale; Command Center posture warns |
| TC-BKP-003 | P0 | verified point | Restore namespace to staging | Preflight → typed confirm → progress → verification report (counts, checksums, readiness, smoke) |
| TC-BKP-004 | P0 | restore | Deliberately target a conflicting namespace | Preflight blocks with explanation; no silent overwrite |
| TC-BKP-005 | P0 | partial failure scenario | Complete restore | Marked partial with failed objects listed; not "success"; audit reflects partial |
| TC-BKP-006 | P0 | point | Verify checksum after restore | Match/mismatch shown with actual vs expected; mismatch cannot be dismissed as success |
| TC-BKP-007 | P0 | Recovery | Run `etcdctl snapshot restore` in terminal | Same preflight/progress model as UI; typed confirmation; no instant magic |
| TC-BKP-008 | P1 | drill | Run "restore one namespace" DR drill | Timer, checklist, RPO/RTO measured, score + debrief; events emitted |
| TC-BKP-009 | P1 | Free | Open Recovery | Posture summary visible; policy/run actions gated with useful CTA, not blank |

## 13. Analytics, settings, mobile, accessibility

| ID | P | Steps | Expected |
|---|---|---|---|
| TC-AN-001 | P0 | No PostHog key; click through app | Zero network calls to PostHog; no console errors; no queued events |
| TC-AN-002 | P0 | Test key + consent on; run terminal commands | Events fire; `terminal_command_run` has family only; no args, log text, email, or query text |
| TC-AN-003 | P1 | Consent off, then on | No events before consent; opt-out honored; setting persists |
| TC-SET-001 | P0 | Change theme/density/reduced motion | Applies globally and immediately; persists after reload; charts re-render with tokens |
| TC-SET-002 | P0 | Reset simulation (two-step) | Progress, sim, backups, restore points, history cleared; auth cookie intact; confirmation names scope |
| TC-SET-003 | P1 | Export progress JSON | Valid JSON, versioned, no secrets; import round-trips or is clearly absent |
| TC-RESP-001 | P0 | 1440/1024/768/390 on all 10 tabs + settings | No horizontal page scroll; nav reachable; tables scroll; terminal usable; incident terminal opens as drawer |
| TC-A11Y-001 | P0 | Keyboard-only: login → dashboard → incident → terminal → paywall | All reachable/operable; focus visible; Esc closes overlays; no traps |
| TC-A11Y-002 | P0 | Screen reader spot check (VoiceOver/NVDA) | Landmarks, headings, labels; chart summary/table available; status announced; terminal completion announced |
| TC-A11Y-003 | P0 | Contrast scan of text/status pairs (both themes) | AA for body/UI; status has text; focus ring ≥3:1 |
| TC-VIS-001 | P0 | Screenshot every route at 1440 + 390 | Panel chrome consistent; no clipped content; visual diff reviewed and accepted |

## 14. Automation map

- **Unit (`tests/`):** sim determinism, tick/reconcile, probes/exit codes, revisions/rollback,
  log ring buffer + `--previous`, backup checksum/verify/preflight, coverage matrix, selectors +
  downsampling, PromQL-lite + log query parsers, shell tokenizer/parser and command smoke set,
  entitlement gate, progress/XP derivation.
- **Smoke (`scripts/smoke.mjs`):** `/`, `/pricing`, `/login` 200; `/ops` redirects; demo POST sets
  cookie; `/api/health` shape; no 500s.
- **Manual:** every P0 row above, executed on the clean demo env, recorded with screenshots and seed.
- **Production pre-flight:** build/start on port 3014, Podman image healthcheck, security headers,
  cookie flags with `NODE_ENV=production`, Google/Stripe in test mode.

## 15. Known test gaps (documented)

- No automated browser E2E runner or load test; the manual P0 matrix is the gate and load risk is proxy/API only.
- Stripe tests require test keys and `stripe listen`; the demo path is the default gate.
- Screen reader coverage is a spot check, not a full audit; follow-up after launch.


---

## 14. Execution record (v1.1.0, 2026-12-02)

| Gate | Command | Result |
|---|---|---|
| Production build | `npm run build` | PASS — Next.js 16.4.6, standalone output prepared |
| Unit/integration | `npm test` | PASS — 12/12 tests |
| Seed invariants | `tests/engine.test.mjs` | PASS — 5 clusters, 26 nodes, 187 pods, 3 active incidents |
| Incidents | `tests/incidents.test.mjs` | PASS — all 20 documented fix paths |
| Lessons | `tests/lessons.test.mjs` | PASS — all 72 solution paths |
| New features | `tests/drills.test.mjs`, engine Game Day test | PASS — 12 drills valid; Game Day mutates state + audit |
| New feature UI | browser / axe | PASS — Game Day run + history, postmortem save/export, drill answer + review, 0 axe violations |
| Terminal | `tests/engine.test.mjs` | PASS — `kubectl get pods` + previous logs |
| Smoke | `npm run smoke` | PASS — health, landing, login, pricing, ops, incidents, terminal, academy |
| Browser regression | `scripts/full-smoke.mjs` | PASS — all routes incl. Game Day/Postmortems/Drill Deck, 72 lessons, 20 incidents, 5 extras, mobile, light; 0 console errors |
| Production start | `npm start` | PASS — standalone server on 3014, static assets present, demo login |
| Internal docs not served | `curl /overview.html`, `/production.md` | PASS — both 404 from the app |
| Security headers | `curl -I /` | PASS — CSP frame/base/object, X-Frame-Options DENY, Referrer-Policy |
| Demo hardening | POST with Stripe/Google env | PASS — demo upgrade 403 with Stripe; demo login 403 with Google |
| Open redirect | `/login?next=https://example.com` | PASS — lands `/ops` |
| Accessibility | axe-core WCAG 2.1 A/AA | PASS — 0 violations on core dark pages, 21 light pages, landing/pricing/login/mobile, and new feature pages |
| Known gaps | — | live Google/Stripe/PostHog unverified; capstones self-attested; Postgres not connected |


---

## 15. v1.1.0 feature cases

### TC-OPS-001 — Game Day pod kill

- Given a Pro session, open `/ops/game-day`.
- Select **Kill a pod**, `prod-use1`, `checkout-api`.
- Assert the blast-radius preview names one pod.
- Confirm **Run experiment**.
- Then: a `gameDays` row exists, a pod is `CrashLoopBackOff`, a `GameDayStarted` event exists,
  an audit entry exists, and the toast says the incident queue is ready.
- **Result:** pass (`tests/engine.test.mjs`; browser check).

### TC-OPS-002 — Postmortem draft

- Given a Pro session, open `/ops/incidents/inc-01/postmortem`.
- Assert title/summary/impact/detection are prefilled from the incident.
- Add an action item with owner/due/status, save.
- Assert `progress.postmortems['inc-01']` exists, completeness updates, and the postmortem index
  lists the draft.
- Export/copy Markdown; assert the title, root cause, and action appear.
- **Result:** pass (browser check).

### TC-EDU-004 — Drill deck

- Given a Pro session, open `/ops/academy/review`.
- Assert 12 drills, due count, and a 4-card session.
- Answer one, submit, assert explanation + XP once; reload and assert the review persists and the
  next due date is spaced.
- **Result:** pass (`tests/drills.test.mjs`; browser check).
