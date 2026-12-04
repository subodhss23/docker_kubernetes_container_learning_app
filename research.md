# STEVEDORE — Competitive Research

**Version:** 1.0.0 · 2026-12-02
**Question:** what already exists for hands-on container/Kubernetes learning, what does it do well,
and where is the gap STEVEDORE can own?
**Method:** public product pages, pricing pages, docs, and engineering write-ups, reviewed
2026-12-02. Prices and plan features change constantly; verify before quoting them to a customer.
**Integrity:** nothing here is copied into the product. We studied public pages and official docs to
understand category expectations and operator tool idioms. STEVEDORE's copy, design, content, and
simulation are original.

---

## 1. Market map

| Category | Examples | What they sell | What they don't |
|---|---|---|---|
| Subscription course + labs | KodeKloud | structured courses, hands-on labs, playgrounds, practice tests, job-style tasks | a persistent platform with on-call consequences and recovery drills |
| Browser sandbox | Killercoda | real Linux/K8s VMs in the browser, creator-published scenarios | curriculum, incident narrative, long-path progression, recovery workspace |
| Simulated terminal labs | Docker SimSpace | deterministic in-browser simulated terminals for authored labs | a live multi-region model, terminal-driven state mutation, incident engine |
| Browser K8s reimplementation | webernetes (experimental) | client-side partial Kubernetes for interactive content | product, curriculum, persistence, billing, operator UX |
| Certification practice | Killer Shell, exam sims | exam-shaped practice under time pressure | judgment, postmortems, backups, multi-region operations |
| Real cluster playgrounds | Play with Kubernetes (DinD) | disposable real cluster in browser | persistence, consequences, teaching structure |

## 2. KodeKloud

KodeKloud is the closest "curriculum + labs" competitor. Its [pricing page](https://kodekloud.com/pricing/)
shows subscription tiers (Standard, Pro, AI) with monthly or annual billing, frequent promotional
discounting, hands-on labs, cloud playgrounds, practice tests, and "KodeKloud Engineer"
([job-style tasks](https://engineer.kodekloud.com/practice)). Courses are organized into learning
paths such as Kubernetes Administrator, SRE, and Platform Engineer.

**What they do well**

- Breadth: certification paths, labs, playgrounds, and mock exams in one subscription.
- Trust: recognized instructors, large catalog, completion signals for employers.
- Frictionless labs: browser-based, no local install.
- Pricing psychology: annual plans and frequent sales make the entry feel cheap.

**Weaknesses we can exploit**

- The unit is a course/lesson, not a shift. Finishing a lab does not leave a platform in a different
  state that you must then live with, verify, or recover.
- Labs are typically scoped and disposable; there is little multi-step consequence across a
  simulated fleet (rollout → incident → rollback → postmortem → SLO damage).
- Recovery/DR is rarely first-class. Backups are usually a lesson topic, not a workspace where a
  restore can partially fail and you must prove integrity.
- Dashboards, when present, are teaching aids, not the operator's evidence surface.
- Pricing is promotion-driven; the list price is high relative to the promotional anchor, which
  creates an opening for a simpler, honest price.

Observed pricing at review time: Pro list around $70/mo with promotional rates in the
$21–35/mo range, annual in the $250–456 range. Treat as volatile, not a benchmark. Source:
[KodeKloud pricing](https://kodekloud.com/pricing/).

**Implication for STEVEDORE:** do not compete on catalog breadth. Compete on *operational depth per
hour* and on a persistent, consequence-rich platform. Price simply: $24/mo or $199/yr, no countdown.

## 3. Killercoda

Killercoda provides real Linux and Kubernetes environments in the browser, with no install. Creators
publish scenarios from GitHub; users can start scenarios immediately. Its
[about page](https://killercoda.com/about) states it runs on containers but uses disposable VMs
(KubeVirt) for stronger isolation, and that it has reached 500k users and 13M VMs created. The
[creator docs](https://killercoda.com/creators) describe 2GB environments, a 1-hour limit on free
scenarios (4 hours for paid memberships), and concurrency limits (1 free, 3 paid).

**What they do well**

- Real environments, real isolation, real commands. High fidelity.
- Excellent creator workflow: scenario code in GitHub, synced on push.
- Low friction and a generous free tier for short practice.
- Clear time-boxing that matches disposable lab use.

**Weaknesses we can exploit**

- Time-boxed VMs are inherently disposable: no 100-hour persistent world, no cross-session incident
  state, no backup posture that ages while you are away.
- Scenarios are isolated exercises. There is no continuous on-call narrative or consequence model
  across a fleet.
- Authoring requires scenario/YAML skills and infrastructure knowledge; content quality varies.
- The UI is functional, not a product design statement; dashboards are not the core surface.
- No monetized curriculum path with capstones, assessments, and readiness.

**Implication for STEVEDORE:** don't pretend a simulation has the fidelity of a real cluster. Say
"simulated cluster" plainly. Win on persistence, narrative, and the dashboard/terminal contract —
things a disposable VM cannot offer.

## 4. Docker SimSpace

Docker's SimSpace (see the [starter template](https://github.com/dockersamples/simspace-starter) and
an [example lab](https://github.com/mikesir87/simspace-sbx-example)) is a fully in-browser lab format:
the terminal is **simulated** — no real Docker, backend, or network — and labs are authored as
instructional markdown plus deterministic command scenarios. The app is prebuilt; content loads at
runtime. This is architecturally the closest thing to STEVEDORE's terminal, and it validates the
core bet: a deterministic simulated terminal can teach real command fluency without per-user
infrastructure.

**What they do well**

- Deterministic, reproducible labs that run the same for everyone.
- No per-user containers, so cost and abuse surface stay low.
- Clean authoring path; labs are content, not code deployments.
- Honest framing: the terminal is simulated.

**Weaknesses we can exploit**

- The format is a lab/slide, not a persistent operations console. There is no live multi-region
  model, incident queue, SLO burn, or recovery posture that evolves between sessions.
- The simulation is command-output-centric; the dashboard does not have to stay consistent with
  state because there is no dashboard contract.
- No curriculum-long progression, capstones, assessments, or readiness scoring.
- No product identity beyond the lab shell.

**Implication for STEVEDORE:** the simulated-terminal approach is defensible and not novel by
itself. The differentiation must be the **state model + console + curriculum**: one state machine
behind terminal, charts, checks, and audit; 100 hours of consequence; a NOC-grade surface.

## 5. Browser Kubernetes challenge architecture

The most instructive engineering write-up is ngrok's
["I ported Kubernetes to the browser"](https://ngrok.com/blog/i-ported-kubernetes-to-the-browser)
(2026), which describes [webernetes](https://github.com/ngrok/webernetes): a partial TypeScript
port of Kubernetes (kubelet, scheduler, deployment controller, kube-proxy, a browser CNI, a browser
CRI, and an API) running entirely client-side. Key facts from the write-up:

- It is **not** Kubernetes compiled to WebAssembly; the author rejected Wasm because a hello-world
  binary alone would be ~540KiB gzipped, while the whole project is ~140KiB gzipped.
- It implements pod lifecycle, DNS/networking, IP allocation, garbage collection, Deployments and
  ReplicaSets, and probes.
- It does **not** pull real images; it has a browser registry defined in TypeScript.
- At the time of writing it did not support ConfigMaps, Secrets, pod resources, or persistent
  volumes.

That is a useful reality check on scope: a browser K8s reimplementation is possible, but it is a
subset, and the author explicitly frames it as a tool for interactive content, not a production
distribution. Our engine makes the same trade: a deterministic model of the behaviours we teach,
not a bit-compatible API server. The terminal is a faithful *interaction surface*, not a real
control plane.

For contrast, "Play with Kubernetes" historically gave users a browser terminal backed by
Docker-in-Docker to feel like multiple VMs — real, but disposable. See this
[third-party walkthrough](https://madhuakula.com/content/attacking-and-auditing-docker-containers-and-kubernetes-clusters/extra/play-with-kubernetes.html).

**Implication for STEVEDORE:** be explicit about the fidelity boundary. Teach the behaviours that
transfer (probes, selectors, revisions, restores), and do not claim API-server parity. Keep the
executor seam documented so a future real-sandbox tier can replace the local engine without
rewriting the shell.

## 6. Dashboard and tooling landscape

The console borrows information architecture from tools operators already stare at. It does not
borrow their skins, branding, or layouts.

| Tool | Idiom we adopt | Source |
|---|---|---|
| Grafana | time range, refresh/live, panel chrome, legends, annotations, crosshair, shareable state | [Grafana dashboards docs](https://grafana.com/docs/grafana/latest/dashboards/) |
| Prometheus | metric query bar, instant vs range, `rate`/`increase`, label filters, parse errors | [Prometheus querying basics](https://prometheus.io/docs/prometheus/latest/querying/basics/) |
| k9s | dense resource tables, context header, namespace filter, status chips, keyboard flow | [k9s](https://k9scli.io/) |
| Lens | cluster/resource navigation, detail drawers, integrated terminal feel | [Lens](https://k8slens.dev/) |
| Argo CD | application health, sync/rollout state, revision history, manifest diff | [Argo CD docs](https://argo-cd.readthedocs.io/en/stable/) |
| Loki | log histogram, facets, live tail, saved searches, retention/cost framing | [Loki docs](https://grafana.com/docs/loki/latest/) |
| Jaeger / Tempo | trace list, span waterfall, service colours, critical path | [Jaeger docs](https://www.jaegertracing.io/docs/), [Tempo docs](https://grafana.com/docs/tempo/latest/) |
| Velero | backup coverage, run status, restore points, verification | [Velero docs](https://velero.io/docs/) |
| PagerDuty | severity, acknowledgement, timeline, ownership, postmortem | [PagerDuty incidents](https://support.pagerduty.com/docs/incidents) |
| Kubernetes | probes, events, `kubectl logs --previous`, PDBs, drain semantics | [probes](https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/), [disruptions](https://kubernetes.io/docs/concepts/workloads/pods/disruptions/), [kubectl logs](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_logs/) |

**Implication for STEVEDORE:** the premium signal is *consistency*. One grid, one axis style, one
tooltip, one legend, one status vocabulary across 18+ visual types. Operators forgive a missing
feature; they do not forgive a dashboard that lies or a chart that cannot be read.

## 7. Certification prep and adjacent tools

CKA/CKAD prep is a large, trust-heavy market: exam-shaped practice (Killer Shell and similar),
courses, and mock exams. The buyer is motivated by a credential, often reimbursed by an employer.
STEVEDORE is adjacent but not a certification product: we teach operational judgment and explicitly
do not promise a pass. Some learners will use both — course/exam prep for the credential, STEVEDORE
for the job. That is fine and should be stated honestly rather than attacked.

## 8. Where STEVEDORE fits

**We are not:** a video course library, a disposable sandbox, an exam dump, a real cluster, a
certification, or a generic SaaS dashboard.

**We are:** a persistent, simulated enterprise platform with a 100-hour operating path, where the
terminal changes state, the console proves it, and recovery is a workspace rather than a slide.

**Defensible differences**

1. **Persistence with consequences.** Revisions, restarts, log buffers, backup ages, and incidents
   survive sessions. A bad rollback stays bad until you fix it.
2. **One state machine.** Terminal, charts, checks, and audit cannot disagree. This is an
   engineering property competitors would have to rebuild their architecture to match.
3. **Recovery as first-class.** Backup coverage, restore preflight, partial failure, checksum
   verification, DR drills, RPO/RTO — rare in learning products and central to the job.
4. **Console craft.** 18+ state-driven visual types, NOC composition, tool idioms, no chartjunk.
5. **A 100-hour path with capstones and practical assessments** — not a catalog of disconnected labs.
6. **Honest price and honest simulation.** $24/$199, no countdown, "simulated cluster" stated where
   it matters.

## 9. Pricing implications

| Product | Model | Observed | STEVEDORE response |
|---|---|---|---|
| KodeKloud | subscription tiers, annual discount, frequent promos | list Pro ~$70/mo; promos ~$21–35/mo; annual ~$250–456 | flat $24/mo or $199/yr; no fake urgency |
| Killercoda | free tier + low-cost PLUS membership | free 1h/1 concurrent; paid 4h/3 concurrent | free tier is content-based (Module 1 + 2 incidents), not time-based |
| Docker SimSpace | lab format, not a consumer subscription | n/a | not a price competitor; validates low marginal cost |
| Certification prep | one-off courses/exam vouchers | varies widely | do not compete; position as complementary |

The simulation keeps marginal cost near zero, so the price can be honest and the free tier can be
generous without burning infrastructure. Team at $99/mo for 5 seats is priced for a manager's card,
not an enterprise procurement cycle.

## 10. Risks this research surfaces

| Risk | Evidence | Mitigation |
|---|---|---|
| "It's not a real cluster" objection | Killercoda/Play with Kubernetes sell real environments | label the simulation; teach transferable behaviours; document executor seam; never claim parity |
| Content breadth comparison | KodeKloud's catalog and certification paths | don't compete on breadth; 100 focused hours, depth per hour, capstones |
| Terminal fidelity skepticism | SimSpace/webernetes show simulations can feel canned | deterministic state, `--previous` correctness, errors, streaming, real mutations |
| Price anchoring to promos | KodeKloud's frequent deep discounts | simple flat price, annual saving, no countdown; compete on value not urgency |
| Dashboard-looking-like-a-toy | many learning dashboards are static | one state machine, selector tests, real annotations, tool-grade density |
| Scope creep toward real sandboxes | real-cluster demand is real | backlog a gVisor/Firecracker tier; do not put it in the 100-hour build |

## 11. What we did not verify

- Exact current prices and plan entitlements for KodeKloud and Killercoda; pages are promotional and
  regional. Numbers above are observations, not quotes.
- Killercoda's internal scheduling details beyond its public claim of KubeVirt-backed VMs.
- Docker SimSpace's commercial packaging and roadmap; only public repos/docs were reviewed.
- Whether any competitor has a persistent incident/recovery model at this depth. Absence of evidence
  is not evidence of absence; the differentiation claim is about our focus, not a legal one.
- Retention, refund, and team-seat terms for competitors. Not relevant to the build, relevant to
  sales later.

## 12. Sources

1. KodeKloud — pricing and plans: <https://kodekloud.com/pricing/>
2. KodeKloud Engineer — job-style practice: <https://engineer.kodekloud.com/practice>
3. Killercoda — about, technology, scale: <https://killercoda.com/about>
4. Killercoda — creator docs, environment limits: <https://killercoda.com/creators>
5. Docker SimSpace — starter template (simulated in-browser terminal): <https://github.com/dockersamples/simspace-starter>
6. Docker SimSpace — example lab: <https://github.com/mikesir87/simspace-sbx-example>
7. ngrok — "I ported Kubernetes to the browser": <https://ngrok.com/blog/i-ported-kubernetes-to-the-browser>
8. webernetes — source: <https://github.com/ngrok/webernetes>
9. Play with Kubernetes — third-party walkthrough: <https://madhuakula.com/content/attacking-and-auditing-docker-containers-and-kubernetes-clusters/extra/play-with-kubernetes.html>
10. Grafana dashboards: <https://grafana.com/docs/grafana/latest/dashboards/>
11. Prometheus querying: <https://prometheus.io/docs/prometheus/latest/querying/basics/>
12. k9s: <https://k9scli.io/>
13. Lens: <https://k8slens.dev/>
14. Argo CD: <https://argo-cd.readthedocs.io/en/stable/>
15. Loki: <https://grafana.com/docs/loki/latest/>
16. Tempo: <https://grafana.com/docs/tempo/latest/>
17. Jaeger: <https://www.jaegertracing.io/docs/>
18. Velero: <https://velero.io/docs/>
19. PagerDuty incidents: <https://support.pagerduty.com/docs/incidents>
20. Kubernetes probes: <https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/>
21. Kubernetes disruptions/PDBs: <https://kubernetes.io/docs/concepts/workloads/pods/disruptions/>
22. kubectl logs reference: <https://kubernetes.io/docs/reference/kubectl/generated/kubectl_logs/>
