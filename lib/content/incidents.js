// Incident bodies for the 20 launch incidents.
//
// This module is content only: no imports, no side effects, no clock reads.
// Checks are declarative and evaluated by lib/sim/checks.js against the live
// simulation state, so an incident is "resolved" because the world changed,
// not because a button was pressed.
//
// Voice: senior SRE, dry, specific. Hints ladder nudge → strategy → concrete.
// Runbooks are excerpts, not copy-paste solutions — the commands array holds
// the exact sequence, the runbook explains the why.

export const INCIDENTS_CONTENT = {
  'inc-01': {
    id: 'inc-01',
    sitrep: {
      headline: 'checkout-api is crashlooping in staging: three pods, twenty-one restarts, one env var.',
      customerImpact:
        "No customers — this is staging. The payments team's UAT checkout script fails 100% of runs, and the release waiting on it has been blocked for 40 minutes.",
      pager:
        'KubePodCrashLooping · checkout/checkout-api · staging-usw2 · 3/3 pods · 21 restarts in 10m',
      blastRadius:
        'staging-usw2 / checkout, plus every staging service that calls checkout-api. Production is unaffected.',
      startedAtLabel: '01:56 UTC',
    },
    signals: {
      metrics: [
        { label: 'Ready replicas', value: '0', unit: 'of 3', status: 'critical' },
        { label: 'Restarts (10m)', value: '21', unit: 'restarts', status: 'critical' },
        { label: 'Last exit code', value: '1', unit: 'exit', status: 'critical' },
        { label: 'Synthetic checkout', value: '0', unit: '% success', status: 'critical' },
        { label: 'Container uptime', value: '2', unit: 'seconds', status: 'warning' },
      ],
      logs: [
        {
          level: 'error',
          source: 'checkout-api-1ifqx0u-x2k4p (previous)',
          message:
            'FATAL: invalid configuration: CHECKOUT_MODE must be one of strict|lenient, got "production-ish"',
        },
        {
          level: 'error',
          source: 'checkout-api-1ipqipt-m8q7r (previous)',
          message: 'error: config validation failed: unknown mode "production-ish"',
        },
        {
          level: 'info',
          source: 'checkout-api-1hvrpmw-v9n2c',
          message: 'starting checkout-api v2.14.1 (node 20.11.1)',
        },
      ],
      evidence: [
        'The only lines worth reading are from the previous container — the current one dies before it can log anything useful.',
        'CHECKOUT_MODE accepts strict or lenient. "production-ish" appears nowhere in the image, the chart, or the repo.',
        'Image and digest are unchanged for four hours. The only delta before the crash was an env edit on the Deployment.',
      ],
      relatedTabs: [
        { label: 'Open logs (previous)', href: '/ops/observability?view=logs' },
        { label: 'Open workload health', href: '/ops/workloads/staging-usw2/checkout/checkout-api' },
      ],
    },
    hints: [
      'A pod that dies in two seconds did not time out. `describe` gives you the exit code; `logs --previous` gives you the sentence it died on.',
      'Read the last state of the previous container, then diff the env between the last two revisions. You are looking for a value a human typed.',
      'CHECKOUT_MODE is set to "production-ish". The binary allows strict or lenient. Set it to strict and watch the restarts stop.',
    ],
    runbook: [
      {
        title: 'Check',
        body: 'kubectl describe pod → Last State → Reason/Exit Code. Then logs --previous. Exit 1 within seconds means the process refused to start, which is configuration, not saturation.',
      },
      {
        title: 'Fix',
        body: 'Set CHECKOUT_MODE to a value on the app\'s allow-list (strict or lenient). Prefer fixing the source of the config, not just the Deployment, or the next sync puts it back.',
      },
      {
        title: 'Verify',
        body: '3/3 Ready, restart count flat for 10 minutes, and one synthetic checkout returns 200. If restarts keep climbing, you fixed the wrong key.',
      },
    ],
    checks: [
      {
        id: 'inc-01-env',
        label: 'CHECKOUT_MODE is no longer "production-ish"',
        type: 'state',
        predicate: 'workload-env',
        workload: 'checkout-api',
        clusterId: 'staging-usw2',
        name: 'CHECKOUT_MODE',
        notValue: 'production-ish',
      },
      {
        id: 'inc-01-ready',
        label: 'checkout-api is available in staging',
        type: 'state',
        predicate: 'workload-ready',
        workload: 'checkout-api',
        clusterId: 'staging-usw2',
      },
    ],
    commands: [
      'kubectl config use-context staging-usw2',
      'kubectl -n checkout describe pod checkout-api-1ifqx0u-x2k4p',
      'kubectl -n checkout logs checkout-api-1ifqx0u-x2k4p --previous --tail=40',
      'kubectl -n checkout set env deployment/checkout-api CHECKOUT_MODE=strict',
      'kubectl -n checkout rollout status deployment/checkout-api',
    ],
    resolution: {
      rootCause:
        'CHECKOUT_MODE was edited to "production-ish" — a value copied out of a runbook, not out of the app. The binary validates the mode at startup against strict|lenient and exits 1 immediately. Kubernetes restarted the pod forever, correctly.',
      fix: 'Set CHECKOUT_MODE=strict on the Deployment. The env change rolled all three pods and they came up clean.',
      verify:
        '3/3 Ready, zero restarts over the next 10 minutes, and the previous-container buffer no longer contains a Fatal line.',
      watch:
        'Restart count and the UAT script for 30 minutes. Also check whether any other staging Deployment carries an env value that is not on this allow-list.',
      postmortem:
        'A config edit landed on the Deployment without validating the value against the application allow-list. The app rejected it loudly and Kubernetes did exactly what it was told: restart. The ten-minute gap before the page was spent reading the current container instead of the previous one. Validation of known env keys belongs in the deploy path, not in the on-call\'s memory.',
      lesson:
        'The crashloop is the symptom; the unchecked config is the incident. Exit code 1 at startup is a message, not a mystery.',
    },
  },

  'inc-02': {
    id: 'inc-02',
    sitrep: {
      headline: 'search-indexer asks for a tag that was never pushed: ImagePullBackOff on all three replicas.',
      customerImpact:
        'Search still answers with the old index, so nothing 500s — but new products take about 18 minutes to appear instead of 90 seconds. Sellers are re-uploading listings because they think the first upload failed.',
      pager:
        'KubePodImagePullBackOff · search/search-indexer · prod-use1 · 3 pods · Back-off pulling "vela/search-indexer:v3.8.0-typo"',
      blastRadius:
        'prod-use1 / search. Search relevance and freshness only; checkout and payments are untouched.',
      startedAtLabel: '01:49 UTC',
    },
    signals: {
      metrics: [
        { label: 'Ready replicas', value: '0', unit: 'of 3', status: 'critical' },
        { label: 'Pull attempts failed', value: '14', unit: 'in 20m', status: 'warning' },
        { label: 'Index lag (p95)', value: '18', unit: 'min', status: 'critical' },
        { label: 'Backlog', value: '41.2k', unit: 'documents', status: 'warning' },
        { label: 'Search 5xx', value: '0.2', unit: '%', status: 'ok' },
      ],
      logs: [
        {
          level: 'error',
          source: 'kubelet (events)',
          message:
            'Failed to pull image "vela/search-indexer:v3.8.0-typo": rpc error: code = NotFound desc = manifest unknown',
        },
        {
          level: 'error',
          source: 'kubelet (events)',
          message:
            'Error: ErrImagePull · Back-off restarting failed container · Will retry in 40s',
        },
        {
          level: 'info',
          source: 'registry (audit)',
          message: 'GET /v2/vela/search-indexer/manifests/v3.8.0 → 200 · digest sha256:6b0c…a91f',
        },
      ],
      evidence: [
        'No container logs exist for these pods. The container never started — events are the log file today.',
        'The registry has vela/search-indexer:v3.8.0, pushed six hours ago, scan clean. The Deployment asks for v3.8.0-typo.',
        'The digest on the workload is sha256:deadbeefdeadbeef… — forty hex characters someone typed by hand. Nobody pinned anything.',
      ],
      relatedTabs: [
        { label: 'Open registry', href: '/ops/registry' },
        { label: 'Open events', href: '/ops/clusters/prod-use1' },
      ],
    },
    hints: [
      'ImagePullBackOff means the kubelet asked the registry and got a no. Three causes: wrong repo, wrong tag, or no credentials. Events tell you which.',
      'Pods with zero logs are evidence, not a bug in the log viewer. Describe the pod and read the Events section like a stack trace.',
      'The tag that exists is v3.8.0. Set the image to that and let the rollout finish — do not rebuild an image that is already scanned and pushed.',
    ],
    runbook: [
      {
        title: 'Check',
        body: 'kubectl describe pod → Events. Confirm the exact image string the kubelet tried. Then check the registry for that repo and tag, and compare digests.',
      },
      {
        title: 'Fix',
        body: 'Point the Deployment at the tag that exists (ideally by digest). If you own the pipeline, make the tag immutable so this fails in CI, not in the kubelet.',
      },
      {
        title: 'Verify',
        body: '3/3 Ready, index lag back under 2 minutes, queue draining. ImagePullBackOff events stop appearing for new ReplicaSets.',
      },
    ],
    checks: [
      {
        id: 'inc-02-image',
        label: 'search-indexer runs the tag that exists in the registry',
        type: 'state',
        predicate: 'workload-image',
        workload: 'search-indexer',
        clusterId: 'prod-use1',
        tag: 'v3.8.0',
      },
      {
        id: 'inc-02-ready',
        label: 'search-indexer is available in us-east-1',
        type: 'state',
        predicate: 'workload-ready',
        workload: 'search-indexer',
        clusterId: 'prod-use1',
      },
    ],
    commands: [
      'kubectl config use-context prod-use1',
      'kubectl -n search get pods -o wide',
      'kubectl -n search describe pod search-indexer-rrlme5-x2k4p',
      'kubectl -n search set image deployment/search-indexer search-indexer=vela/search-indexer:v3.8.0',
      'kubectl -n search rollout status deployment/search-indexer',
    ],
    resolution: {
      rootCause:
        'The Deployment referenced vela/search-indexer:v3.8.0-typo. The tag was hand-typed in the release job and never existed in the registry, so every pull returned manifest unknown and the kubelet backed off.',
      fix: 'Set the image to vela/search-indexer:v3.8.0, the build that was already scanned and pushed six hours earlier.',
      verify:
        '0/3 → 3/3 Ready, no new ErrImagePull events, and index lag under 2 minutes with the backlog draining.',
      watch:
        'Index freshness and the release job for the next 30 minutes. Long term: pin by digest and fail the pipeline when the tag is not in the registry.',
      postmortem:
        'A typo in the image tag was accepted by the release job and rejected by the kubelet, which is the wrong place to find out. The deploy reported success because it only checked that a Deployment object was updated, not that an image was pullable. A registry existence check before apply would have caught it in seconds.',
      lesson:
        'If nothing ever ran, there are no logs. Events are evidence. A tag is a mutable string; a digest is a fact.',
    },
  },

  'inc-03': {
    id: 'inc-03',
    sitrep: {
      headline: 'payment-gateway is Pending in eu-west-1: 8 CPU and 32Gi of request per pod, against 15.5 CPU nodes.',
      customerImpact:
        'EU card authorizations are failing at the edge — about 1,900 attempts a minute, 0.4% success for 19 minutes. US and APAC checkout are healthy, which is why the global dashboard still looks alive.',
      pager:
        'KubePodPending · payments/payment-gateway · prod-euw1 · 5 pods unschedulable · FailedScheduling',
      blastRadius:
        'prod-euw1 / payments: card authorization, subscription renewals, and every EU checkout that calls the gateway. No data loss; requests are rejected, not queued.',
      startedAtLabel: '01:42 UTC',
    },
    signals: {
      metrics: [
        { label: 'Ready replicas', value: '0', unit: 'of 5', status: 'critical' },
        { label: 'Pending time', value: '19', unit: 'min', status: 'critical' },
        { label: 'EU auth success', value: '0.4', unit: '%', status: 'critical' },
        { label: 'Requests per pod', value: '8', unit: 'CPU', status: 'warning' },
        { label: 'Largest allocatable node', value: '15.5', unit: 'CPU', status: 'ok' },
      ],
      logs: [
        {
          level: 'error',
          source: 'kube-scheduler',
          message:
            'FailedScheduling: 0/6 nodes are available: 5 Insufficient cpu, 1 node(s) had untolerated taint {node-role.kubernetes.io/control-plane: }. preemption: 0/6 nodes are available: 5 No preemption victims found.',
        },
        {
          level: 'error',
          source: 'kube-scheduler',
          message:
            'payment-gateway-e6h3a8-x2k4p: FailedScheduling: 0/6 nodes are available: 6 Insufficient memory.',
        },
        {
          level: 'warn',
          source: 'ingress-nginx',
          message:
            'upstream payment-gateway.payments.svc.cluster.local:9000: connect: connection refused (no ready endpoints)',
        },
      ],
      evidence: [
        'Each pod requests 8 CPU / 32Gi. The biggest allocatable node in eu-west-1 is 15.5 CPU / 62Gi: one pod fits, five do not.',
        'Limits are still 800m / 768Mi. Requests are roughly ten times the limits — that is not capacity planning, that is a typo with a decimal point.',
        'The previous revision asked 300m / 384Mi and ran fine for weeks. Nothing about the workload got bigger.',
      ],
      relatedTabs: [
        { label: 'Open cluster nodes', href: '/ops/clusters/prod-euw1' },
        { label: 'Open workload YAML', href: '/ops/workloads/prod-euw1/payments/payment-gateway' },
      ],
    },
    hints: [
      'Pending is a scheduler verdict. `describe pod` prints the scheduler\'s exact reasons in Events — read them before you touch capacity.',
      'Compare requests to node allocatable, then compare requests to limits. If requests are bigger than limits, stop looking at the nodes.',
      'Drop requests to cpu=2, memory=4Gi (or back to 300m/384Mi). Adding a node to satisfy a typo is how you get a bigger bill and the same bug.',
    ],
    runbook: [
      {
        title: 'Check',
        body: 'describe the pending pod → Events → FailedScheduling reason. `kubectl get nodes -o wide` to see allocatable CPU/memory and how much is already requested.',
      },
      {
        title: 'Fix',
        body: 'Set requests that reflect actual usage and keep them at or below limits. A request is a reservation the scheduler has to honour per node, not a target.',
      },
      {
        title: 'Verify',
        body: '5/5 Running and Ready in eu-west-1, no new FailedScheduling events, EU auth success above 99% for two consecutive checks.',
      },
    ],
    checks: [
      {
        id: 'inc-03-requests',
        label: 'payment-gateway requests fit a node (cpu ≤ 2, memory ≤ 4Gi)',
        type: 'state',
        predicate: 'workload-requests',
        workload: 'payment-gateway',
        clusterId: 'prod-euw1',
        maxCpu: '2',
        maxMemory: '4Gi',
      },
      {
        id: 'inc-03-ready',
        label: 'payment-gateway is available in eu-west-1',
        type: 'state',
        predicate: 'workload-ready',
        workload: 'payment-gateway',
        clusterId: 'prod-euw1',
      },
    ],
    commands: [
      'kubectl config use-context prod-euw1',
      'kubectl -n payments describe pod payment-gateway-e6h3a8-x2k4p',
      'kubectl get nodes -o wide',
      'kubectl -n payments set resources deployment/payment-gateway --requests=cpu=2,memory=4Gi',
      'kubectl -n payments get pods -l app=payment-gateway -o wide',
    ],
    resolution: {
      rootCause:
        'Revision 3 shipped resources.requests of 8 CPU / 32Gi. No node in eu-west-1 has that much allocatable, so the scheduler left all five replicas Pending; the Service had zero endpoints and the edge returned 503.',
      fix: 'Lowered requests to cpu=2, memory=4Gi. All five pods scheduled within one scheduler cycle.',
      verify:
        '5/5 Ready, EU auth success above 99%, and no FailedScheduling events for 15 minutes.',
      watch:
        'EU auth success and node requested-vs-allocatable. Add a policy check that rejects requests greater than limits, and a quota so a single workload cannot reserve a whole region.',
      postmortem:
        'A resource request was raised by an order of magnitude in a config change that passed review because nothing validated its relationship to limits. The scheduler did the only thing it could: it refused. The 19-minute outage was spent looking at node capacity instead of the pod\'s own request line.',
      lesson:
        'Pending tells you the scheduler said no; the reason it said no is always in the pod description. Fix the request before you buy the node.',
    },
  },

  'inc-04': {
    id: 'inc-04',
    sitrep: {
      headline: 'The checkout Service has zero endpoints. Six healthy pods, one selector pointing at a label nobody owns.',
      customerImpact:
        'About 18% of checkout requests return 502 in us-east-1 — roughly 330 failed checkouts a minute. The page still loads, so it reads as "checkout is slow and then sorry" rather than an outage.',
      pager:
        'SLO burn · checkout-api 5xx 18.4% · prod-use1 · error budget 41m remaining · burn rate 4.2x',
      blastRadius:
        'prod-use1 / checkout: the checkout-web → checkout-api hop through the ClusterIP Service. Direct pod traffic is fine, which is why only a slice of requests fail.',
      startedAtLabel: '02:06 UTC',
    },
    signals: {
      metrics: [
        { label: '5xx rate', value: '18.4', unit: '%', status: 'critical' },
        { label: 'Service endpoints', value: '0', unit: 'addresses', status: 'critical' },
        { label: 'Ready pods', value: '6', unit: 'of 6', status: 'ok' },
        { label: 'p99 latency (failed)', value: '1,240', unit: 'ms', status: 'warning' },
        { label: 'Error budget left', value: '41', unit: 'min', status: 'critical' },
      ],
      logs: [
        {
          level: 'error',
          source: 'checkout-web-f0ei28-x2k4p',
          message:
            'upstream checkout-api.checkout.svc.cluster.local:8080: connect: connection refused',
        },
        {
          level: 'error',
          source: 'ingress-nginx',
          message:
            '502 GET /checkout/confirm upstream="http://10.42.9.14:8080" request_time=0.003 upstream_status=-',
        },
        {
          level: 'info',
          source: 'checkout-api-1ifqx0u-x2k4p',
          message: 'GET /v1/checkout 200 24ms',
        },
      ],
      evidence: [
        'The Service selector is app=checkout-api-v2. Every pod carries app=checkout-api. Nothing in the namespace has the v2 label.',
        'The Endpoints object is empty, so kube-proxy has nothing to program and every ClusterIP call is refused at the node.',
        'Pods are Ready, probes pass, CPU is normal. The only broken component is the four lines of YAML between the pods and their clients.',
      ],
      relatedTabs: [
        { label: 'Open service view', href: '/ops/workloads/prod-use1/checkout/checkout-api' },
        { label: 'Open error metrics', href: '/ops/observability?view=metrics' },
      ],
    },
    hints: [
      'A 502 from the ingress means it could not reach a healthy backend. Before restarting pods, ask the Service who its endpoints are.',
      'Empty endpoints plus ready pods is almost always a selector/label mismatch. `kubectl get endpoints` and `--show-labels` answer it in two commands.',
      'Point the Service back at app=checkout-api (or relabel the pods, but that is six objects instead of one). The endpoints repopulate immediately.',
    ],
    runbook: [
      {
        title: 'Check',
        body: 'kubectl get endpoints <svc> → zero addresses? Then describe the Service selector and compare it with `kubectl get pods --show-labels`. Check the Endpoints object, not the pod count.',
      },
      {
        title: 'Fix',
        body: 'Patch the selector to a label the pods actually have. If a naming migration is in flight, finish it on both sides in the same change.',
      },
      {
        title: 'Verify',
        body: 'Endpoints count equals ready pods, 5xx below 0.5% for two checks, and a synthetic checkout through the Service returns 200.',
      },
    ],
    checks: [
      {
        id: 'inc-04-selector',
        label: 'checkout-api Service selects app=checkout-api',
        type: 'state',
        predicate: 'service-selector',
        service: 'checkout-api',
        clusterId: 'prod-use1',
        selector: { app: 'checkout-api' },
      },
      {
        id: 'inc-04-endpoints',
        label: 'checkout-api Service has endpoints',
        type: 'state',
        predicate: 'service-endpoints',
        service: 'checkout-api',
        clusterId: 'prod-use1',
      },
    ],
    commands: [
      'kubectl config use-context prod-use1',
      'kubectl -n checkout get endpoints checkout-api',
      'kubectl -n checkout get pods --show-labels',
      'kubectl -n checkout describe svc checkout-api',
      'kubectl -n checkout patch svc checkout-api -p \'{"spec":{"selector":{"app":"checkout-api"}}}\'',
      'kubectl -n checkout get endpoints checkout-api',
    ],
    resolution: {
      rootCause:
        'During a naming cleanup the Service selector was changed to app=checkout-api-v2, but the pod template still emitted app=checkout-api. With no matching pods the Endpoints object stayed empty, so every call through the Service was refused.',
      fix: 'Patched the Service selector back to app=checkout-api. Endpoints repopulated with all six pod IPs.',
      verify:
        'Endpoints count equals 6, 5xx drops under 0.5% within two checks, and checkout through the ClusterIP returns 200.',
      watch:
        '5xx and the error budget for 30 minutes. Look for other Services whose selector was edited in the same change window — label migrations travel in packs.',
      postmortem:
        'A label migration updated the consumer (the Service) and not the producer (the pod template). Kubernetes reported both objects as healthy, because each one was individually valid. The failure lived in the relationship, which no liveness probe checks. Selector changes should ship with the label change and an endpoint assertion.',
      lesson:
        '502 with healthy pods is a wiring question. Endpoints is the first command you run, not the last.',
    },
  },

  'inc-05': {
    id: 'inc-05',
    sitrep: {
      headline: 'ledger-worker is OOMKilled every four minutes: a 128Mi limit against a ~600Mi month-end batch.',
      customerImpact:
        'Ledger entries are posting late — p95 settlement lag is 14 minutes and about 2,300 payments in ap-southeast-1 are waiting on reconciliation. Nothing is lost (the writer is idempotent), but the books are behind.',
      pager:
        'KubeContainerOOMKilled · payments/ledger-worker · prod-apse1 · 3 pods · 5 restarts in 20m · exit 137',
      blastRadius:
        'prod-apse1 / payments: ledger posting and month-end reconciliation. Payment authorization still works because it does not go through this worker.',
      startedAtLabel: '01:31 UTC',
    },
    signals: {
      metrics: [
        { label: 'OOMKills (20m)', value: '15', unit: 'kills', status: 'critical' },
        { label: 'Memory limit', value: '128', unit: 'Mi', status: 'critical' },
        { label: 'Working set peak', value: '612', unit: 'Mi', status: 'warning' },
        { label: 'Posting lag (p95)', value: '14', unit: 'min', status: 'warning' },
        { label: 'Last exit code', value: '137', unit: 'SIGKILL', status: 'critical' },
      ],
      logs: [
        {
          level: 'error',
          source: 'ledger-worker-vvm497-x2k4p (previous)',
          message: 'fatal error: runtime: out of memory',
        },
        {
          level: 'error',
          source: 'ledger-worker-vlmik8-m8q7r (previous)',
          message: 'signal: killed',
        },
        {
          level: 'info',
          source: 'ledger-worker-wflbn5-v9n2c',
          message: 'ledger batch 2026-12-02: size=12000 peak_alloc=602Mi',
        },
      ],
      evidence: [
        'Exit 137 is SIGKILL, and the killer is the kernel enforcing the cgroup limit — not the application deciding to leave.',
        'revision 2 is titled "config: tune resources" and it lowered limits.memory from 1Gi to 128Mi. That is roughly a sidecar\'s limit, not a batch worker\'s.',
        'The app is not leaking: memory rises with the month-end batch and falls after it. The limit is simply below the job\'s working set.',
      ],
      relatedTabs: [
        { label: 'Open health timeline', href: '/ops/workloads/prod-apse1/payments/ledger-worker' },
        { label: 'Open pod logs', href: '/ops/observability?view=logs' },
      ],
    },
    hints: [
      'OOMKilled with exit 137 is the kernel, not the app. Confirm with describe → Last State → Reason before you go looking for a memory leak.',
      'Look at the limit, then ask what this workload does differently at month-end. A batch worker and a sidecar should not share a memory budget.',
      'Raise limits.memory to 768Mi (1Gi is what it ran with last week) and let the next batch finish. Then look at why the limit changed.',
    ],
    runbook: [
      {
        title: 'Check',
        body: 'describe pod → Last State (OOMKilled, 137) and the Events for OOMKilling. Compare container_memory_working_set_bytes against the limit over a full batch.',
      },
      {
        title: 'Fix',
        body: 'Raise the memory limit above the batch peak, keep the request at or below it, and restart. If the working set keeps climbing across batches, that is a real leak and a different incident.',
      },
      {
        title: 'Verify',
        body: 'No OOMKilled events for 30 minutes, the batch completes, posting lag back under two minutes, and restart count stays flat through the next run.',
      },
    ],
    checks: [
      {
        id: 'inc-05-limit',
        label: 'ledger-worker memory limit is at least 768Mi',
        type: 'state',
        predicate: 'workload-limits',
        workload: 'ledger-worker',
        clusterId: 'prod-apse1',
        minMemory: '768Mi',
      },
      {
        id: 'inc-05-ready',
        label: 'ledger-worker is available in ap-southeast-1',
        type: 'state',
        predicate: 'workload-ready',
        workload: 'ledger-worker',
        clusterId: 'prod-apse1',
      },
    ],
    commands: [
      'kubectl config use-context prod-apse1',
      'kubectl -n payments get pods -l app=ledger-worker',
      'kubectl -n payments describe pod ledger-worker-vvm497-x2k4p',
      'kubectl -n payments logs ledger-worker-vvm497-x2k4p --previous --tail=30',
      'kubectl -n payments set resources deployment/ledger-worker --limits=memory=768Mi',
      'kubectl -n payments rollout status deployment/ledger-worker',
    ],
    resolution: {
      rootCause:
        'limits.memory was lowered to 128Mi in revision 2. Under month-end load the batch peaks near 600Mi, the cgroup OOM killer fires, and the container exits 137. Rising restart counts are the symptom; the limit is the cause.',
      fix: 'Set limits.memory to 768Mi on the Deployment. The next batch completed without a kill.',
      verify:
        'No OOMKilled events for 30 minutes, the batch counter advances, and posting lag falls below two minutes.',
      watch:
        'Memory working set across the next two batches and the restart count. If the peak grows each run, escalate to a leak investigation rather than another limit bump.',
      postmortem:
        'A resource tuning change set the memory limit below the workload\'s known peak, and nothing compared the two before applying it. Month-end load found the difference. The workload was never unstable; it was under-provisioned by a config commit.',
      lesson:
        'A limit is a claim about peak usage, not an aspiration. Exit 137 is a capacity fact — read it as one.',
    },
  },

  'inc-06': {
    id: 'inc-06',
    sitrep: {
      headline: 'The identity-api rollout is stuck at 50%: the readiness probe asks for /health, the app only serves /healthz.',
      customerImpact:
        'Two of four pods receive no traffic, so login p95 is 1.9s and about 0.6% of us-east-1 logins time out. Sessions and tokens are unaffected, which makes it look intermittent instead of broken.',
      pager:
        'RolloutStalled · identity/identity-api · prod-use1 · 2/4 ready · readiness failing 26m',
      blastRadius:
        'prod-use1 / identity: new logins and token exchange in us-east-1. eu-west-1 runs a separate rollout and is healthy.',
      startedAtLabel: '01:20 UTC',
    },
    signals: {
      metrics: [
        { label: 'Ready replicas', value: '2', unit: 'of 4', status: 'warning' },
        { label: 'Rollout progress', value: '50', unit: '%', status: 'warning' },
        { label: 'Readiness 404s', value: '100', unit: '% of probes', status: 'critical' },
        { label: 'Login p95', value: '1,880', unit: 'ms', status: 'warning' },
        { label: 'Login error rate', value: '0.6', unit: '%', status: 'warning' },
      ],
      logs: [
        {
          level: 'warn',
          source: 'identity-api-1a2h8s-x2k4p',
          message: 'GET /health 404 0ms readiness probe failed: 404 Not Found',
        },
        {
          level: 'warn',
          source: 'identity-api-1u1omq-v9n2c',
          message: 'GET /health 404 0ms readiness probe failed: 404 Not Found',
        },
        {
          level: 'info',
          source: 'identity-api-1k22xr-m8q7r',
          message: 'GET /healthz 200 3ms readiness probe passed',
        },
      ],
      evidence: [
        'Pods are Running and their liveness probe still points at /healthz, so nothing gets killed — they just never enter the Service.',
        'The new template set readinessProbe.httpGet.path to /health. The binary has never served /health; /healthz is the only health route.',
        'Only even-indexed pods fail. That is the rollout replacing pods one at a time, not an app-wide break.',
      ],
      relatedTabs: [
        { label: 'Open revisions', href: '/ops/workloads/prod-use1/identity/identity-api' },
        { label: 'Open deploy console', href: '/ops/deploy' },
      ],
    },
    hints: [
      'A rollout parked at exactly 50%, with pods Running but not Ready, is a probe problem more often than an app problem.',
      'describe pod prints probe failures in Events, including the path and status code. Then curl both paths from inside a pod before you guess.',
      'Change readinessProbe.httpGet.path back to /healthz. Deleting the pods will not help — the template recreates them with the same wrong path.',
    ],
    runbook: [
      {
        title: 'Check',
        body: 'kubectl describe pod → Events: "Readiness probe failed: HTTP probe failed with statuscode: 404". `kubectl exec` and curl /health and /healthz to see which one the app answers.',
      },
      {
        title: 'Fix',
        body: 'Patch readinessProbe.httpGet.path to the route the app serves. Readiness is the contract with the Service; liveness is the contract with the kubelet. Do not confuse the two.',
      },
      {
        title: 'Verify',
        body: '4/4 Ready, rollout reports complete, the 404 events stop, and login p95 returns under 400ms.',
      },
    ],
    checks: [
      {
        id: 'inc-06-probe',
        label: 'identity-api readiness probe uses /healthz',
        type: 'state',
        predicate: 'workload-probe',
        workload: 'identity-api',
        clusterId: 'prod-use1',
        probe: 'readiness',
        path: '/healthz',
      },
      {
        id: 'inc-06-ready',
        label: 'identity-api is available in us-east-1',
        type: 'state',
        predicate: 'workload-ready',
        workload: 'identity-api',
        clusterId: 'prod-use1',
      },
    ],
    commands: [
      'kubectl config use-context prod-use1',
      'kubectl -n identity rollout status deployment/identity-api',
      'kubectl -n identity describe pod identity-api-1a2h8s-x2k4p | grep -A8 Events',
      'kubectl -n identity exec deployment/identity-api -- curl -s localhost:8080/healthz',
      'kubectl -n identity patch deployment identity-api -p \'{"spec":{"template":{"spec":{"containers":[{"name":"identity-api","readinessProbe":{"httpGet":{"path":"/healthz"}}}]}}}}\'',
      'kubectl -n identity rollout status deployment/identity-api',
    ],
    resolution: {
      rootCause:
        'Revision 3 changed readinessProbe.httpGet.path to /health while the application only exposes /healthz. The probe returned 404, the pods never became Ready, and the rollout could not reach minimum availability.',
      fix: 'Patched the readiness path back to /healthz. The rollout completed and all four pods joined the Service.',
      verify:
        '4/4 Ready, rollout status complete, no readiness failures for 10 minutes, login p95 under 400ms.',
      watch:
        'Login p95 and error rate for 30 minutes. Add a probe test to the pipeline — a curl against the probe path in CI would have failed this build.',
      postmortem:
        'A probe path was changed in the same template edit as an unrelated config change and was never exercised against a real container. Readiness failures do not crash anything, so the rollout simply slowed to a stop with half the fleet invisible. The pipeline validated YAML, not the contract between the probe and the app.',
      lesson:
        'Readiness is a contract with the Service. A wrong path does not crash the app — it makes healthy pods unreachable, which is harder to see.',
    },
  },

  'inc-07': {
    id: 'inc-07',
    sitrep: {
      headline: 'Staging cannot resolve anything: a default-deny NetworkPolicy took out egress to CoreDNS.',
      customerImpact:
        'Staging only. Every checkout-api call that resolves a service name times out after five seconds, so the demo environment is unusable for QA and the sales demo at 15:00 is at risk. No production impact.',
      pager:
        'DNSResolutionFailure · checkout/checkout-api · staging-usw2 · 100% lookup failures · i/o timeout on :53',
      blastRadius:
        'staging-usw2 / checkout: all pods in the namespace, plus any workload whose calls pass through it. Other staging namespaces are unaffected.',
      startedAtLabel: '01:12 UTC',
    },
    signals: {
      metrics: [
        { label: 'DNS latency', value: '5,000', unit: 'ms (timeout)', status: 'critical' },
        { label: 'Resolution failures', value: '100', unit: '%', status: 'critical' },
        { label: 'DNS answered', value: '0', unit: '% of queries', status: 'critical' },
        { label: 'Pods ready', value: '3', unit: 'of 3', status: 'ok' },
        { label: 'CPU usage', value: '3', unit: '%', status: 'ok' },
      ],
      logs: [
        {
          level: 'error',
          source: 'checkout-api-1ifqx0u-x2k4p',
          message:
            'lookup payment-gateway.payments.svc.cluster.local on 10.96.0.10:53: read udp 10.36.2.7:41234->10.96.0.10:53: i/o timeout',
        },
        {
          level: 'error',
          source: 'checkout-api-1ipqipt-m8q7r',
          message:
            'lookup search-api.search.svc.cluster.local on 10.96.0.10:53: read udp 10.36.2.9:51290->10.96.0.10:53: i/o timeout',
        },
        {
          level: 'info',
          source: 'checkout-api-1hvrpmw-v9n2c',
          message: 'GET /v1/health 200 4ms',
        },
      ],
      evidence: [
        'Pods are Ready, CPU is flat, and every failure is a name lookup. The network path to the app is fine; the path to DNS is not.',
        'A NetworkPolicy named deny-all landed in checkout 22 minutes ago with policyTypes [Ingress, Egress] and empty egress rules. UDP 53 to kube-dns counts as egress.',
        'No other namespace has a NetworkPolicy at all — staging is the only place this object exists, which is exactly where it was tested.',
      ],
      relatedTabs: [
        { label: 'Open DNS logs', href: '/ops/observability?view=logs' },
        { label: 'Open cluster network', href: '/ops/clusters/staging-usw2' },
      ],
    },
    hints: [
      'When everything times out at once, stop reading application logs and test DNS directly. A name lookup that times out is a network policy question, not a CoreDNS bug.',
      'DNS is egress traffic. A default-deny egress policy blocks CoreDNS replies unless you explicitly allow UDP 53 to the cluster DNS service. Look for NetworkPolicy in the namespace.',
      'Delete deny-all in staging/checkout, or add an egress rule for kube-dns on UDP 53. For a staging policy applied by mistake, deleting it is the honest fix.',
    ],
    runbook: [
      {
        title: 'Check',
        body: 'exec into a pod and resolve a known service. If it times out, compare with a pod in another namespace. `kubectl get networkpolicy` and `describe` the policy types — an empty egress list is deny-all.',
      },
      {
        title: 'Fix',
        body: 'Either remove the policy or add the DNS exception: egress to kube-system with port 53 UDP/TCP. Default-deny without a DNS allow is a known footgun; fix both the object and the template that created it.',
      },
      {
        title: 'Verify',
        body: 'Resolution returns in under 50ms from a pod, checkout returns 200, and no i/o timeout lines appear in logs for 10 minutes.',
      },
    ],
    checks: [
      {
        id: 'np-staging-deny-all',
        label: 'The deny-all NetworkPolicy is gone',
        type: 'state',
        predicate: 'network-policy-absent',
      },
      {
        id: 'inc-07-ready',
        label: 'checkout-api is healthy in staging',
        type: 'state',
        predicate: 'workload-ready',
        workload: 'checkout-api',
        clusterId: 'staging-usw2',
      },
    ],
    commands: [
      'kubectl config use-context staging-usw2',
      'kubectl -n checkout get networkpolicy',
      'kubectl -n checkout describe networkpolicy deny-all',
      'kubectl -n checkout exec deploy/checkout-api -- nslookup payment-gateway.payments.svc.cluster.local',
      'kubectl -n checkout delete networkpolicy deny-all',
      'kubectl -n checkout logs -l app=checkout-api --tail=20',
    ],
    resolution: {
      rootCause:
        'A default-deny NetworkPolicy was applied to the checkout namespace with both ingress and egress denied and no exception for cluster DNS. CoreDNS replies never reached the pods, so every service name failed to resolve and every outbound call timed out.',
      fix: 'Deleted the accidental deny-all policy in staging. Name resolution recovered immediately.',
      verify:
        'nslookup returns an answer in under 50ms from a checkout pod, checkout-api calls succeed, and the i/o timeout fingerprint disappears from logs.',
      watch:
        'DNS latency and checkout error rate for 30 minutes. Add the kube-dns egress exception to the policy template before anyone rolls default-deny to production.',
      postmortem:
        'A default-deny policy was applied to prove a point about segmentation and shipped without the DNS allow rule every such policy needs. The failure looked like a DNS outage because it was one, caused by policy. Testing a NetworkPolicy in a namespace with no other traffic did not exercise the dependency that mattered.',
      lesson:
        'Default-deny is correct and incomplete without a DNS exception. "DNS is always guilty" is usually a policy wearing a DNS costume.',
    },
  },
  'inc-08': {
    id: 'inc-08',
    sitrep: {
      headline: 'A node in eu-west-1 is 94% full on its container filesystem and evicting pods. It is not the only one.',
      customerImpact:
        'Two pods were evicted and rescheduled during the shuffle — a checkout-api replica and a checkout-web replica — so EU checkout saw a short burst of 502s and p99 added about 300ms. No data lost; both workloads are stateless.',
      pager:
        'NodeDiskPressure · ip-10-58-19-10.eu-west-1.compute.internal · DiskPressure=True · 2 pods evicted',
      blastRadius:
        'prod-euw1 / node-3 (worker), and every pod scheduled there. The scheduler keeps sending new pods until the node is cordoned.',
      startedAtLabel: '00:58 UTC',
    },
    signals: {
      metrics: [
        { label: 'Disk used (imagefs)', value: '94', unit: '%', status: 'critical' },
        { label: 'Nodes with DiskPressure', value: '2', unit: 'of 6', status: 'critical' },
        { label: 'Evicted pods', value: '2', unit: 'pods', status: 'warning' },
        { label: 'Free ephemeral storage', value: '21', unit: 'Gi', status: 'warning' },
        { label: 'Images reclaimed', value: '41.2', unit: 'Gi', status: 'ok' },
      ],
      logs: [
        {
          level: 'error',
          source: 'kubelet (node-3)',
          message: 'eviction manager: attempting to reclaim ephemeral-storage',
        },
        {
          level: 'error',
          source: 'kubelet (node-3)',
          message: 'evicting pod checkout/checkout-api-1i5rbbv-h4s6d: container filesystem usage above threshold',
        },
        {
          level: 'info',
          source: 'kubelet (node-3)',
          message: 'Image garbage collection: removed 31 images, freed 41.2Gi',
        },
      ],
      evidence: [
        'DiskPressure is True on ip-10-58-19-10 and on ip-10-58-21-12. The second node has been at 93% since before the pager fired.',
        'This is image and log rot on the node, not a volume: the app writes almost nothing to disk and no PVC is near capacity.',
        'Draining moves the pods and clears the condition on that node. The disk does not actually shrink until the instance is recycled — drain alone is a stay of execution.',
      ],
      relatedTabs: [
        { label: 'Open node drawer', href: '/ops/clusters/prod-euw1' },
        { label: 'Open kubelet logs', href: '/ops/observability?view=logs' },
      ],
    },
    hints: [
      'Evictions are a node symptom. `kubectl get nodes -o wide` shows DiskPressure for the whole cluster without opening a single pod.',
      'You are about to fix the node in the pager. Count the nodes with DiskPressure first — the check is cluster-wide, and one of them is quietly worse than the alert.',
      'Drain both `ip-10-58-19-10` and `ip-10-58-21-12` with --ignore-daemonsets --delete-emptydir-data. If the disk does not come back, replace the instance. Then confirm zero nodes report DiskPressure.',
    ],
    runbook: [
      {
        title: 'Check',
        body: 'kubectl get nodes -o wide → DiskPressure column. describe node → Conditions and Allocatable/Allocated. journalctl -u kubelet | grep -i evict for what the kubelet actually reclaimed.',
      },
      {
        title: 'Fix',
        body: 'Cordon, drain with --ignore-daemonsets --delete-emptydir-data, then decide: clean the node or replace it. A node that crossed 90% once will cross it again; add image GC and a log rotation budget to the bootstrap.',
      },
      {
        title: 'Verify',
        body: 'Every node reports DiskPressure False, evicted pods are rescheduled elsewhere, and no new eviction events for 15 minutes.',
      },
    ],
    checks: [
      {
        id: 'inc-08-disk',
        label: 'No node in eu-west-1 is under disk pressure',
        type: 'state',
        predicate: 'node-disk-clear',
        clusterId: 'prod-euw1',
      },
      {
        id: 'inc-08-ready',
        label: 'Every node in eu-west-1 is Ready',
        type: 'state',
        predicate: 'node-ready',
        clusterId: 'prod-euw1',
      },
    ],
    commands: [
      'kubectl config use-context prod-euw1',
      'kubectl get nodes -o wide',
      'kubectl describe node ip-10-58-19-10.eu-west-1.compute.internal | grep -A8 Conditions',
      'journalctl -u kubelet --no-pager | grep -i -E "evict|disk" | tail -20',
      'kubectl drain ip-10-58-19-10.eu-west-1.compute.internal --ignore-daemonsets --delete-emptydir-data',
      'kubectl drain ip-10-58-21-12.eu-west-1.compute.internal --ignore-daemonsets --delete-emptydir-data',
      'kubectl get nodes',
    ],
    resolution: {
      rootCause:
        'The kubelet container filesystem on node-3 filled to 94% with old image layers and container logs, so the eviction manager began reclaiming and evicting. A second node in the same cluster was already at 93% and had not paged yet.',
      fix: 'Cordoned and drained both pressure nodes, moving their pods to healthy workers; the disk-heavy instances were recycled.',
      verify:
        'Zero nodes report DiskPressure, the evicted pods are Running elsewhere, and no new evictions for 15 minutes.',
      watch:
        'Node disk usage and eviction events for 30 minutes. Add a disk-usage alert at 85% instead of relying on the kubelet\'s eviction threshold at 90%+.',
      postmortem:
        'Disk pressure was allowed to reach eviction before anyone looked, and the cluster had two such nodes while the alert named one. Image garbage collection and log rotation were configured for the old, smaller node class. The incident is really a capacity-hygiene gap, not a single bad node.',
      lesson:
        'A node alert is a cluster question. Count before you fix, and alert on the trend, not on the eviction.',
    },
  },

  'inc-09': {
    id: 'inc-09',
    sitrep: {
      headline: 'search-api is stuck at 4 replicas under double traffic: the HPA cannot compute utilization without requests.',
      customerImpact:
        'Search p99 is 2.4 seconds, up from 186ms, and about 0.9% of queries time out. Autosuggest is degraded and every result page feels slow. Four pods are pinned at their CPU limit while twenty are allowed.',
      pager:
        'HPAScalingStalled · search/search-api · prod-use1 · FailedGetResourceMetric · current=4 min=4 max=20',
      blastRadius:
        'prod-use1 / search: query serving and autosuggest in us-east-1. Indexing is unaffected.',
      startedAtLabel: '00:44 UTC',
    },
    signals: {
      metrics: [
        { label: 'HPA replicas', value: '4', unit: 'of 20', status: 'critical' },
        { label: 'CPU utilization', value: 'unknown', unit: '% (no request)', status: 'critical' },
        { label: 'Search p99', value: '2,410', unit: 'ms', status: 'critical' },
        { label: 'Traffic', value: '4,800', unit: 'rps', status: 'warning' },
        { label: '5xx', value: '0.9', unit: '%', status: 'warning' },
      ],
      logs: [
        {
          level: 'warn',
          source: 'search-api-1slzvy6-x2k4p',
          message: 'WARN slow query 2310ms shards=12 timeout_budget=800ms',
        },
        {
          level: 'error',
          source: 'horizontal-pod-autoscaler',
          message:
            'failed to get cpu utilization: missing request for cpu in container search-api of pod search-api-1slzvy6-x2k4p',
        },
        {
          level: 'error',
          source: 'horizontal-pod-autoscaler',
          message: 'the HPA was unable to compute the replica count: unable to get metrics for resource cpu',
        },
      ],
      evidence: [
        'The HPA target is 65% CPU and it reports <unknown>/65%. Utilization is usage divided by request; with a request of zero there is no denominator.',
        'Requests were zeroed in revision 3. Limits are still 800m/1Gi, so the pods run — they just cannot be measured or scheduled fairly.',
        'maxReplicas=20 was never the problem. The HPA wants to scale and cannot form the sentence.',
      ],
      relatedTabs: [
        { label: 'Open HPA metrics', href: '/ops/observability?view=metrics' },
        { label: 'Open workload', href: '/ops/workloads/prod-use1/search/search-api' },
      ],
    },
    hints: [
      'An HPA that reports <unknown> is not broken, it is blind. Ask what number it needs to compute a percentage.',
      'CPU utilization is usage over request. No request, no ratio, no scale. Look at resources.requests, not limits.',
      'Set requests to cpu=300m, memory=512Mi — what the service was sized at. The HPA gets its metric back and scales toward ten replicas or more.',
    ],
    runbook: [
      {
        title: 'Check',
        body: 'kubectl get hpa → TARGETS shows <unknown>. describe hpa → Events with FailedGetResourceMetric. Then read the Deployment\'s resources.requests: a zero there explains both symptoms.',
      },
      {
        title: 'Fix',
        body: 'Set realistic requests on the container. The HPA resumes on its next sync. If the workload genuinely needs no reservation, use a different metric — not an HPA that cannot divide.',
      },
      {
        title: 'Verify',
        body: 'HPA current replicas at least 6, TARGETS shows a real percentage, p99 under 400ms, and no FailedGetResourceMetric events for 10 minutes.',
      },
    ],
    checks: [
      {
        id: 'inc-09-requests',
        label: 'search-api requests at least 300m CPU',
        type: 'state',
        predicate: 'workload-requests',
        workload: 'search-api',
        clusterId: 'prod-use1',
        minCpu: '300m',
      },
      {
        id: 'inc-09-hpa',
        label: 'HPA has scaled beyond its minimum',
        type: 'state',
        predicate: 'hpa-current',
        workload: 'search-api',
        clusterId: 'prod-use1',
        min: 6,
      },
      {
        id: 'inc-09-ready',
        label: 'search-api is available in us-east-1',
        type: 'state',
        predicate: 'workload-ready',
        workload: 'search-api',
        clusterId: 'prod-use1',
      },
    ],
    commands: [
      'kubectl config use-context prod-use1',
      'kubectl -n search get hpa',
      'kubectl -n search describe hpa search-api',
      'kubectl -n search describe deployment search-api | grep -A8 resources',
      'kubectl -n search set resources deployment/search-api --requests=cpu=300m,memory=512Mi',
      'kubectl -n search get hpa',
    ],
    resolution: {
      rootCause:
        'resources.requests.cpu was set to 0 in revision 3. Without a CPU request the HPA has no denominator for utilization, so it stops scaling entirely and traffic growth just makes four pods hotter.',
      fix: 'Restored requests to cpu=300m, memory=512Mi. The HPA computed a real percentage again and scaled out.',
      verify:
        'HPA reports a real target percentage, current replicas at least 6, p99 back under 400ms, and no metric errors for 10 minutes.',
      watch:
        'HPA current vs desired for 30 minutes and p99 as traffic normalizes. Add a policy that rejects zero requests for any workload with an HPA attached.',
      postmortem:
        'A cost-tuning pass removed CPU requests from a workload that autoscales on CPU utilization. The pods kept running and the dashboards kept drawing, so nothing looked broken until traffic doubled. Autoscaling silently degrades to no autoscaling when its input disappears.',
      lesson:
        'Autoscaling is a ratio. Zero requests means zero signal, no matter how generous maxReplicas is.',
    },
  },

  'inc-10': {
    id: 'inc-10',
    sitrep: {
      headline: 'The us-east-1 checkout canary is failing at 25% traffic and the rollout is paused — paused is not rolled back.',
      customerImpact:
        'About 3.1% of US checkout attempts return 5xx, roughly 57 a minute, and those users see the payment sheet fail after confirming. EU and APAC serve the same old revision and are clean.',
      pager:
        'CanaryFailed · checkout-api · prod-use1 · error rate 2.8x baseline · rollout paused at 25%',
      blastRadius:
        'prod-use1 / checkout only: the canary ReplicaSet serving a quarter of US traffic. Other regions and the stable ReplicaSet are healthy.',
      startedAtLabel: '22:14 UTC',
    },
    signals: {
      metrics: [
        { label: 'Canary error rate', value: '3.1', unit: '%', status: 'critical' },
        { label: 'Baseline error rate', value: '0.11', unit: '%', status: 'ok' },
        { label: 'Canary traffic', value: '25', unit: '%', status: 'warning' },
        { label: 'Ready pods', value: '5', unit: 'of 6', status: 'warning' },
        { label: 'Error budget left', value: '41', unit: 'min', status: 'critical' },
      ],
      logs: [
        {
          level: 'error',
          source: 'checkout-api-1ifqx0u-x2k4p (previous)',
          message: 'panic: canary build 2.15.0 failed health check (exit 1)',
        },
        {
          level: 'error',
          source: 'ingress-nginx',
          message: '502 POST /v1/checkout upstream="http://10.42.4.31:8080" upstream_status=502',
        },
        {
          level: 'info',
          source: 'checkout-api-1i5rbbv-h4s6d',
          message: 'GET /v1/checkout 200 31ms build=2.14.1',
        },
      ],
      evidence: [
        'Only the canary ReplicaSet is unhealthy. Revision 3 (v2.14.1) is serving 75% of traffic without errors, and its pods are Ready.',
        'roll-001 is Paused, targetRevision 4, currentRevision 3. Pausing capped the blast radius; it did not remove the bad revision from the rotation.',
        'v2.15.0 is not in the registry as a promotable build — the canary came off a branch build. You cannot roll forward to it even if you wanted to.',
      ],
      relatedTabs: [
        { label: 'Open rollout console', href: '/ops/deploy' },
        { label: 'Open revisions', href: '/ops/workloads/prod-use1/checkout/checkout-api' },
      ],
    },
    hints: [
      'A paused canary is a bounded blast radius, not a fix. You still have a bad revision serving a quarter of traffic.',
      'Read rollout history and match revisions to image tags. You want the revision that was healthy before the canary, and you want to name it explicitly.',
      'Roll back to revision 3 (v2.14.1). Resuming would promote a build that panics, and "previous revision" is not automatically the good one — pick the revision by number.',
    ],
    runbook: [
      {
        title: 'Check',
        body: 'kubectl rollout history deployment/checkout-api, then compare each revision\'s image with what is actually in the registry. Check rollout status and which ReplicaSet owns the failing pods.',
      },
      {
        title: 'Fix',
        body: 'kubectl rollout undo --to-revision=3. Do not delete the canary pods by hand — the ReplicaSet will recreate them from the same bad template.',
      },
      {
        title: 'Verify',
        body: 'All pods on v2.14.1, 5xx below 0.2%, canary traffic gone, and a new revision in history that says rollback. Then keep the feature branch out of the release pipeline until it has a health check.',
      },
    ],
    checks: [
      {
        id: 'inc-10-revision',
        label: 'Rollback created a new revision on top of history',
        type: 'state',
        predicate: 'revision',
        workload: 'checkout-api',
        clusterId: 'prod-use1',
        min: 4,
      },
      {
        id: 'inc-10-image',
        label: 'checkout-api is on v2.14.1, the known-good build',
        type: 'state',
        predicate: 'workload-image',
        workload: 'checkout-api',
        clusterId: 'prod-use1',
        tag: 'v2.14.1',
      },
      {
        id: 'inc-10-ready',
        label: 'checkout-api is fully available in us-east-1',
        type: 'state',
        predicate: 'workload-ready',
        workload: 'checkout-api',
        clusterId: 'prod-use1',
      },
    ],
    commands: [
      'kubectl config use-context prod-use1',
      'kubectl -n checkout rollout history deployment/checkout-api',
      'kubectl -n checkout get pods -l app=checkout-api -o wide',
      'kubectl -n checkout rollout undo deployment/checkout-api --to-revision=3',
      'kubectl -n checkout rollout status deployment/checkout-api',
      'kubectl -n checkout describe deployment checkout-api | grep -i image',
    ],
    resolution: {
      rootCause:
        'Revision 4 shipped canary build 2.15.0, which panics on startup when its expected feature flag is absent. The rollout was paused at 25% — the right call — but a paused canary still serves a quarter of traffic with the bad build.',
      fix: 'Rolled back to revision 3 (v2.14.1) explicitly. The rollback created a new revision whose template matches 3; history was not rewritten.',
      verify:
        'Every pod reports v2.14.1, 5xx falls below 0.2% within two checks, and rollout status is complete.',
      watch:
        '5xx and the error budget for 30 minutes. Then fix the release gate: a canary that panics should never have reached 25% traffic.',
      postmortem:
        'A branch build was promoted to canary without a startup smoke test, and the canary check was a human watching a graph. Pausing the rollout limited the damage; it did not end it. The rollback was correct and took four minutes, most of it spent matching revisions to image tags.',
      lesson:
        'A paused canary is containment, not recovery. Roll back to a revision you can name, and never let "previous" pick the image for you.',
    },
  },

  'inc-11': {
    id: 'inc-11',
    sitrep: {
      headline: 'The OTel collector is OOMing under a traffic spike and dropping about 38% of log lines. The gap is the incident.',
      customerImpact:
        'No customer-facing errors, which is exactly the problem: 1.8 million log lines are missing over 26 minutes, trace sampling collapsed to 4%, and the team debugging the traffic spike is blind to the service causing it.',
      pager:
        'LogPipelineDegraded · observability/otel-collector · prod-use1 · drop rate 38% · 4 OOMKills in 30m',
      blastRadius:
        'prod-use1 logs and traces from every namespace that exports through the collector. Metrics are unaffected because Prometheus scrapes directly.',
      startedAtLabel: '01:05 UTC',
    },
    signals: {
      metrics: [
        { label: 'Log drop rate', value: '38', unit: '%', status: 'critical' },
        { label: 'Ingest rate', value: '92k', unit: 'lines/s', status: 'warning' },
        { label: 'Collector OOMKills', value: '4', unit: 'kills', status: 'critical' },
        { label: 'Collector memory limit', value: '128', unit: 'Mi', status: 'critical' },
        { label: 'Trace sampling', value: '4', unit: '%', status: 'warning' },
      ],
      logs: [
        {
          level: 'error',
          source: 'otel-collector-10eh63z-x2k4p',
          message: 'exporterhelper: dropping data: queue is full (queue_size=1000, dropped_items=18422)',
        },
        {
          level: 'error',
          source: 'otel-collector-10eh63z-x2k4p',
          message: 'memorylimiter: refusing data: above soft limit (limit=115Mi, current=126Mi)',
        },
        {
          level: 'warn',
          source: 'log-pipeline',
          message: 'gap detected: 1,842,006 lines not written between 01:05 and 01:31 UTC',
        },
      ],
      evidence: [
        'The collector\'s memory limit is 128Mi; at this line rate the batch processor and queue need roughly 480Mi.',
        'Prometheus is green the whole time. Metrics bypass the collector, so a healthy metrics tab next to a log gap is the fingerprint of a pipeline failure.',
        'The limit was cut during a cost pass 40 minutes ago — a limit sized for a sidecar, applied to a DaemonSet that ingests the whole node.',
      ],
      relatedTabs: [
        { label: 'Open log volume', href: '/ops/observability?view=logs' },
        { label: 'Open collector workload', href: '/ops/workloads/prod-use1/observability/otel-collector' },
      ],
    },
    hints: [
      'Logs missing while metrics are present means the pipeline, not the apps. Find the component that ships the lines.',
      'describe the collector: OOMKilled plus a memory limit that looks like a sidecar\'s. The drop rate is backpressure from the memory limiter, not a network fault.',
      'Raise the limit to 512Mi (or let the memory_limiter do the limiting instead of the kernel), restart the DaemonSet, and write down the gap — you cannot backfill it.',
    ],
    runbook: [
      {
        title: 'Check',
        body: 'kubectl get pods -n observability, describe for Last State OOMKilled, then logs for "dropping data" and "refusing data". Compare the log-volume histogram with the metrics volume to size the gap.',
      },
      {
        title: 'Fix',
        body: 'Raise the collector memory limit to match its buffer configuration, or lower the batch/queue sizes. Restart the DaemonSet and watch memory settle.',
      },
      {
        title: 'Verify',
        body: 'No OOMKills for 15 minutes, drop rate under 1%, log volume matches the ingress rate, and the gap is recorded in the incident timeline.',
      },
    ],
    checks: [
      {
        id: 'inc-11-ready',
        label: 'otel-collector is available in us-east-1',
        type: 'state',
        predicate: 'workload-ready',
        workload: 'otel-collector',
        clusterId: 'prod-use1',
      },
      {
        id: 'inc-11-healthy',
        label: 'All observability pods are ready (log flow restored)',
        type: 'state',
        predicate: 'pods-healthy',
        namespace: 'observability',
        clusterId: 'prod-use1',
      },
    ],
    commands: [
      'kubectl config use-context prod-use1',
      'kubectl -n observability get pods -l app=otel-collector',
      'kubectl -n observability describe pod otel-collector-10eh63z-x2k4p | grep -A8 "Last State"',
      'kubectl -n observability logs -l app=otel-collector --previous --tail=40',
      'kubectl -n observability set resources daemonset/otel-collector --limits=memory=512Mi',
      'kubectl -n observability rollout status daemonset/otel-collector',
    ],
    resolution: {
      rootCause:
        'The collector memory limit was cut to 128Mi in a cost pass. At 92k lines/s the batch and queue buffers need roughly 480Mi, so the memory limiter refused data and the exporter dropped its queue before lines reached storage.',
      fix: 'Raised the collector limit to 512Mi and restarted the DaemonSet; the queue drained and the drop rate returned to normal.',
      verify:
        'No OOMKills for 15 minutes, drop rate under 1%, log volume in the histogram matches the ingest rate.',
      watch:
        'Collector memory and drop rate for 30 minutes, and log retention cost after the buffer change. Record the 26-minute gap in the postmortem — restored lines are not a thing.',
      postmortem:
        'A cost reduction set the log collector\'s memory limit below the working set its own queue configuration requires. The pipeline degraded exactly as designed: refuse, then drop. Because metrics bypass the collector, every dashboard stayed green while the evidence disappeared.',
      lesson:
        'A log pipeline failure is worse than a service failure: you lose the evidence. Monitor drop rate and collector memory like an SLO.',
    },
  },

  'inc-12': {
    id: 'inc-12',
    sitrep: {
      headline: 'The "rollback" went to revision 4, an older build than the one it replaced. Error rate dipped, then doubled.',
      customerImpact:
        'Growth experiment assignment is broken in eu-west-1: about 7% of users get no variant and two cohorts read stale experiment data. No checkout impact, but the test results from today are unusable.',
      pager:
        'CrashLoopBackOff · growth/growth-experiments · prod-euw1 · 2/2 pods · error rate 2.4x since 00:14',
      blastRadius:
        'prod-euw1 / growth: experiment assignment and read APIs. The other regions run v1.9.4 and are fine.',
      startedAtLabel: '00:14 UTC',
    },
    signals: {
      metrics: [
        { label: 'Ready replicas', value: '0', unit: 'of 2', status: 'critical' },
        { label: 'Error rate', value: '6.8', unit: '%', status: 'critical' },
        { label: 'Assignments failing', value: '7.2', unit: '%', status: 'critical' },
        { label: 'Current revision', value: '4', unit: 'of 4', status: 'warning' },
        { label: 'Restarts (30m)', value: '9', unit: 'restarts', status: 'warning' },
      ],
      logs: [
        {
          level: 'error',
          source: 'growth-experiments-vop71h-x2k4p',
          message: 'ERROR experiment allocator: schema mismatch (v1.9.2 expects allocation_v1)',
        },
        {
          level: 'error',
          source: 'growth-experiments-veplci-m8q7r',
          message: 'FATAL failed to start: database is at allocation_v2, binary supports allocation_v1',
        },
        {
          level: 'info',
          source: 'growth-experiments-vop71h-x2k4p (previous)',
          message: 'starting growth-experiments v1.9.4 — allocator schema allocation_v2',
        },
      ],
      evidence: [
        'Revision 4\'s changeCause is "rollback: revert to v1.9.2". v1.9.2 predates the allocation_v2 migration the database already applied.',
        'Revision 3 (v1.9.4) ran for five hours without errors before the rollback. That is the known-good build, and the workload metadata agrees.',
        'Only eu-west-1 was rolled back. The same service in us-east-1 and staging is still on v1.9.4, which is why they are not paging.',
      ],
      relatedTabs: [
        { label: 'Open revisions', href: '/ops/workloads/prod-euw1/growth/growth-experiments' },
        { label: 'Open deploy console', href: '/ops/deploy' },
      ],
    },
    hints: [
      'A dip followed by a second rise means the running version changed twice. Read revision history before touching anything.',
      'A rollback is only safe to a revision whose image still matches the current schema. Check the changeCause and the image tags, not just the revision number.',
      'Roll back to revision 3 (v1.9.4) — not 2, not "previous". Then verify the image tag, not just that pods are Ready.',
    ],
    runbook: [
      {
        title: 'Check',
        body: 'kubectl rollout history, then list each revision\'s image and changeCause. Check the migration annotation: a revision built before the last schema migration may not be safe to run.',
      },
      {
        title: 'Fix',
        body: 'Undo to the named known-good revision. Rollbacks create a new revision pointing at the old template; never rewrite history by deleting the bad revision.',
      },
      {
        title: 'Verify',
        body: '2/2 Ready on v1.9.4, assignment failures under 0.5%, experiment reads valid, and a new revision in history labelled as the rollback.',
      },
    ],
    checks: [
      {
        id: 'inc-12-revision',
        label: 'Rollback created a new revision on top of history',
        type: 'state',
        predicate: 'revision',
        workload: 'growth-experiments',
        clusterId: 'prod-euw1',
        min: 5,
      },
      {
        id: 'inc-12-image',
        label: 'growth-experiments is on v1.9.4, the known-good build',
        type: 'state',
        predicate: 'workload-image',
        workload: 'growth-experiments',
        clusterId: 'prod-euw1',
        tag: 'v1.9.4',
      },
      {
        id: 'inc-12-ready',
        label: 'growth-experiments is available in eu-west-1',
        type: 'state',
        predicate: 'workload-ready',
        workload: 'growth-experiments',
        clusterId: 'prod-euw1',
      },
    ],
    commands: [
      'kubectl config use-context prod-euw1',
      'kubectl -n growth rollout history deployment/growth-experiments',
      'kubectl -n growth describe deployment growth-experiments | grep -i image',
      'kubectl -n growth rollout undo deployment/growth-experiments --to-revision=3',
      'kubectl -n growth rollout status deployment/growth-experiments',
      'kubectl -n growth logs -l app=growth-experiments --tail=20',
    ],
    resolution: {
      rootCause:
        'Someone rolled back to revision 4, a hand-built v1.9.2 image from two hours earlier that predates the allocation_v2 schema. Against the migrated database it crashloops at startup, so assignment and read APIs fail.',
      fix: 'Rolled back to revision 3 (v1.9.4). The new revision 5 points at the same template as 3; history stays intact.',
      verify:
        '2/2 Ready on v1.9.4, assignment failures below 0.5%, experiment reads valid, and no schema-mismatch lines in logs.',
      watch:
        'Error rate and experiment validity for 30 minutes. Re-run any A/B test that overlapped the bad revision — the data is contaminated, not just delayed.',
      postmortem:
        'A rollback was used as a panic button without reading which revision it pointed at, and the target predated a schema migration that could not be undone. The tool did what it was told. Rollback preflight should have compared the target image\'s migration level with the database.',
      lesson:
        'A rollback is a forward deploy of an old template. Name the revision, check its image against the schema, and treat "previous" as a guess.',
    },
  },

  'inc-13': {
    id: 'inc-13',
    sitrep: {
      headline: 'The etcd snapshot job has not succeeded in 26 hours. Nothing is on fire — that is the incident.',
      customerImpact:
        'No user impact yet. RPO is 60 minutes and the last recoverable etcd state in eu-west-1 is 26 hours old: if the control plane failed right now, a day of object changes would be gone.',
      pager:
        'BackupAgeExceeded · prod-euw1 / etcd · last success 26h ago · policy bp-prod-euw1-etcd · 4 windows missed',
      blastRadius:
        'prod-euw1 control-plane recoverability. No live traffic impact, which is why nobody noticed for a day.',
      startedAtLabel: '00:14 UTC (previous day)',
    },
    signals: {
      metrics: [
        { label: 'Backup age', value: '26.0', unit: 'hours', status: 'critical' },
        { label: 'Policy RPO', value: '60', unit: 'minutes', status: 'critical' },
        { label: 'Missed windows', value: '4', unit: 'scheduled runs', status: 'critical' },
        { label: 'Policy status', value: 'Warning', unit: 'state', status: 'warning' },
        { label: 'Verified etcd restore points', value: '0', unit: 'in eu-west-1', status: 'warning' },
      ],
      logs: [
        {
          level: 'error',
          source: 'etcd-snapshot job',
          message: 'snapshot upload timed out after 300s: s3://vela-backups/prod-euw1/etcd',
        },
        {
          level: 'error',
          source: 'backup-controller',
          message: 'run marked Failed (snapshot-driver-timeout) · next window in 6h',
        },
        {
          level: 'info',
          source: 'audit',
          message: 'backup.failed · prod-euw1 / etcd · Snapshot upload timed out',
        },
      ],
      evidence: [
        'The policy looks busy — it runs every six hours — but lastSuccessAt is 26 hours old. Attempts are not backups.',
        'The failure is at the upload step, not the snapshot: the local save succeeds and the object-store PUT hangs until the deadline.',
        'The newest eu-west-1 etcd restore point is unverified. Even the old copy has never had its checksum checked.',
      ],
      relatedTabs: [
        { label: 'Open recovery', href: '/ops/recovery' },
        { label: 'Open backup alerts', href: '/ops/observability?view=alerts' },
      ],
    },
    hints: [
      'A backup that ran is not a backup that worked. Start from lastSuccessAt, not lastRunAt.',
      'Look at which step fails: save, verify, or upload. The error code tells you what to fix today and what to schedule.',
      'Take a fresh etcd snapshot now and verify its checksum — that gets you back inside RPO. Then fix the upload timeout so the next window does not miss.',
    ],
    runbook: [
      {
        title: 'Check',
        body: 'Recovery → policy bp-prod-euw1-etcd → lastSuccessAt vs lastRunAt, then the run history and job logs. Confirm where it fails before changing anything.',
      },
      {
        title: 'Fix',
        body: 'Run a manual etcd snapshot and verify the checksum. Then fix the upload path (timeout, credentials, or bucket policy) and confirm the CronJob still has a retry budget.',
      },
      {
        title: 'Verify',
        body: 'Backup age under one hour, a verified restore point for eu-west-1 etcd, and the next scheduled run succeeds. Alert on age, not just on run status.',
      },
    ],
    checks: [
      {
        id: 'inc-13-age',
        label: 'Latest eu-west-1 etcd backup is under an hour old',
        type: 'state',
        predicate: 'backup-age',
        clusterId: 'prod-euw1',
        dataClass: 'etcd',
        maxHours: 1,
      },
      {
        id: 'inc-13-verified',
        label: 'A verified etcd restore point exists for eu-west-1',
        type: 'state',
        predicate: 'backup-verified',
        clusterId: 'prod-euw1',
        dataClass: 'etcd',
      },
    ],
    commands: [
      'kubectl config use-context prod-euw1',
      'kubectl -n platform-system get cronjobs',
      'kubectl -n platform-system get jobs --sort-by=.status.startTime',
      'kubectl -n platform-system logs -l job-name=etcd-snapshot --tail=60',
      'etcdctl --endpoints=https://127.0.0.1:2379 snapshot save /var/backups/etcd-prod-euw1.db',
      'etcdctl snapshot status /var/backups/etcd-prod-euw1.db',
      'vela backup verify --cluster prod-euw1 --data-class etcd --latest',
    ],
    resolution: {
      rootCause:
        'The etcd snapshot upload to object storage began timing out at 300 seconds 26 hours ago, so every scheduled run failed after a successful local save. The policy turned Warning, but nothing alerted on the age of the last successful backup.',
      fix: 'Took a fresh etcd snapshot, verified its checksum, and confirmed a restorable point exists inside the RPO window.',
      verify:
        'Backup age under one hour, restore point verified, next scheduled run green, and the BackupAgeExceeded alert resolved.',
      watch:
        'Backup age across the next two windows and the upload latency trend. Add an age-based alert at 2x RPO so a silent failure pages within two hours, not twenty-six.',
      postmortem:
        'A storage-side change made uploads exceed the job timeout, and the job\'s failure was recorded without paging because the alert was wired to run status rather than backup age. Four backup windows passed with a green-looking policy. The gap was in the monitoring, not in the backup script.',
      lesson:
        'Alert on the age of the last success, not on the failure of the last attempt. Backups are a capability, not a cron entry.',
    },
  },

  'inc-14': {
    id: 'inc-14',
    sitrep: {
      headline: 'Staging\'s data namespace was deleted. Restore it from the PVC snapshot and prove the data came back.',
      customerImpact:
        'Staging only: analytics-ingest is down, the data team\'s dashboards show no fresh events, and the demo dataset for tomorrow\'s walkthrough is gone. No production impact, but the drill is real.',
      pager:
        'NamespaceTerminating · staging-usw2 / data · analytics-ingest 0/2 · restore required',
      blastRadius:
        'staging-usw2 / data namespace and its PVCs. Downstream staging consumers of analytics events see an empty feed.',
      startedAtLabel: '01:38 UTC',
    },
    signals: {
      metrics: [
        { label: 'Namespace phase', value: 'Terminating', unit: 'phase', status: 'critical' },
        { label: 'Ingest pods ready', value: '0', unit: 'of 2', status: 'critical' },
        { label: 'Event feed lag', value: '3.1', unit: 'hours behind', status: 'warning' },
        { label: 'RPO target', value: '15', unit: 'minutes', status: 'warning' },
        { label: 'PVC restore points', value: '1', unit: 'available', status: 'ok' },
      ],
      logs: [
        {
          level: 'error',
          source: 'kube-controller-manager',
          message: 'namespace data is being terminated: deleting 6 objects, waiting on 2 finalizers',
        },
        {
          level: 'warn',
          source: 'analytics-ingest-1xp87mk-x2k4p',
          message: 'context canceled while flushing batch 8841 — shutting down',
        },
        {
          level: 'info',
          source: 'restore-controller',
          message: 'preflight: target namespace data missing; restore point rp-014 (pvc, staging-usw2) selected; checksum pending',
        },
      ],
      evidence: [
        'The namespace is Terminating, not gone: recreate it before the restore if preflight refuses to target it.',
        'The newest staging PVC restore point predates the deletion, and nobody has verified its checksum. An unverified point is a rumour with a timestamp.',
        'restore-001 succeeded into staging-usw2/data 30 hours ago, so the target path is known to work. That is your baseline, not your proof.',
      ],
      relatedTabs: [
        { label: 'Open recovery', href: '/ops/recovery' },
        { label: 'Open data workload', href: '/ops/workloads/staging-usw2/data/analytics-ingest' },
      ],
    },
    hints: [
      'A deleted namespace is a data problem before it is an app problem. Look at the restore points before you look at the workloads.',
      'Run the preflight and read it: checksum, target conflicts, what it will overwrite. Then confirm. Do not skip the confirmation because it is staging; the habit is the point.',
      'Restore the PVC snapshot into `data` on staging-usw2, then verify object counts and run a smoke query. Pods Ready alone is not proof that the data is there.',
    ],
    runbook: [
      {
        title: 'Check',
        body: 'kubectl get ns data (phase), list PVC-class restore points for staging, and run preflight. Read the checksum and the target — a restore into the wrong namespace proves nothing.',
      },
      {
        title: 'Fix',
        body: 'Recreate the namespace if it is stuck Terminating, then restore the chosen point into `data`. Restores are jobs: watch preflight → restore → verify, not a toast.',
      },
      {
        title: 'Verify',
        body: 'Namespace Active, analytics-ingest 2/2, object counts within 0.1% of the snapshot, a smoke query returns today\'s partition, and the restore appears in audit.',
      },
    ],
    checks: [
      {
        id: 'inc-14-ns',
        label: 'The data namespace is Active again',
        type: 'state',
        predicate: 'namespace-active',
        namespace: 'data',
        clusterId: 'staging-usw2',
      },
      {
        id: 'inc-14-restore',
        label: 'A restore into data completed successfully',
        type: 'state',
        predicate: 'restore-exists',
        namespace: 'data',
        clusterId: 'staging-usw2',
      },
      {
        id: 'inc-14-pods',
        label: 'All pods in data are ready',
        type: 'state',
        predicate: 'pods-healthy',
        namespace: 'data',
        clusterId: 'staging-usw2',
      },
    ],
    commands: [
      'kubectl config use-context staging-usw2',
      'kubectl get ns data',
      'kubectl -n data get pods',
      'kubectl -n data get pvc',
      'vela backup list --cluster staging-usw2 --data-class pvc',
      'vela backup restore --cluster staging-usw2 --data-class pvc --namespace data',
      'kubectl -n data get pods',
    ],
    resolution: {
      rootCause:
        'A teardown script with an unquoted namespace variable deleted `data` while trying to clean up `data-tmp`. The namespace and its PVCs went into deletion; the only copy left was the PVC-class snapshot from the backup policy.',
      fix: 'Restored the PVC snapshot into a recreated `data` namespace on staging-usw2 after reading the preflight.',
      verify:
        'Namespace Active, 2/2 ingest pods Ready, object counts match the snapshot, and a smoke query returns the expected partition.',
      watch:
        'Ingest lag and row counts for 30 minutes. Then make the teardown script refuse to run without an explicit environment and namespace allow-list.',
      postmortem:
        'A cleanup script expanded an unset variable and deleted the wrong namespace. The restore worked because a PVC backup existed and the target was explicit. The drill exposed the real gap: the restore had never been timed or verified against expected object counts.',
      lesson:
        'A backup you have never restored is a rumour. Know the restore point, its scope, and the count you expect back before you need it.',
    },
  },
  'inc-15': {
    id: 'inc-15',
    sitrep: {
      headline: 'prod-use1 lost etcd quorum after the control-plane upgrade. The API is up just enough to lie to you.',
      customerImpact:
        'The control plane is degraded: API p99 is 1.8s, about 38% of writes time out, and nothing new schedules or heals. Checkout keeps serving from existing pods, but it cannot scale, and any pod that dies stays dead.',
      pager:
        'EtcdQuorumLost · prod-use1 · 2/3 members unhealthy · apiserver 5xx 12% · scheduler degraded',
      blastRadius:
        'All of prod-use1: every namespace, every controller, every write. eu-west-1, ap-southeast-1, and staging are independent and healthy.',
      startedAtLabel: '00:52 UTC',
    },
    signals: {
      metrics: [
        { label: 'Healthy etcd members', value: '1', unit: 'of 3', status: 'critical' },
        { label: 'API p99', value: '1,840', unit: 'ms', status: 'critical' },
        { label: 'Write failures', value: '38', unit: '%', status: 'critical' },
        { label: 'Leader changes', value: '6', unit: 'in 20m', status: 'warning' },
        { label: 'Scheduler', value: 'Degraded', unit: 'state', status: 'warning' },
      ],
      logs: [
        {
          level: 'error',
          source: 'etcd (member 1)',
          message: 'etcdserver: lost leader, campaign in progress (term 41)',
        },
        {
          level: 'error',
          source: 'etcd (member 1)',
          message: 'rafthttp: failed to heartbeat to 10.42.7.11:2380: i/o timeout',
        },
        {
          level: 'error',
          source: 'kube-apiserver',
          message: 'etcdserver: request timed out · storage is unavailable',
        },
      ],
      evidence: [
        'Two of three members unhealthy means writes cannot commit. Everything downstream — scheduler, controllers, your kubectl — is a symptom, not a cause.',
        'The EtcdQuorum condition still says True. Conditions are cached state; the member list is the truth. Trust the endpoint health output.',
        'Do not delete a member to "fix" it: with one healthy member there is no quorum to commit the change, and you will convert a recoverable outage into a rebuild.',
      ],
      relatedTabs: [
        { label: 'Open cluster control plane', href: '/ops/clusters/prod-use1' },
        { label: 'Open recovery', href: '/ops/recovery' },
      ],
    },
    hints: [
      'Two of three etcd members unhealthy means writes cannot commit. Stop debugging the scheduler — it is downstream.',
      'Anything that needs a quorum will fail, including member removal. You need a restore path, not a repair path.',
      'Restore the control plane from the most recent prod-use1 etcd snapshot. A eu-west-1 snapshot will not fix us-east-1 — pick the point by cluster. Then wait for API p99 under 200ms before touching workloads.',
    ],
    runbook: [
      {
        title: 'Check',
        body: 'etcdctl endpoint health --cluster and member list. Compare with the cluster drawer. Confirm the apiserver latency and that the snapshot you intend to use belongs to this cluster.',
      },
      {
        title: 'Fix',
        body: 'Restore the control-plane etcd snapshot. In a real cluster this is a stop-the-world operation: one member, restored data dir, then rejoin peers one at a time. Restore does not need quorum; member surgery does.',
      },
      {
        title: 'Verify',
        body: 'etcd Healthy with 3 members, API p99 under 200ms, a test write succeeds, and pods that were stuck schedule again.',
      },
    ],
    checks: [
      {
        id: 'inc-15-etcd',
        label: 'prod-use1 etcd is Healthy',
        type: 'state',
        predicate: 'cluster-etcd',
        clusterId: 'prod-use1',
        value: 'Healthy',
      },
      {
        id: 'inc-15-restore',
        label: 'A control-plane restore from an etcd snapshot completed',
        type: 'state',
        predicate: 'restore-exists',
        namespace: 'etcd',
        clusterId: 'prod-use1',
      },
    ],
    commands: [
      'kubectl config use-context prod-use1',
      'etcdctl --endpoints=https://127.0.0.1:2379 endpoint health',
      'etcdctl member list',
      'vela backup list --cluster prod-use1 --data-class etcd',
      'vela backup restore --cluster prod-use1 --data-class etcd',
      'kubectl get --raw=/readyz',
      'kubectl get nodes',
    ],
    resolution: {
      rootCause:
        'The control-plane upgrade restarted etcd members one at a time, but the third member never rejoined: its peer certificate and data directory no longer matched after the image bump. Two members lost, quorum gone, writes stopped.',
      fix: 'Restored the prod-use1 control plane from the most recent etcd snapshot, then let the other members rejoin one at a time.',
      verify:
        'Three healthy members, etcd Healthy in the cluster drawer, API p99 under 200ms, and a test write plus a pod schedule both succeed.',
      watch:
        'etcd leader changes, API latency, and member health for 30 minutes. Hold the upgrade until the peer-cert mismatch is understood and the runbook has a per-member health gate.',
      postmortem:
        'A rolling control-plane upgrade assumed every member would rejoin with the new peer certificate, and one did not. The cluster limped with a stale quorum condition while the scheduler failed downstream. Recovery required a snapshot restore because the repair path needed the quorum that was already gone.',
      lesson:
        'etcd is the one component whose restore path you must know before you need it. Repair needs quorum; restore does not.',
    },
  },

  'inc-16': {
    id: 'inc-16',
    sitrep: {
      headline: 'The *.edge.vela.systems certificate expired two days ago and the edge proxy is failing closed.',
      customerImpact:
        'Every request terminating TLS at edge-gru fails — about 3,400 rps of storefront traffic returns a handshake error or 502. Customers in South America see the site as down; internal service-to-service calls to the edge fail closed.',
      pager:
        'IngressTLSCertExpired · edge-gru · *.edge.vela.systems · notAfter 2026-11-30 · 502 rate 100%',
      blastRadius:
        'edge-gru / edge namespace: all TLS ingress and any internal caller that verifies the certificate. Origin clusters are healthy; traffic just cannot get in.',
      startedAtLabel: '01:26 UTC',
    },
    signals: {
      metrics: [
        { label: 'Certificate expiry', value: '-2', unit: 'days', status: 'critical' },
        { label: 'Edge 502 rate', value: '100', unit: '%', status: 'critical' },
        { label: 'Failed handshakes', value: '3,400', unit: 'per min', status: 'critical' },
        { label: 'Edge pods ready', value: '1', unit: 'of 1', status: 'ok' },
        { label: 'Edge SLO (30d)', value: '99.1', unit: '%', status: 'warning' },
      ],
      logs: [
        {
          level: 'error',
          source: 'edge-proxy-142kspb-x2k4p',
          message:
            'x509: certificate has expired or is not yet valid: current time is after 2026-11-30T00:00:00Z',
        },
        {
          level: 'error',
          source: 'edge-proxy-142kspb-x2k4p',
          message: 'http: TLS handshake error from 10.90.4.6: TLS alert 43 (unsupported certificate)',
        },
        {
          level: 'warn',
          source: 'cert-manager',
          message: 'CertificateRequest edge-wildcard-2 failed: acme challenge timed out; renewal not retried',
        },
      ],
      evidence: [
        'The proxy pods are Ready and serving 502s perfectly. Healthy pod status says nothing about certificate validity.',
        'cert-manager is running, but the CertificateRequest has been failed since the last renewal window — the expiry is the symptom, the stuck renewal is the cause.',
        'The certificate is normally valid for 90 days. It expired two days ago, which means the renewal failed roughly a month ago and nobody alerts on "days remaining".',
      ],
      relatedTabs: [
        { label: 'Open cluster edge', href: '/ops/clusters/edge-gru' },
        { label: 'Open error logs', href: '/ops/observability?view=logs' },
      ],
    },
    hints: [
      '502 at the edge with healthy pods is TLS until proven otherwise. `curl -vI` prints the certificate dates in one line.',
      'Look at cert-manager, not the proxy: is the Certificate renewing, or stuck on a failed request? The expiry is the symptom.',
      'Renew the wildcard certificate, then restart edge-proxy so it loads the new secret. Verify the handshake before you call it done — a new cert behind a cached one still 502s.',
    ],
    runbook: [
      {
        title: 'Check',
        body: 'curl -vI the edge host and read notBefore/notAfter. Then inspect the Certificate object and cert-manager logs for a failed CertificateRequest; the renewal failure is the thing to fix.',
      },
      {
        title: 'Fix',
        body: 'Renew the certificate (Clusters → edge-gru → Certificates → Renew, or re-issue the CertificateRequest), then roll the proxy pods so they pick up the new secret. Alert at 21 days remaining, not at expiry.',
      },
      {
        title: 'Verify',
        body: 'notAfter is ~90 days out, the handshake succeeds from outside, 502s drop to zero, and internal callers stop failing closed.',
      },
    ],
    checks: [
      {
        id: 'cert-edge-wildcard',
        label: 'The *.edge.vela.systems certificate is valid',
        type: 'state',
        predicate: 'cert-valid',
      },
      {
        id: 'inc-16-ready',
        label: 'edge-proxy is available in edge-gru',
        type: 'state',
        predicate: 'workload-ready',
        workload: 'edge-proxy',
        clusterId: 'edge-gru',
      },
    ],
    commands: [
      'kubectl config use-context edge-gru',
      'curl -vI https://edge.vela.systems 2>&1 | grep -E "expire|subject|issuer"',
      'kubectl -n edge describe ingress edge-proxy',
      'kubectl -n edge logs -l app=edge-proxy --tail=40',
      'Use Clusters → edge-gru → Certificates → Renew cert-edge-wildcard',
      'kubectl -n edge rollout restart deployment/edge-proxy',
      'kubectl -n edge rollout status deployment/edge-proxy',
    ],
    resolution: {
      rootCause:
        'The wildcard certificate\'s ACME renewal failed about a month before expiry and was never retried, so the certificate expired in place. The edge proxy kept serving the expired cert and failed every handshake.',
      fix: 'Renewed the wildcard certificate and restarted edge-proxy so the new secret was loaded.',
      verify:
        'Certificate valid for ~90 days, a TLS handshake from outside succeeds, and edge 502s drop to zero.',
      watch:
        'Certificate days-remaining and handshake error rate for 30 minutes. Add a 21-day expiry alert and a renew-failure alert so this never reaches "expired".',
      postmortem:
        'Certificate renewal failed silently a month before expiry, and the only signal was the expiry itself. Nothing watched days-remaining, and the proxy had no reason to complain until every handshake started failing. The fix took minutes; the detection took two days.',
      lesson:
        'Certificates are a countdown, not a state. Alert on days remaining and on renewal failure — the expiry is already too late.',
    },
  },

  'inc-17': {
    id: 'inc-17',
    sitrep: {
      headline: 'fraud-scorer is asking for 8 CPU per pod and starving the rest of the payments namespace.',
      customerImpact:
        'Fraud scoring p99 is 3.1s and 6% of card authorizations in ap-southeast-1 are held for manual review — about 900 a minute. payment-gateway and ledger-worker on the same nodes are being throttled alongside it.',
      pager:
        'NodeCPUHigh · prod-apse1 · 97% CPU · payments namespace over-requested · throttling 41%',
      blastRadius:
        'prod-apse1 / payments: fraud scoring, payment authorization, and ledger posting. Other namespaces on the same nodes see elevated latency.',
      startedAtLabel: '00:37 UTC',
    },
    signals: {
      metrics: [
        { label: 'Node CPU', value: '97', unit: '%', status: 'critical' },
        { label: 'Node memory', value: '91', unit: '%', status: 'critical' },
        { label: 'fraud-scorer requests', value: '8', unit: 'CPU × 3 pods', status: 'critical' },
        { label: 'CPU throttling', value: '41', unit: '% of periods', status: 'critical' },
        { label: 'Auths held for review', value: '6', unit: '%', status: 'warning' },
      ],
      logs: [
        {
          level: 'warn',
          source: 'fraud-scorer-1s6k0lq-x2k4p',
          message: 'scoring batch 2871ms (budget 500ms) — model=gbm-v4 rows=2400',
        },
        {
          level: 'warn',
          source: 'fraud-scorer-1sgjmap-m8q7r',
          message: 'cgroup cpu throttled: 41% of periods, quota=700m',
        },
        {
          level: 'error',
          source: 'kubelet (node-4)',
          message: 'node allocatable exhausted: 24 CPU requested across worker nodes that allocate 15.5 CPU each',
        },
      ],
      evidence: [
        'Three pods at 8 CPU each reserve 24 CPU — exactly the payments namespace quota, on worker nodes that top out at 15.5 CPU. The quota permitted it; the node paid for it.',
        'Requests are 8 CPU but limits are 700m. Requests above limits is nonsense, and it is the requests that starve the neighbors.',
        'The payments quota is 24 CPU / 48Gi — sized like a ceiling for the whole namespace rather than a guardrail. Nothing compares requests to limits, so one workload claimed all of it. The last revision asked 350m.',
      ],
      relatedTabs: [
        { label: 'Open cluster capacity', href: '/ops/clusters/prod-apse1' },
        { label: 'Open payments workloads', href: '/ops/workloads/prod-apse1/payments/fraud-scorer' },
      ],
    },
    hints: [
      'One team can starve another only if the scheduler was told to reserve that much. Read requests first, limits second.',
      'Fix the workload, then make the number enforceable: a quota is only a guardrail if it is smaller than what one team can consume.',
      'Set fraud-scorer requests to 500m/512Mi, then tighten the payments quota to a number one workload cannot eat. A ceiling that equals the floor is not a guardrail.',
    ],
    runbook: [
      {
        title: 'Check',
        body: 'kubectl get pods -o wide to see who shares the hot node, describe the node for requested vs allocatable, then the Deployment\'s requests and limits. Requests above limits is the tell.',
      },
      {
        title: 'Fix',
        body: 'Right-size requests to observed usage. Then tighten the namespace ResourceQuota and add a LimitRange so the next over-request is rejected at admission, not discovered at 97% CPU.',
      },
      {
        title: 'Verify',
        body: 'Node CPU under 70%, fraud scoring p99 under 1s, neighbor throttling under 5%, and the quota visible on the namespace.',
      },
    ],
    checks: [
      {
        id: 'inc-17-requests',
        label: 'fraud-scorer requests fit the namespace (cpu ≤ 1, memory ≤ 1Gi)',
        type: 'state',
        predicate: 'workload-requests',
        workload: 'fraud-scorer',
        clusterId: 'prod-apse1',
        maxCpu: '1',
        maxMemory: '1Gi',
      },
      {
        id: 'inc-17-ready',
        label: 'fraud-scorer is available in ap-southeast-1',
        type: 'state',
        predicate: 'workload-ready',
        workload: 'fraud-scorer',
        clusterId: 'prod-apse1',
      },
    ],
    commands: [
      'kubectl config use-context prod-apse1',
      'kubectl -n payments get pods -o wide',
      'kubectl -n payments describe deployment fraud-scorer | grep -A8 resources',
      'kubectl -n payments set resources deployment/fraud-scorer --requests=cpu=500m,memory=512Mi',
      'kubectl apply -f - <<\'EOF\'\napiVersion: v1\nkind: ResourceQuota\nmetadata:\n  name: payments-quota\n  namespace: payments\nspec:\n  hard:\n    requests.cpu: "24"\n    requests.memory: 48Gi\n    pods: "40"\nEOF',
      'kubectl -n payments get resourcequota',
    ],
    resolution: {
      rootCause:
        'fraud-scorer\'s CPU request was raised to 8 per pod during a latency experiment. Three replicas reserved 24 CPU — the whole payments quota — on nodes shared with payment-gateway, so neighbors were squeezed while the workload itself was throttled by its 700m limit. The quota was large enough to allow it and nothing compared requests to limits.',
      fix: 'Lowered requests to 500m/512Mi and tightened the payments ResourceQuota so one workload cannot reserve the whole namespace.',
      verify:
        'Node CPU back under 70%, fraud scoring p99 under 1s, neighbor throttling under 5%, and the tightened quota visible on the namespace.',
      watch:
        'Node CPU and per-workload throttling for 30 minutes. Add a LimitRange so request/limit ratios are validated before a human has to notice them.',
      postmortem:
        'A performance experiment set CPU requests far above the workload\'s limits and shipped them to production, where the scheduler honoured the request. The noisy neighbor was simply the largest tenant, and the namespace quota was generous enough that the largest tenant could take the whole floor.',
      lesson:
        'Requests are a scheduling reservation, not a performance dial. A quota is how you make that sentence true for the next team.',
    },
  },

  'inc-18': {
    id: 'inc-18',
    sitrep: {
      headline: 'Admission is blocking identity-api because its base image carries a critical CVE.',
      customerImpact:
        'The identity rollout in us-east-1 is rejected at pod creation, so no new pods come up. Logins still work on v2.21.0 — the same image that contains the vulnerable OpenSSL. No user-visible errors yet; it is a security exposure with a rollout stuck.',
      pager:
        'ImagePolicyViolation · vela/identity-api:v2.21.0 · CVE-2026-9911 (Critical) · admission denied',
      blastRadius:
        'prod-use1 / identity: the rollout only. v2.21.0 keeps serving, which means the vulnerable image stays in production until you ship the patched build.',
      startedAtLabel: '01:58 UTC',
    },
    signals: {
      metrics: [
        { label: 'Admission denials', value: '9', unit: 'in 30m', status: 'critical' },
        { label: 'Pod update progress', value: '0', unit: '%', status: 'warning' },
        { label: 'Critical findings', value: '1', unit: 'CVE-2026-9911', status: 'critical' },
        { label: 'CVSS', value: '9.8', unit: 'score', status: 'critical' },
        { label: 'Pods on v2.21.0', value: '4', unit: 'of 4', status: 'warning' },
      ],
      logs: [
        {
          level: 'error',
          source: 'admission-webhook',
          message:
            'Error creating: pods "identity-api-1a2h8s-x2k4p" is forbidden: image vela/identity-api:v2.21.0 has 1 critical vulnerability (CVE-2026-9911, package openssl 3.1.4-r0)',
        },
        {
          level: 'error',
          source: 'registry scan',
          message: 'scan complete: 1 critical, 4 high · fixed in openssl 3.1.6-r0',
        },
        {
          level: 'info',
          source: 'identity-api-1a2h8s-x2k4p',
          message: 'POST /v1/token 200 18ms',
        },
      ],
      evidence: [
        'This is policy, not runtime: the image pulls fine, it just is not allowed to run. Read the admission message, it names the CVE and the fixed package version.',
        'v2.21.1 is already built from the patched base (openssl 3.1.6-r0) and scans clean. It is in the registry, untagged for prod.',
        'Rolling back to v2.20.x moves the CVE, it does not fix it — the vulnerable OpenSSL lives in the base layer of every build before 2.21.1.',
      ],
      relatedTabs: [
        { label: 'Open registry scan', href: '/ops/registry' },
        { label: 'Open identity workload', href: '/ops/workloads/prod-use1/identity/identity-api' },
      ],
    },
    hints: [
      'Pods rejected rather than crashlooping means policy, not runtime. The admission message tells you exactly which image and which CVE.',
      'Find a build of the same service that scans clean and is already pushed. You are not arguing with the policy today; you are shipping the patched base.',
      'Set identity-api to v2.21.1 and roll out. Then confirm the scan is no longer critical and all four pods are on the new tag — not just that the rollout says complete.',
    ],
    runbook: [
      {
        title: 'Check',
        body: 'kubectl describe rs → FailedCreate events with the admission message. Then the registry: scan results for the repo, and the digest of the patched build. Confirm the fix version, not just "newer".',
      },
      {
        title: 'Fix',
        body: 'Set the image to the patched build and roll out. If the policy blocks it, check that the rebuild actually changed the base layer — retagging the old image is the classic mistake.',
      },
      {
        title: 'Verify',
        body: 'All pods on v2.21.1, image severity no longer critical, rollout complete, and login error rate unchanged or better.',
      },
    ],
    checks: [
      {
        id: 'inc-18-severity',
        label: 'vela/identity-api no longer scans critical',
        type: 'state',
        predicate: 'image-severity',
        repo: 'vela/identity-api',
        not: 'critical',
      },
      {
        id: 'inc-18-image',
        label: 'identity-api runs v2.21.1 (patched base)',
        type: 'state',
        predicate: 'workload-image',
        workload: 'identity-api',
        clusterId: 'prod-use1',
        tag: 'v2.21.1',
      },
      {
        id: 'inc-18-ready',
        label: 'identity-api is available in us-east-1',
        type: 'state',
        predicate: 'workload-ready',
        workload: 'identity-api',
        clusterId: 'prod-use1',
      },
    ],
    commands: [
      'kubectl config use-context prod-use1',
      'kubectl -n identity describe rs -l app=identity-api | grep -A4 "FailedCreate"',
      'kubectl -n identity get deployment identity-api -o yaml | grep -i image',
      'kubectl -n identity set image deployment/identity-api identity-api=vela/identity-api:v2.21.1',
      'kubectl -n identity rollout status deployment/identity-api',
      'kubectl -n identity get pods -o wide',
    ],
    resolution: {
      rootCause:
        'The base image (node:20-alpine + openssl/libssl3 3.1.4-r0) carried CVE-2026-9911, a critical remote-code-execution flaw in TLS renegotiation. Admission policy rejects any image with a critical finding, so every pod creation in the rollout was denied.',
      fix: 'Updated identity-api to v2.21.1, rebuilt from the patched base (openssl 3.1.6-r0), and rolled it out.',
      verify:
        'Image scan severity is no longer critical, all four pods report v2.21.1, and login latency and error rate are unchanged.',
      watch:
        'Registry scan results and admission denials for 30 minutes. Then wire base-image rebuilds to the CVE feed so this is a pipeline event, not an incident.',
      postmortem:
        'A critical CVE in a base layer reached a rollout because the rebuild was manual and the policy caught it at admission rather than in the pipeline. The block was correct and the on-call spent time investigating a pod that never existed. A rebuild trigger on critical findings would have made this a routine promotion.',
      lesson:
        'Patch the base, rebuild, and promote a clean digest. A rollback is not remediation for a CVE that lives in the base layer.',
    },
  },

  'inc-19': {
    id: 'inc-19',
    sitrep: {
      headline: 'A worker in us-east-1 stopped heartbeating eight minutes ago; the pods on it still say Running.',
      customerImpact:
        'Nine pods on the node are unreachable but not yet rescheduled, so checkout p99 is 2.3s and about 1.2% of US requests 5xx. One checkout-web replica is effectively dead weight; the rest of the cluster is carrying it.',
      pager:
        'NodeNotReady · ip-10-42-19-10.us-east-1.compute.internal · kubelet last heartbeat 8m ago',
      blastRadius:
        'prod-use1 / node-3 (worker) and the nine pods scheduled there, including one checkout-api and one checkout-web replica. Other nodes are healthy.',
      startedAtLabel: '01:47 UTC',
    },
    signals: {
      metrics: [
        { label: 'Node Ready', value: 'False', unit: 'condition', status: 'critical' },
        { label: 'Last heartbeat', value: '8', unit: 'min ago', status: 'critical' },
        { label: 'Pods on node', value: '9', unit: 'pods', status: 'warning' },
        { label: 'Checkout p99', value: '2,300', unit: 'ms', status: 'warning' },
        { label: 'Checkout 5xx', value: '1.2', unit: '%', status: 'warning' },
      ],
      logs: [
        {
          level: 'error',
          source: 'kubelet (node-3)',
          message: 'Kubelet stopped posting node status — last heartbeat 8m ago',
        },
        {
          level: 'error',
          source: 'node-problem-detector',
          message: 'kernel: nf_conntrack: table full, dropping packet',
        },
        {
          level: 'error',
          source: 'kubelet (node-3)',
          message: 'PLEG is not healthy: pleg was last seen active 8m ago',
        },
      ],
      evidence: [
        'The node is NotReady but its pods still show Running. That status is stale until the node controller evicts them — the dashboard is describing the past.',
        'checkout-api has a PodDisruptionBudget with minAvailable 4. Drain carefully or you will block, and blocked is better than violated.',
        'The kubelet is wedged on a conntrack table overflow. Replacing the instance is faster and safer than debugging a node that cannot report its own state.',
      ],
      relatedTabs: [
        { label: 'Open node drawer', href: '/ops/clusters/prod-use1' },
        { label: 'Open checkout workload', href: '/ops/workloads/prod-use1/checkout/checkout-api' },
      ],
    },
    hints: [
      'NotReady is a node verdict, not a pod verdict. Read conditions and lastHeartbeat before you read pod status.',
      'Cordon and drain first, then decide whether to fix the kubelet or replace the node. A wedged kubelet is usually a replace, not a repair.',
      'Drain node-3 with the PDB in mind, replace the instance, and confirm checkout-api never dropped below 4 available while the pods moved.',
    ],
    runbook: [
      {
        title: 'Check',
        body: 'kubectl get nodes; describe node → Ready condition, lastHeartbeat, and the pods it claims to run. Check the PDB before draining so you know what "safe" means.',
      },
      {
        title: 'Fix',
        body: 'Cordon, drain with --ignore-daemonsets --delete-emptydir-data, then replace the instance (or reboot the kubelet if the cause is benign). Pods reschedule to healthy nodes.',
      },
      {
        title: 'Verify',
        body: 'Node Ready, nine pods Running elsewhere, checkout 5xx under 0.5%, and the PDB never reported a violation.',
      },
    ],
    checks: [
      {
        id: 'inc-19-node',
        label: 'Every node in us-east-1 is Ready',
        type: 'state',
        predicate: 'node-ready',
        clusterId: 'prod-use1',
      },
      {
        id: 'inc-19-pods',
        label: 'All checkout pods are ready',
        type: 'state',
        predicate: 'pods-healthy',
        namespace: 'checkout',
        clusterId: 'prod-use1',
      },
      {
        id: 'inc-19-ready',
        label: 'checkout-api is fully available in us-east-1',
        type: 'state',
        predicate: 'workload-ready',
        workload: 'checkout-api',
        clusterId: 'prod-use1',
      },
    ],
    commands: [
      'kubectl config use-context prod-use1',
      'kubectl get nodes',
      'kubectl describe node ip-10-42-19-10.us-east-1.compute.internal | grep -A8 Conditions',
      'kubectl -n checkout get pdb',
      'kubectl cordon ip-10-42-19-10.us-east-1.compute.internal',
      'kubectl drain ip-10-42-19-10.us-east-1.compute.internal --ignore-daemonsets --delete-emptydir-data',
      'kubectl delete node ip-10-42-19-10.us-east-1.compute.internal',
      'kubectl get nodes',
    ],
    resolution: {
      rootCause:
        'The kubelet on node-3 wedged after a conntrack table overflow and stopped posting node status. The node controller had not yet evicted its pods, so the pods looked Running while receiving no traffic.',
      fix: 'Cordoned and drained node-3, then replaced the instance; its pods rescheduled across healthy workers.',
      verify:
        'Node Ready, all nine pods Running on other nodes, checkout 5xx under 0.5%, and no PDB violation during the drain.',
      watch:
        'Node conditions and checkout error rate for 30 minutes. Add a conntrack usage alert and a kubelet heartbeat alert shorter than the eviction timeout.',
      postmortem:
        'A kernel resource limit on one node wedged the kubelet, and the node controller\'s eviction delay kept dead pods in the Running state. The outage lasted as long as the gap between "node dead" and "pods rescheduled", not as long as the drain. Faster node detection would have shortened it.',
      lesson:
        'Node status and pod status disagree during a failure; believe the node. Cordon, drain, verify the PDB, then replace.',
    },
  },

  'inc-20': {
    id: 'inc-20',
    sitrep: {
      headline: 'us-east-1 is degraded and half the checkout pods are down. Shift traffic to eu-west-1 and ap-southeast-1, then prove it.',
      customerImpact:
        'US checkout 5xx is 22.4% — about 410 failed checkouts a minute — while EU and APAC are clean. Every minute spent repairing the region is a minute customers keep failing; the global error budget has 41 minutes left.',
      pager:
        'REGION_DEGRADED · prod-use1 · checkout 5xx 22.4% · error budget 41m · failover recommended',
      blastRadius:
        'prod-use1 / checkout and everything that routes to it. EU and APAC will absorb the shifted load at roughly 1.4x their normal traffic.',
      startedAtLabel: '02:11 UTC',
    },
    signals: {
      metrics: [
        { label: 'Checkout 5xx (us-east-1)', value: '22.4', unit: '%', status: 'critical' },
        { label: 'Ready pods (us-east-1)', value: '3', unit: 'of 6', status: 'critical' },
        { label: 'EU 5xx', value: '0.1', unit: '%', status: 'ok' },
        { label: 'APAC 5xx', value: '0.1', unit: '%', status: 'ok' },
        { label: 'Error budget left', value: '41', unit: 'min', status: 'critical' },
      ],
      logs: [
        {
          level: 'error',
          source: 'ingress-nginx',
          message: 'upstream checkout-api: no healthy upstream (3/6 endpoints ready)',
        },
        {
          level: 'error',
          source: 'checkout-api-1ipqipt-m8q7r (previous)',
          message: 'panic: checkout build 2.15.0 failed startup — flag checkout_v3 missing',
        },
        {
          level: 'warn',
          source: 'failover-controller',
          message: 'health check prod-use1: 3/3 failed · recommendation: shift traffic to prod-euw1, prod-apse1',
        },
      ],
      evidence: [
        'The bad revision exists only in us-east-1. EU and APAC run v2.14.1 and are healthy, so this is a regional blast radius, not a global code problem.',
        'Failover moves traffic; it does not repair the region. Get customers onto healthy capacity first, then repair with the pressure off.',
        'The target regions have been absorbing cross-region spillover at 1.4x since 01:20 — confirm their pods are Ready before you double their load.',
      ],
      relatedTabs: [
        { label: 'Open region map', href: '/ops/clusters' },
        { label: 'Open deploy console', href: '/ops/deploy' },
      ],
    },
    hints: [
      'When a whole region is degraded, the fastest customer win is to stop sending it traffic. Repair is a second incident.',
      'Check that the failover targets are healthy and at capacity before you flip the switch — you are about to hand them double the load.',
      'Fail over traffic away from prod-use1, then confirm checkout-api is Ready in eu-west-1 and ap-southeast-1 and the 5xx rate falls below 1%. Only then go back and fix us-east-1.',
    ],
    runbook: [
      {
        title: 'Check',
        body: 'Per-region error rate and ready replicas. Confirm the target regions have capacity and the same known-good revision, and know how to shift traffic back before you shift it away.',
      },
      {
        title: 'Fix',
        body: 'Fail traffic over from prod-use1 to eu-west-1 and ap-southeast-1. This is a routing change, not a rollout; the degraded region keeps its pods so you can repair it without a second outage.',
      },
      {
        title: 'Verify',
        body: 'Global 5xx under 1% for 10 minutes, both target regions Ready at full replicas, latency inside SLO, and the failover state visible on the region map.',
      },
    ],
    checks: [
      {
        id: 'inc-20-failover',
        label: 'Traffic is failed over away from prod-use1',
        type: 'state',
        predicate: 'failover-active',
      },
      {
        id: 'inc-20-eu',
        label: 'checkout-api is available in eu-west-1',
        type: 'state',
        predicate: 'workload-ready',
        workload: 'checkout-api',
        clusterId: 'prod-euw1',
      },
      {
        id: 'inc-20-apac',
        label: 'checkout-api is available in ap-southeast-1',
        type: 'state',
        predicate: 'workload-ready',
        workload: 'checkout-api',
        clusterId: 'prod-apse1',
      },
    ],
    commands: [
      'kubectl config use-context prod-euw1',
      'kubectl -n checkout get pods',
      'kubectl config use-context prod-apse1',
      'kubectl -n checkout get pods',
      'Use Command Center → prod-use1 region card → Fail over traffic',
      'kubectl config use-context prod-use1',
      'kubectl -n checkout get pods',
    ],
    resolution: {
      rootCause:
        'A checkout build that panics without its feature flag was rolled out in us-east-1 only, taking out half the regional replicas. The region, not the code, was the blast radius: the other two regions ran the known-good revision.',
      fix: 'Failed traffic over from prod-use1 to eu-west-1 and ap-southeast-1, then verified both regions were serving at full replicas.',
      verify:
        'Global checkout 5xx under 1% for 10 minutes, both target regions Ready with full replicas, and the region map showing the active failover.',
      watch:
        'Global 5xx and target-region saturation for 30 minutes. Repair us-east-1 with traffic off it, then fail back deliberately — and fix the release gate that let the canary reach half a region.',
      postmortem:
        'A regional canary failure was treated as a deploy problem while customers kept hitting the failing region for twenty minutes. Failover was available the whole time and was the correct first move. The capstone lesson is sequencing: stop the bleeding, then diagnose.',
      lesson:
        'Failover is a customer-protection control, not an admission of defeat. Shift traffic first, repair second, and prove both with the same metrics.',
    },
  },
};

export default INCIDENTS_CONTENT;
