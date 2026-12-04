# STEVEDORE — Design & UX Audit

**Version:** 1.0.0 · 2026-12-02
**Method:** live browser screenshots at 1440×1000 and 390×844, axe-core WCAG 2.1 A/AA scans
(dark + light), keyboard/flow checks, and a manual SRE-tooling review against Granfana/k9s/Lens/
Argo/Loki patterns — not their skins.

---

## 1. What was audited

- Landing, login, pricing.
- Command Center, Incidents queue/workspace, Clusters/detail, Workloads/detail, Deploy, Registry,
  Observability (Metrics/Logs/Traces/SLOs/Alerts), Recovery, Terminal, Academy/module/lesson, Settings.
- Both themes, mobile 390px, paywall/free gating, demo upgrade, incident solve, lesson completion,
  command palette, product tour, terminal commands, production standalone start.

## 2. Findings and fixes

| Finding | Impact | Fix |
|---|---|---|
| Muted text failed AA on dark panels (121 nodes on Command Center) | Readability, trust | Raised dark `--ink-3` to `#87978c`; light to `#5f6a61` |
| Light theme amber/SEV text failed contrast | Status unreadable | Darkened light `--amber` to `#87590d`; explicit coverage-cell colours |
| Dark code/terminal surfaces inherited light theme text | Unreadable in light mode | Fixed dark-surface colours for `.code`, query bar, hero terminal, incident logs, terminal bar |
| Heatmap/coverage cells were buttons inside `role="img"` | Invalid nested interactive | Changed to `role="group"` |
| Deploy selects had no accessible names | Screen-reader blocker | Added `htmlFor`/`id` on service, tag, canary; labelled strategy group |
| `<dt>`/`<dd>` used inside `<div>` | Invalid list semantics | Converted all `.kv` blocks to `<dl>` |
| Log explorer scroll region not focusable | Keyboard blocker | Added `role="region"`, `aria-label`, `tabIndex=0` |
| Locked Academy rows used opacity 0.78 | 88 contrast failures | Replaced dimming with a distinct background; lock badge carries meaning |
| Landing hero terminal dark surface contradicted light theme | Visual break | Explicit dark-surface text tokens |
| Demo identity path could exist when Google OAuth is configured | Security/trust | Demo disabled by default when Google is configured; `ALLOW_DEMO=true` to override |
| Demo billing could bypass Stripe | Revenue/security | Demo billing disabled when Stripe is configured; `ALLOW_DEMO_BILLING=true` to override |
| `?next=` was used without validation | Open redirect | Only relative paths beginning with a single `/` are allowed |
| Standalone `npm start` served no static assets | Production break | `postbuild` copies `.next/static` + `public`; start uses standalone server |
| Secure cookies on localhost production | Login silently failed | `Secure` only when app URL is HTTPS (or explicit `COOKIE_SECURE`) |
| Log histogram looked empty | Dashboard felt fake | Reads full recent log buffer; seeded logs spread over the hour |
| Mobile terminal showed giant ASCII banner | Unusable at 390px | Suppressed on narrow widths; short banner; key bar kept in view |
| Registry team label ran into repo name | Scanning cost | Team moved to its own block |
| Demo/silenced alerts still appeared | Notification distrust | Silenced alerts filtered until the silence expires |
| Academy filter chips were decorative | Fake control | Implemented All/Free/Containers/Operations filtering |
| Topbar range and Observability range could disagree | Data trust | Observability uses the global range state |

## 3. Accessibility result

Axe-core, WCAG 2.1 A/AA, `color-contrast` and general rules:

- **13 core pages, dark**: 0 violations (login, Command Center, incident, clusters, workloads,
  registry, logs, terminal, academy, settings, pricing, deploy, recovery).
- **New v1.1.0 features**: Game Day, postmortem editor, postmortem index, and drill deck — 0 axe violations.
- **21 pages, light**: 0 contrast violations (dashboard, incidents, incident, clusters, cluster,
  workloads, workload, deploy, registry, metrics, logs, traces, SLOs, recovery, terminal, academy,
  module, lesson, settings, pricing, landing).
- Keyboard: skip link, modal focus trap, Escape close, command palette, tab handling, focus restore.
- Screen reader: charts have labels and table fallbacks (metrics table); terminal is a simulated shell
  and still needs a dedicated screen-reader pass — documented as a follow-up.

## 4. Design decisions reinforced

- **No generic dashboard smell**: hairline borders, corner ticks, mono metadata, a real status bar,
  data-dense tables, and a NOC-style Command Center.
- **Restraint**: no gradient hero cards, no purple, no random colours, no decorative charts.
- **Motion**: live charts tick at 3s, bars ease, reduced-motion kills the drawing.
- **Voice**: "The pager is fake. The muscle memory isn't." Specific, dry, not corporate.
- **Truth**: the simulation boundary is visible in the login, landing, footer, docs, and terminal.

## 5. Remaining design risks

1. **Terminal screen-reader UX**: xterm is native to a terminal model; a custom accessible transcript
   mode is a follow-up, not a checkbox.
2. **Capstone/assessment grading**: the checklist is honest but self-attested; design the scored
   artifact review before charging as a certification.
3. **Very wide tables** (registry, incidents) still scroll horizontally at 1024px; acceptable for
   operators but could use column pinning.
4. **Chart table fallbacks** are complete on Metrics; other charts rely on aria labels and tooltips.
5. **Live data while hidden**: paused on hidden tabs by design; no background alerts.

## 6. Evidence

- `docs/screenshots/command-center.png`
- `docs/screenshots/incident-terminal.png`
- `docs/screenshots/observability-logs.png`
- `docs/screenshots/deploy-canary.png`
- `docs/screenshots/recovery.png`
- `docs/screenshots/academy.png`
- `docs/screenshots/registry.png`
- `docs/screenshots/mobile-command-center.png`
- `docs/screenshots/mobile-terminal.png`
- `docs/screenshots/command-center-light.png`
- `docs/screenshots/game-day.png`
- `docs/screenshots/postmortem.png`
- `docs/screenshots/review-deck.png`
- `scripts/a11y-audit.mjs`, `scripts/a11y-light-all.mjs`
