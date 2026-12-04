# STEVEDORE — Design System & Product Design

**Version:** 1.1.0 · 2026-12-02
**Concept:** the night shift at a well-run port.
**Rule:** every pixel has a job. If it doesn't help someone make an operational decision, it's out.

---

## 1. Brand

STEVEDORE is the person who loads and unloads ships. The name is insider, a little salty, and
impossible to confuse with "KubeLearn Pro." The product is the internal tool a platform team would
actually build for itself, if that team had taste and a budget for typography.

**Positioning line:** *The container ops simulator. 100 hours. Real consequences.*
**Tagline:** *The pager is fake. The muscle memory isn't.*

**Personality:** senior SRE who has been on call too many times. Calm under pressure, specific,
dry, generous with the thing you actually needed to know. Never a hype man. Never a course seller.

**Visual motifs**

- hairline rules, corner ticks, coordinate labels, status LEDs;
- monospace metadata at 11px with letter-spacing, tabular figures;
- shipping-container corrugation as a faint hero texture only (never inside the console);
- a blueprint grid in empty states, not as page wallpaper;
- sharp corners, honest borders, almost no shadow;
- dark green-black canvas, signal lime for healthy/action, coral for danger.

**Anti-motifs:** purple gradients, glassmorphism, floating 3D blobs, stock photos, emoji icons,
pill-shaped everything, gradient hero KPI cards, fake "AI insights," decorative sparkles.

**Logo:** `STEVEDORE` in Archivo 800, tight tracking (-0.03em), with a small glyph of three offset
rectangles (container stack / crane hook) to the left. Optional `//` separator in metadata contexts:
`STEVEDORE // OPS`. The glyph must work at 16px favicon and as a single-colour mark.

## 2. Voice and writing

Talk like a friend who happens to be a staff SRE. Short sentences. Specific nouns. Dry, never goofy.
No "welcome to your learning journey," no "unlock your potential," no exclamation marks in errors.

**Rules**

1. Lead with the fact, then the consequence, then the action.
2. Name the resource, region, revision, or number. "Checkout is 502ing in prod-use1" beats "there
   may be an issue."
3. Humour is allowed when it releases tension, not when it hides information.
4. Never blame the learner. Blame the system, the config, or the missing guardrail.
5. Buttons say what they do: "Roll back to revision 12," not "Submit."
6. Empty states are honest and useful. Error states say what failed and how to retry.
7. Paywalls are plain: what's locked, what it costs, how to cancel.

**Samples**

> SEV2 · prod-use1 · checkout-api
> **Checkout is returning 502s for ~18% of requests.**
> The payment team says it started right after the 14:02 deploy. The deploy says it succeeded.
> One of them is lying. Error budget: 41 minutes. Go.

> A 502 usually means the proxy couldn't reach a healthy backend. Before you touch the deployment,
> check whether the Service actually has endpoints.

> No incidents. The platform is quiet. Statistically, this is when someone pushes to main without
> reading the diff.

> You've hit the edge of the free dock. The next 66 labs, 18 incidents, the multi-region deploy
> console, the log explorer, and the recovery lab are on Pro. $24/month, cancel whenever. No
> "growth hack" countdown, promise.

> Root cause: the readiness probe pointed at `/healthz`; the app serves `/health`. Kubernetes did
> exactly what you told it to do. That's the recurring theme.

## 3. Design tokens

Tokens live in `app/globals.css` as CSS custom properties and are mirrored in
`lib/viz/palette.js` for SVG. No component hard-codes a hex value.

### 3.1 Dark theme (default) — "night shift"

| Token | Value | Use |
|---|---|---|
| `--canvas` | `#0B0F0E` | page background |
| `--surface` | `#111715` | cards, panels, table body |
| `--raised` | `#17201C` | drawers, popovers, hover rows |
| `--overlay` | `#1D2723` | modals, tooltips, command palette |
| `--ink` | `#ECF0E9` | primary text |
| `--ink-2` | `#A7B4AA` | secondary text |
| `--ink-3` | `#738077` | muted, axis labels, metadata |
| `--rule` | `#26322C` | hairline borders, grid lines |
| `--rule-strong` | `#34443B` | inputs, focused borders |
| `--signal` | `#C8F169` | primary action, healthy |
| `--signal-hover` | `#D6F88A` | hover |
| `--on-signal` | `#10150F` | text on signal |
| `--amber` | `#F2B84B` | warning, degraded, pending |
| `--coral` | `#FF6F61` | critical, destructive, 5xx |
| `--ice` | `#7CC7E8` | info, latency, links |
| `--signal-dim` | `rgba(200,241,105,0.12)` | selected tint |
| `--coral-dim` | `rgba(255,111,97,0.12)` | critical tint |
| `--amber-dim` | `rgba(242,184,75,0.12)` | warning tint |
| `--ice-dim` | `rgba(124,199,232,0.12)` | info tint |
| `--shadow-overlay` | `0 18px 48px rgba(0,0,0,0.45)` | modals/popovers only |

### 3.2 Light theme — "blueprint"

| Token | Value | Use |
|---|---|---|
| `--canvas` | `#F4F1E8` | page background (warm paper) |
| `--surface` | `#FBF9F2` | cards, panels |
| `--raised` | `#F0EBDD` | drawers, hover rows |
| `--overlay` | `#FFFDF7` | modals, tooltips |
| `--ink` | `#131A16` | primary text |
| `--ink-2` | `#48534C` | secondary text |
| `--ink-3` | `#6B756D` | muted |
| `--rule` | `#D8D2C2` | hairlines |
| `--rule-strong` | `#BDB6A3` | inputs |
| `--signal` | `#3F6B18` | primary action, healthy (AA on light) |
| `--signal-hover` | `#4E7F22` | hover |
| `--on-signal` | `#F7F5EC` | text on signal |
| `--signal-dim` | `rgba(63,107,24,0.10)` | selected tint |
| `--amber` | `#9A6A12` | warning |
| `--amber-dim` | `rgba(154,106,18,0.10)` | warning tint |
| `--coral` | `#B23A2E` | critical |
| `--coral-dim` | `rgba(178,58,46,0.10)` | critical tint |
| `--ice` | `#23657F` | info, latency |
| `--ice-dim` | `rgba(35,101,127,0.10)` | info tint |
| `--shadow-overlay` | `0 18px 48px rgba(19,26,22,0.16)` | modals/popovers only |

Status is never colour alone: dot + label + icon where space allows. Chart series are a separate
palette from status.

**Series palette (colour-blind-aware, always labelled):**
`#C8F169` lime · `#7CC7E8` ice · `#F2B84B` amber · `#FF6F61` coral · `#9BC48A` sage · `#9AA9B2`
steel · `#D9936A` clay. In light theme the same hues darken to maintain 3:1 against `--surface`;
patterns (dash/dot) are available as a legend toggle for grayscale printing.

### 3.3 Typography

| Role | Family | Weight | Size / line | Notes |
|---|---|---|---|---|
| Display | Archivo | 800 | 44–64 / 1.02 | landing hero, tight -0.03em |
| H1 | Archivo | 700 | 28–32 / 1.1 | page titles |
| H2 | Archivo | 600 | 20–22 / 1.2 | panel group titles |
| H3 | Archivo | 600 | 16 / 1.3 | card titles |
| UI/body | Archivo | 400/500 | 14–16 / 1.55 | controls 13–14 |
| Body long-form | Source Serif 4 | 400 | 17–18 / 1.7 | lesson prose only, max 68ch |
| Data/table | IBM Plex Mono | 400/500 | 12–13 / 1.45 | tabular figures |
| Label | IBM Plex Mono | 500 | 11 / 1.2 | uppercase, +0.08em tracking |
| Terminal | IBM Plex Mono | 400 | 13–14 / 1.35 | xterm font family |

Self-host `@fontsource-variable/archivo`, `@fontsource/ibm-plex-mono`,
`@fontsource/source-serif-4`. Fallbacks: `system-ui`, `ui-monospace`, `Georgia`.
Headings sentence case. Numbers in tables and KPIs use `font-variant-numeric: tabular-nums`.

### 3.4 Spacing, grid, shape

- Base unit **4px**: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64.
- Page gutters: 24 (mobile) / 32 (tablet) / 40 (desktop). Max content width 1440.
- 12-column grid, 16px gutter, 8px panel padding grid. Command Center uses asymmetric spans
  (8/4, 5/4/3) but stays on the same columns.
- Radii: **2px** inputs/chips, **4px** cards/buttons/modals, **0** tables/terminal.
- Borders: 1px `--rule`; selected = 2px left rule or inset 1px `--signal` ring, never a glow.
- Shadows: only `--shadow-overlay` on modals/popovers; panels are flat.
- Z-index: base 0, sticky 10, drawer 40, modal 50, palette 60, toast 70, tour 80.

## 4. Components

Every component below ships with states `default / hover / active / focus-visible / disabled /
loading / error`, and keyboard behaviour. Focus ring: 2px `--signal` + 2px offset. Minimum target 44px
in touch layouts (32px allowed in dense desktop tables).

**Buttons.** Primary (signal fill, on-signal text), secondary (1px rule, ink), ghost (text only),
danger (coral fill or coral outline for destructive confirm). 32px dense / 40px default / 44px touch.
Loading keeps width, swaps label for a 3-dot mono indicator. Never disable without a reason string.

**Inputs / selects / textareas.** 1px `--rule-strong`, 2px radius, 36px height, mono for numeric and
query inputs. Label above (mono 11px), hint below (`--ink-3`), error below in coral with
`aria-describedby`. Validate on blur/submit, not per keystroke.

**Segmented control.** Time range, view switch, density. 2px radius container, selected segment gets
`--raised` + signal underline. Arrow keys move selection.

**Badges / status chips.** Dot + label, 20px tall, mono 11px. Severity: SEV1 coral filled, SEV2 coral
outline, SEV3 amber, SEV4 muted. Plans: Free muted, Pro lime outline, Team ice outline.

**Tabs.** Underline style, 2px signal underline on active, `role="tablist"`, arrows + Home/End.

**Tables.** Sticky header (`--surface`), 36–40px rows, hairline row rules, hover `--raised`, selected
row signal-dim + 2px left rule, row focus visible, sort affordance in header, horizontal scroll with
a sticky first column on mobile. Numbers right-aligned, mono, tabular. Empty row state inside the
table body, not a separate blank card.

**Drawers.** Right side, 420–560px, `--raised`, hairline left border, focus trap, Esc closes, restore
focus. On mobile: full-width bottom sheet at 90vh.

**Modals.** Max 560px (confirm) / 720px (wizard), `--overlay`, one shadow, header + body + footer
with actions right-aligned. Destructive confirm requires typing the resource name.

**Toasts.** Bottom-right, `--overlay`, 1px rule, 160ms slide, 5s auto-dismiss, pause on hover, max 3
stacked. Success = lime left rule, error = coral, info = ice.

**Command palette (⌘K).** Centered overlay, fuzzy search over routes, actions, resources, lessons.
Groups: Navigate / Actions / Resources / Help. Keyboard only is complete; Esc closes.

**Domain components** (anatomy, states, keyboard):

| Component | Anatomy | States | Keyboard |
|---|---|---|---|
| Panel frame | 1px border, 6px header strip, title + unit + range + overflow, body | default/hover/focus/loading/empty/error/paused | Enter opens overflow; `e` expands; Esc restores |
| Log explorer | sticky query bar, level/stream chips, histogram, virtual rows, detail pane | empty/loading/streaming/paused/error/dropped-lines | `/` focus query; ↑↓ rows; Enter expands; Esc closes pane |
| Health timeline | probe bands, restart ticks, OOM diamonds, time axis | healthy/degraded/unknown/loading | ←→ steps time; Enter opens event |
| Revision diff | two-column manifest, changed-line emphasis, callouts | identical/changed/conflict/loading | ↑↓ hunks; `s` side-by-side toggle |
| Coverage matrix | cluster × data-class grid, age + status cell | covered/stale/missing/never-run | arrows move cells; Enter opens policy/run |
| RPO/RTO gauge | target vs actual bullet, verdict label | within/at-risk/breached/unknown | focus reads summary; Enter opens details |
| Restore wizard | step rail, preflight list, typed confirm, progress, verification report | preflight/blocked/confirming/running/partial/failed/succeeded | Tab through steps; Esc aborts before confirm |
| Rollback sheet | revision picker, diff, blast radius, typed confirm | loading/ready/unsafe/confirming/running | ↑↓ revisions; Enter selects; Esc cancels |
| State/severity chips | dot + label + optional icon, mono 11px | running/waiting/terminated; SEV1–4 | focus readable; title/aria-label always present |
| SLO burn chart | burn line, fast/slow windows, budget band, projection | loading/empty/healthy/burning/breached | crosshair arrows; table toggle |

## 5. Visualization system

## 5. Visualization system

**18+ state-driven visual types** (all required at launch):

| # | Type | Primary use | Interaction |
|---|---|---|---|
| 1 | KPI stat card | availability, budget, p99, ready pods | hover delta window, click opens source |
| 2 | Time-series line/area | traffic, 5xx, latency, CPU, memory | crosshair, legend toggle, annotations |
| 3 | Stacked bars | traffic/errors by region, pods by state | hover segment, click filters |
| 4 | Sparkline | tables, KPI cards, node rows | hover value only |
| 5 | Donut / segmented bar | pod state, scan severity, rollout health | click segment filters |
| 6 | Heatmap | node × CPU/mem/disk, pod state over time | hover cell, click drawer |
| 7 | Gauge / bullet | error budget, RPO/RTO, headroom, disk | threshold labels, table fallback |
| 8 | Topology graph | region → cluster → namespace → service → pod | click node, hover edge, zoom |
| 9 | Node/pod matrix | pods per node, pressure | hover pods, click node |
| 10 | Incident timeline | alert/ack/action/resolution markers | click marker → event |
| 11 | Health timeline | probe results, restarts, OOM, state changes | hover time, click event |
| 12 | Rollout pipeline | stages, canary %, revisions | pause/promote/abort from panel |
| 13 | Revision diff | manifest changes, image/probe/resources | side-by-side toggle |
| 14 | Log histogram | volume by level over time | brush to narrow window |
| 15 | Trace waterfall | spans, services, critical path | click span → detail |
| 16 | Coverage matrix + restore progress | backup posture, restore verification | cell → policy/run |
| 17 | Region status map/grid | region health, latency, failover | click region |
| 18 | Terminal output | kubectl/docker tables, ANSI, streaming | copy, select, search |
| 19 | SLO burn chart | budget burn fast/slow + projection | range + hover |
| 20 | Diff/summary tables | run results, verification checks | sort, expand |

**Chart tokens.** Plot grid 1px `--rule`; axis text `--ink-3` 10–11px mono; tooltip `--overlay` 1px
rule; threshold dashed 4/4; annotation marker 6px diamond; area fill max 6% opacity; no gradients
elsewhere; no drop shadows; no 3D.

**Axes and units.** Every axis has a unit (`req/s`, `ms`, `%`, `GiB`, `pods`, `bytes`). Counts use a
zero baseline; latency starts at zero; never truncate an axis without a visible break label. Time
axis is UTC, tooltip shows relative + UTC. Max one y-axis unless explicitly labelled dual.

**Panel chrome.** 1px border, 6px header strip with title (13px Archivo 600), unit (mono 11px),
timeframe hint, overflow menu (expand, copy link, open source tab, view as table). Hover reveals
actions; focus ring on the frame. No fake drag handles — panels are not draggable at launch.

**Crosshair + tooltip.** Shared crosshair across panels in one view. Tooltip: series label, value +
unit, timestamp (UTC + relative), annotation if any. Keyboard: focus panel, arrow keys step points,
Esc exits.

**Legend.** Click toggles; shift-click isolates; "show all" resets. Table fallback sits below the
chart and is always available via the overflow menu and a visible "Table" toggle.

**Annotations.** deploy = lime tick, incident = coral bar, restore = ice tick, alert = amber tick.
Hover reads the event; click deep-links. Annotations come from state, never a hard-coded list.

**Loading / empty / error.** Skeleton preserves axes and panel size. Empty: "No data in this range"
plus a range hint and the action that would create data. Error: what failed, `Retry`, and a link to
the source tab. Never a blank panel, never a spinner-only panel.

**Downsampling.** Aggregation in selectors: ≤240 points, min/max-per-bucket for latency and counts-
per-bucket for rates. Charts and tests consume the same selector output. Canvas only if a matrix or
topology exceeds ~1,500 SVG nodes.

## 6. Live data contract

- Simulation ticks every **3s** while visible; all panels update on tick.
- Global controls: range `15m / 1h / 6h / 24h / 7d`, `Live` / `Paused`, last-updated timestamp, live
  dot (2px, slow opacity breathing only while live).
- Changing range re-queries the same state; it never regenerates data.
- Pause freezes every panel and shows a visible "Paused" chip in the shell and on chart frames.
- Hover pauses tooltip values, not the simulation, unless the user clicks Pause.
- No random walk in the UI. Noise lives in the seeded simulation.
- Reduced motion: no path drawing, no bar easing; values update instantly.
- Hidden tab pauses ticks; returning does one bounded catch-up tick.

## 7. Motion

| Motion | Duration / easing | Notes |
|---|---|---|
| Chart first draw | 400ms once per mount | stroke-dashoffset; disabled by reduced motion |
| Live value/bar transition | 1.2–2s ease-out | bars/lines only; no bounce |
| Pod/status change | 160ms fade | no sliding |
| Toast in/out | 160ms / 120ms | auto-dismiss 5s, pause hover |
| Drawer/modal | 180ms ease-out | overlay fade 120ms |
| Command palette | 120ms scale/fade | no spring |
| Live dot | 2.4s opacity 1→0.45→1 | only while live |

No looping decorative animation. No animation when paused or hidden. `prefers-reduced-motion`
removes all transforms and path drawing; state changes are instant.

## 8. Responsive

| Breakpoint | Layout |
|---|---|
| ≥1280 | 12-col console, sidebar 232px expanded, status bar visible |
| 1024–1279 | sidebar 64px icon rail with tooltips, 8-col content, charts 2-up |
| 768–1023 | top bar + slide-over nav, 4-col content, tables scroll, incident 1-col with terminal drawer |
| <768 | bottom nav (Command Center, Incidents, Workloads, Terminal, More), compact range control, cards stack, terminal full-screen with key bar |
| 390 | minimum supported width; no horizontal page scroll; tables scroll internally; 44px targets |

Mobile terminal key bar: Esc, Tab, Ctrl, ↑ ↓ ← →, `|`, `-`, `/`, Hide keyboard. Incident workspace
gets a sticky "Open terminal" button that opens a full-height drawer.

## 9. Accessibility

- Skip link; landmarks (`header/nav/main/aside/footer`); one `h1` per page; logical heading order.
- Focus visible everywhere (2px signal, 2px offset); dialogs trap focus and restore it on close.
- All icon buttons have `aria-label`; status has text, not colour only; charts have `role="img"` +
  summary and a data-table fallback.
- Terminal: `screenReaderMode` support, polite `aria-live` completion announcements, high-contrast
  theme, copy works without mouse.
- Contrast AA (4.5:1 body, 3:1 large/UI). Signal lime on canvas is used for text sparingly and
  checked per pair. Coral/amber text is always paired with a label.
- Forms: label + hint + inline error + `aria-describedby`; errors announced; no keystroke validation.
- Keyboard: ⌘K palette, `g` `d/i/c/w/t/a/r` navigation when not in an input, `?` shortcuts, `/`
  focus search, Esc closes, arrows navigate tables/tabs.
- Reduced motion honored; no timed content changes that require motion to understand.

## 10. Page-by-page design

### 10.1 Landing `/`
Editorial hero, left: wordmark, one-liner, "100 hours. 72 labs. 20 incidents. One platform." CTA
"Start the free shift" + "See the console". Right: a real, live-ish dashboard sample (static seed
rendered by the same chart components) with a terminal strip underneath. Below: the problem in
three honest columns, the 100-hour path as a map, a sample incident with real copy, three screenshots
(Command Center, Logs, Recovery), pricing summary, FAQ, footer with "This is a simulation" note.
No stock photos, no fake logos, no testimonials. Corrugation texture only behind the hero.

### 10.2 Login `/login`
Split: left is the handoff note ("You're the new SRE. The last one left a note. It's not great."),
right is the auth card. Google button (when configured) + "Use demo identity" with two personas
(Maya Chen — SRE II, Sam Rivera — Platform Engineer). Honest disclaimer: demo mode has no password
and no real account. Error states inline, no redirect loops.

### 10.3 Pricing `/pricing`
Three plan columns with the Pro card visually dominant (2px signal border, not a gradient). Feature
comparison table (free vs pro vs team) with exact counts. FAQ: what's simulated, cancel anytime,
what happens to progress, team seats. Prices from env. No countdown, no "only 3 spots."

### 10.4 Console shell `/ops/*`
Left sidebar: wordmark glyph, 10 nav items with lock badges + academy progress ring, collapse
control. Top bar: breadcrumb/context, cluster selector, global range, live/pause, ⌘K, notifications,
avatar/plan. Bottom status bar: context, API latency (simulated), UTC clock, sim connection, backup
age, build SHA. Status bar is always truthful; if the sim is paused it says so.

### 10.5 Command Center `/ops`
Asymmetric 12-col NOC wall. KPI strip full width (8 cards). Row: traffic/errors 8 cols, incident rail
4. Row: cluster pulse (5 region cards), error budget, backup posture. Row: container health strip +
node heatmap + log anomaly. Row: rollout strip + event stream + shift checklist. Panel chrome
everywhere; global range affects all; annotations on the traffic chart. Fresh state: "Nothing is on
fire. That won't last." + start first incident.

### 10.6 Incidents
Queue: filter bar (severity/status/region/service/free-pro), dense table with severity chip, age,
owner, status, gated badge. Workspace: 7/5 split. Left: header with status transitions, sitrep,
signals grid (sparklines, log excerpts, health timeline, revisions, backup age), hint ladder
(nudge → strategy → concrete), runbook excerpt, checks with observed values. Right: embedded
terminal with incident context, shared history, command-of-the-moment hint. Mobile: tabs
(Situation/Signals/Terminal/Checks) with sticky terminal button.

### 10.7 Clusters
Region topology strip at top (SVG, clickable, status LEDs, latency arcs), cluster cards, node/pod
matrix (rows = nodes, cells = pod slots, pressure tint + label), control-plane panel, node table,
namespace quota table, event list. Node drawer: conditions, kubelet/crictl, top pods, eviction
history, last 20 events, cordon/drain/uncordon with preview. Unsafe actions disabled with reason.

### 10.8 Workloads
Toolbar: cluster/namespace/kind/status/search + saved view chips. Dense table (name, kind, ns,
cluster, ready, status, image:tag, restarts, CPU/mem, age). Detail route with sticky sub-nav:
Overview, Pods, Health, Revisions, Logs, Metrics, YAML, Config. Health is the hero: probe bands,
restart timeline, last exit code, OOM history, "what changed" strip. Revisions: history table +
diff + rollback sheet. Logs: filters, tail, previous toggle, download, link to explorer.

### 10.9 Deploy
Service selector with current/desired version per region. Rollout pipeline: stage bars, canary
percentage, revision chips, pause/promote/abort controls. Start-rollout wizard: image tag, strategy,
regions, canary steps, preflight (scan, backup age, PDB, capacity), pod-count preview, confirm.
Revision history + diff + rollback sheet with blast radius. Recent rollouts table. Change-freeze
banner with audited override reason.

### 10.10 Registry
Repo list left (searchable), image table (tag, digest, size, layers, pushed/pulled, scan, owner),
detail drawer with layer stack, base image, labels, package counts, CVE table, provenance. Deploy
action pre-fills Deploy. Copy digest with toast. Scan severity uses donut + counts, not colour alone.

### 10.11 Observability
Left rail: Metrics / Logs / Traces / SLOs / Alerts (URL `?view=`). Metrics: PromQL-lite bar,
autocomplete, parse error inline, instant/range, chart + results table. Logs: histogram with brush,
query bar (sticky), facets (cluster/ns/workload/pod/container/level/stream), live tail, previous
toggle, expandable rows with fields, saved searches, alert rules, retention banner. Traces: list +
waterfall + span detail. SLOs: objective cards, burn chart, 30-day trend. Alerts: firing/pending/
resolved, acknowledge, silence 1h, incident link.

### 10.12 Recovery
First: "Are we recoverable?" verdict (lime/amber/coral) + RPO/RTO gauges + next backups. Coverage
matrix (clusters × etcd/PVC/registry/config/secrets), clickable cells. Tabs: Policies / Runs /
Restore points / Drills / Audit. Restore wizard is a full page state machine: point → target →
preflight → typed confirm → progress → verification report (counts, checksums, readiness, smoke).
Failed/partial states are explicit. Free users see posture summary + paywall, not a blank page.

### 10.13 Terminal
Near-full-bleed, 1px frame, header with context + font size + clear + reset + help, optional right
rail with context and cheatsheet (collapsible). Status line: session, context, streaming indicator.
Mobile key bar. Welcome banner states "simulated cluster" and the first three suggested commands.

### 10.14 Academy
Path page: 12 module cards with promise, time, difficulty, free/pro, progress. Module page: concept,
lessons, incidents, badge, time. Lesson page: editorial 68ch prose in Source Serif 4, sticky lab
panel on desktop (checks + terminal), inline terminal on mobile. Capstone and assessment pages use a
brief → work → checks → debrief layout with a timer where applicable. Locked pages show the outline
and exact unlock CTA.

### 10.15 Settings
Sections: Profile / Plan / Appearance / Analytics / Notifications / Simulation / Shortcuts / About.
Two-column form on desktop, single on mobile. Appearance changes apply immediately with a preview.
Reset simulation is a two-step confirm naming what is erased. Analytics explains what is collected
in plain language.

## 11. Design QA checklist

- [ ] Every panel has title, unit, range, and overflow.
- [ ] Every chart is fed by a selector and has a data-table fallback.
- [ ] No hard-coded number in a component.
- [ ] Empty/loading/error/paused/locked states exist on every data surface.
- [ ] 1440/1024/768/390 screenshots pass without overflow.
- [ ] Keyboard-only path: sign in → nav → incident → terminal → paywall.
- [ ] Focus visible, dialogs trap/restore, Esc works.
- [ ] Contrast AA verified for text and status pairs.
- [ ] Reduced motion removes drawing/easing.
- [ ] No colour-only status; every chip has text.
- [ ] Buttons say the action; no dead controls; no "coming soon."
- [ ] Copy read aloud passes the "friend, not press release" test.


---

## 17. Audit outcome (v1.0.0)

The live app was audited with axe-core WCAG 2.1 A/AA in both themes and at 390px. All 13 core console
pages pass in dark mode; all 21 audited pages pass contrast in light mode. The fixes and remaining
risks are recorded in [`design_review.md`](design_review.md). Key changes: stronger muted text tokens,
dark-surface text overrides for code/terminal surfaces, proper form labels, valid `<dl>` semantics,
focusable log regions, `role="group"` for interactive heatmaps, and a real lock treatment instead of
dimming whole rows.
