# STEVEDORE — Marketing

**Version:** 1.0.0 · 2026-12-02

## 1. Positioning

**One line:** The 100-hour container and Kubernetes operations simulator where you get paged, fix
the platform, roll it back, restore it, and earn the confidence to say you have operated containers
in an enterprise.

**Category:** hands-on infrastructure training / on-call simulator, not a video course, not a
certification dump, not a disposable playground.

**Differentiator:** consequence-rich simulation. The terminal, dashboards, logs, revisions, backups,
and incidents share one state machine. You do not watch a deploy; you ship it, break it, and verify
the rollback.

**Enemy:** "I watched a 12-hour course and still freeze when a pod is CrashLoopBackOff."

## 2. Target users

| Segment | Pain | Hook |
|---|---|---|
| Junior/mid SRE, DevOps, platform engineers | Can use a terminal, have never owned a production cluster | "The pager is fake. The muscle memory isn't." |
| Backend devs who can Dockerfile but freeze on K8s | Know pieces, lack operational judgment | "Fix the pod, then explain why it broke." |
| Career switchers with a Docker course | Need portfolio-grade practice, not more definitions | "100 hours, 72 labs, 20 incidents." |
| CKA/CKAD candidates | Practice is exam-shaped, not job-shaped | "Consequence-rich practice, not dumps." |
| Platform teams onboarding new hires | Real clusters are expensive/risky | "Onboard on a simulated platform before you touch prod." |

## 3. Value proposition

- **For the learner:** 100 focused hours → operational confidence, a visible readiness score, and a
  debrief you can talk about in an interview.
- **For the team:** a safe place to practice rollback/restore/failover before the real incident.
- **For the buyer:** cheaper than a lab cluster, safer than prod, more honest than a certificate mill.

## 4. Messaging pillars

1. **Operate, don't watch.** Every lesson is a lab; every incident has a terminal.
2. **Consequences are visible.** Changing a pod changes the dashboard, logs, health, and checks.
3. **Recovery is first-class.** Backups, restores, RTO/RPO, etcd, PVCs — the part most courses skip.
4. **Built by people who carry pagers.** Copy, design, and incidents are specific, not corporate.
5. **Honest simulation.** No real clusters. No fake card forms. No fake logos. The boundary is clear.

## 5. Launch channels

### Written posts
- "The 3 AM test: why your Kubernetes course didn't prepare you for a crashloop."
- "A backup you have never restored is a rumour: a 20-minute DR drill."
- "The rollback that wasn't: revision history is not a vibe."
- "We built a terminal that doesn't touch your host. Here's why."
- "From Docker to on-call: 100 hours, 72 labs, no videos."

### Video
- 60-second terminal teaser: `kubectl logs --previous` → fix → dashboard turns green.
- 8-minute "first shift" walkthrough (handoff → incident → debrief).
- 15-minute "bad canary" deploy/rollback video.
- 20-minute "restore day" recovery drill.
- Shorts: "POV: it's 02:14 and checkout is down", "Read the previous container", "The HPA needs requests".

### Community
- r/kubernetes, r/devops, r/sre, HN Show, Lobsters, CNCF Slack (learning/platform channels).
- CKA/CKAD study groups; local DevOps meetups; conference lightning talks.
- Open-source "incident of the week" writeups that link to a playable scenario.

### Partnerships
- Bootcamps/career programs: cohort seats at Team plan.
- Internal platform teams: onboarding bundle.
- Newsletter sponsorships (SRE Weekly, DevOps'ish, KubeWeekly) with a real free lab, not a lead magnet.

## 6. Content engine

- **Weekly incident teardown:** one real-ish failure pattern, 5-minute read, one playable lab.
- **Monthly "shift report":** aggregate anonymous learner signals (labs passed, incident classes,
  weak skills) + a new scenario.
- **Runbook series:** the 14 runbooks as SEO pages, each ending in the relevant lab.
- **Design/engineering posts:** "why we built charts without a chart library", "the simulation state
  machine", "what we refuse to fake".

## 7. Monetization

| Plan | Price | What | Conversion role |
|---|---|---|---|
| Apprentice | Free | Module 1 + 2 incidents + terminal | Trust and habit |
| Operator | $24/mo or $199/yr | 72 labs, 20 incidents, deploy, logs, recovery, capstones | Core revenue |
| Platform Team | $99/mo for 5 seats | Shared billing, team onboarding, progress (follow-up) | Expansion |

- No countdowns, fake scarcity, or fake "seats left."
- Free tier is a real lab, not a teaser.
- Annual discount is real math: $199 vs $288.
- Refund/cancel copy is plain; Stripe handles billing when configured.
- Future: certification add-on only if it is actually proctored and graded; no participation trophies.

## 8. Funnel & metrics

Landing → Start free → Demo/Google sign-in → Handoff → First incident solved → Module 1 complete →
Paywall viewed → Checkout → Pro activation → Deploy/Recovery used → Capstone → Renewal.

Metrics: landing→signup, first-incident solve time, Module 1 completion, paywall→checkout, Pro
activation, week-4 retention, labs/week, incident resolution rate, refund rate, NPS, "would you put
this on a résumé?" survey. Guardrails: no dark patterns, no raw command analytics, no PII in PostHog.

## 9. Copy samples

**Hero:** "Every platform has a bad night. Learn to fix it."
**Paywall:** "You've hit the edge of the free dock. The next 66 labs, 18 incidents, and the deploy
console are on Pro. $24/month, cancel whenever. No growth-hack countdown, promise."
**Empty state:** "No incidents. The platform is quiet. Statistically, this is when someone pushes to
main without reading the diff."
**Testimonial prompt (only from real users):** "What did you fix that you could not have fixed before?"

## 10. What we will not do

- Fake customer logos or "trusted by" walls.
- Claim a job guarantee or a certification pass guarantee.
- Sell a real-cluster sandbox before the isolation/cost model is proven.
- Use fear-based countdowns or fake scarcity.
- Copy another product's design or branding.
