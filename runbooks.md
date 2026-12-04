# STEVEDORE — Operational Runbooks

**Version:** 1.0.0 · 2026-12-02
**What this is:** the runbooks used in the simulator and shown (as excerpts) in incident workspaces.
They are written to be followed by an operator under pressure: symptom → evidence → commands →
verification → rollback/restore. They are simulated; commands mutate simulation state.
**Rule:** a runbook is not a copy-paste solution. It tells you where to look and how to prove the fix.

> Legend: `cluster` is one of `prod-use1`, `prod-euw1`, `prod-apse1`, `staging-usw2`, `edge-gru`.
> All commands assume the incident context; add `-n <namespace>` where relevant.

---

## RB-01 — CrashLoopBackOff

**Symptoms:** pod restarts climbing, `CrashLoopBackOff`, readiness never true, 5xx from the service.
**Evidence:** last state/exit code, previous logs, env/config change, probe failures, events.
**Commands:**

```bash
kubectl get pods -n checkout -o wide
kubectl describe pod <pod> -n checkout          # Last State, Exit Code, Restart Count, Events
kubectl logs <pod> -n checkout --previous --tail=100
kubectl get events -n checkout --sort-by=.lastTimestamp | tail -20
kubectl get deploy checkout-api -n checkout -o yaml | grep -A20 env
```

**Diagnose:** exit 1 with a stack trace → app/config error; 137 → OOM (see RB-05); 143 → SIGTERM
(often a failing startup probe killing a slow boot); `CreateContainerConfigError` → missing
ConfigMap/Secret key.
**Fix:** correct env/config, image tag, or probe; `kubectl rollout restart` or `set env`; apply the
manifest.
**Verify:** restarts stable for 5 minutes, readiness true, `kubectl logs` shows a clean start,
service error rate back under threshold.
**Rollback:** if the crash started with the last revision, `kubectl rollout undo deploy/<name>`;
confirm the new revision and stable pods. Do not roll back a schema migration blindly.

---

## RB-02 — ImagePullBackOff / ErrImagePull

**Symptoms:** pods `ImagePullBackOff`, `ErrImagePull`, or `ContainerCreating` forever.
**Evidence:** event message (`manifest unknown`, `unauthorized`, `not found`), tag vs digest,
registry credentials, image scan/pull state.
**Commands:**

```bash
kubectl describe pod <pod> -n checkout | sed -n '/Events/,$p'
kubectl get deploy checkout-api -n checkout -o jsonpath='{.spec.template.spec.containers[*].image}'
crictl images | grep checkout
docker pull vela/checkout-api:<tag>
kubectl get secret regcred -n checkout -o name
```

**Diagnose:** typo'd tag (`v2.14.1` vs `v2.14.10`), deleted tag, wrong registry host, expired pull
secret, or a digest that no longer exists.
**Fix:** set a valid tag/digest, repair the pull secret, or promote the correct image.
**Verify:** `kubectl get pods` shows `Running`/ready, events show `Pulled`, registry pulled count
increments.
**Rollback:** point the deployment back at the last known-good digest; never "fix" a pull error by
loosening registry auth.

---

## RB-03 — Pending pods (unschedulable)

**Symptoms:** pods `Pending`, desired replicas not ready, rollout stalls, capacity looks available.
**Evidence:** scheduler event (`Insufficient cpu`, `node(s) had taint`, `didn't match affinity`,
`exceeded quota`), requests vs allocatable, PVC binding.
**Commands:**

```bash
kubectl describe pod <pod> -n checkout | sed -n '/Events/,$p'
kubectl describe node <node> | grep -A8 'Allocated resources'
kubectl get nodes -o custom-columns=NAME:.metadata.name,CPU:.status.allocatable.cpu,MEM:.status.allocatable.memory
kubectl get resourcequota,limitrange -n checkout
kubectl get pvc -n checkout
```

**Diagnose:** requests exceed allocatable, taints without tolerations, affinity/anti-affinity
unsatisfiable, namespace quota exhausted, PVC unbound, or a PDB blocking eviction.
**Fix:** right-size requests, add toleration/affinity, raise quota, bind the PVC, or add capacity.
Do not delete pods blindly; the scheduler will recreate the same Pending pod.
**Verify:** pod scheduled with a node assignment, ready, rollout progresses.
**Rollback:** revert the resource change that made the workload unschedulable.

---

## RB-04 — Service 502 / DNS failure

**Symptoms:** 502/503 at the ingress, intermittent timeouts, `could not resolve host`, service
reachable from one namespace but not another.
**Evidence:** endpoints list, selector match, port/targetPort, NetworkPolicy, CoreDNS pods/logs,
`dig` from inside a pod.
**Commands:**

```bash
kubectl get svc,endpoints -n checkout
kubectl get pods -n checkout --show-labels | grep checkout-api
kubectl get networkpolicy -n checkout -o yaml
kubectl exec -it <pod> -n checkout -- sh -c 'getent hosts checkout-api; wget -qO- localhost:8080/healthz'
kubectl logs -n kube-system -l k8s-app=kube-dns --tail=50
```

**Diagnose:** empty endpoints → selector/label mismatch or unready pods; 502 with healthy pods →
wrong `targetPort`; resolved name but timeout → NetworkPolicy or egress; CoreDNS errors → DNS path.
**Fix:** correct selector/port, label the pods, allow DNS in the policy, or restart CoreDNS if it is
genuinely unhealthy.
**Verify:** endpoints populated, `curl` returns 200 from inside the namespace, ingress 5xx back under
threshold, DNS resolves consistently.
**Rollback:** revert the Service/NetworkPolicy change; a selector fix is safer than deleting the
Service.

---

## RB-05 — OOMKilled

**Symptoms:** exit code 137, `OOMKilled` last state, restarts spike under load, latency climbs before
the kill.
**Evidence:** memory limit/request, usage curve, OOM events, heap/leak signal, node memory pressure.
**Commands:**

```bash
kubectl describe pod <pod> -n checkout | grep -E 'Last State|Exit Code|Limits|Requests' -A3
kubectl top pod <pod> -n checkout --containers
kubectl get events -n checkout | grep -i oom
kubectl logs <pod> -n checkout --previous --tail=50
```

**Diagnose:** limit too low for normal peak, a leak, a traffic spike, or a noisy neighbour on the
node. Distinguish "limit too small" from "app allocates unbounded".
**Fix:** raise the limit with evidence (and the request), fix the leak, add HPA/capacity, or evict the
noisy neighbour. Raising a limit without a request can make scheduling worse.
**Verify:** no OOM in 30 minutes, restarts stable, memory plateaus below the limit, p99 recovers.
**Rollback:** revert the limit change if it destabilized scheduling; never remove limits entirely in
production.

---

## RB-06 — Rollout stuck

**Symptoms:** `kubectl rollout status` never completes, new ReplicaSet not ready, old pods still
serving, deploy says "progressing" forever.
**Evidence:** deployment conditions, ReplicaSet events, probe failures, image pull, quota, PDB.
**Commands:**

```bash
kubectl rollout status deploy/checkout-api -n checkout --timeout=60s
kubectl describe deploy checkout-api -n checkout | sed -n '/Conditions/,$p'
kubectl get rs -n checkout -l app=checkout-api
kubectl describe pod <new-pod> -n checkout | sed -n '/Events/,$p'
kubectl rollout history deploy/checkout-api -n checkout
```

**Diagnose:** readiness probe path/port wrong, image pull failing, insufficient capacity, quota, or
`maxUnavailable` too strict for the PDB.
**Fix:** pause the rollout, correct the probe/image/resources, resume; or abort and roll back.
**Verify:** new ReplicaSet ready, old scaled down, `rollout status` successful, error rate stable,
revision annotated with the change cause.
**Rollback:** `kubectl rollout undo deploy/checkout-api --to-revision=<N>`; verify a **new** revision
exists and pods run the old digest. Do not rewrite history.

---

## RB-07 — Node pressure / NotReady

**Symptoms:** node `NotReady`, `MemoryPressure`/`DiskPressure`/`PIDPressure`, pods evicted, latency
across workloads on that node.
**Evidence:** node conditions, kubelet status, eviction events, disk/inode usage, top pods.
**Commands:**

```bash
kubectl get nodes -o wide
kubectl describe node <node> | sed -n '/Conditions/,$p'
kubectl get events -A --field-selector involvedObject.name=<node> --sort-by=.lastTimestamp
systemctl status kubelet --no-pager
journalctl -u kubelet --no-pager | tail -50
kubectl get pods -A --field-selector spec.nodeName=<node>
kubectl top pod <pod> -n <namespace> --containers
```

**Diagnose:** disk full from logs/images, memory pressure from a hog, kubelet/crictl failure, or a
network partition. Container health rolls up here when the node is the cause.
**Fix:** cordon first, drain with an eviction preview and PDB check, clean disk/images, fix the hog,
or replace the node. Uncordon only after conditions clear.
**Verify:** node `Ready`, no pressure conditions, pods rescheduled and ready, service SLOs stable.
**Rollback:** uncordon if drain was the mistake; reschedule evicted pods by scaling/restarting.

---

## RB-08 — HPA not scaling

**Symptoms:** traffic up, replicas flat, HPA shows `<unknown>` targets or `FailedGetResourceMetric`.
**Evidence:** HPA events, metrics-server health, missing CPU requests, maxReplicas cap.
**Commands:**

```bash
kubectl get hpa -n checkout
kubectl describe hpa checkout-api -n checkout | sed -n '/Events/,$p'
kubectl get deploy checkout-api -n checkout -o jsonpath='{.spec.template.spec.containers[*].resources}'
kubectl top pods -n checkout
kubectl get apiservice v1beta1.metrics.k8s.io
```

**Diagnose:** HPA cannot compute utilization because requests are unset; metrics-server down; already
at maxReplicas; or a scale-down stabilization window hiding the change.
**Fix:** set CPU/memory requests, repair metrics-server, raise maxReplicas with capacity headroom.
**Verify:** `kubectl get hpa` shows real targets, replicas increase under load, latency recovers, and
scale-down is gradual.
**Rollback:** restore the previous HPA bounds if scaling caused thrash or capacity exhaustion.

---

## RB-09 — Rollback verification

**Symptoms:** a rollback ran but errors persist, pods look mixed, or the "fix" made it worse.
**Evidence:** revision history, deployment image/digest, ReplicaSet age, pod images, 5xx, probe
health, change-cause annotations.
**Commands:**

```bash
kubectl rollout history deploy/checkout-api -n checkout
kubectl rollout status deploy/checkout-api -n checkout
kubectl get deploy checkout-api -n checkout -o jsonpath='{.spec.template.spec.containers[*].image}'
kubectl get rs -n checkout -l app=checkout-api -o wide
kubectl get pods -n checkout -l app=checkout-api -o custom-columns=NAME:.metadata.name,IMAGE:.spec.containers[*].image,READY:.status.containerStatuses[*].ready
kubectl logs -l app=checkout-api -n checkout --since=5m | grep -iE 'error|timeout|502' | head
```

**Diagnose:** wrong target revision, rollout still progressing, image digest differs from the
intended one, or the app has a schema dependency the code rollback cannot reverse.
**Fix:** roll forward to the correct revision; if schema changed, follow the migration runbook, not
another blind rollback.
**Verify:** a **new** revision exists pointing at the old template, all pods ready on the expected
digest, 5xx under threshold for two ticks/windows, no new OOM, audit entry present.
**Rollback:** if the rollback itself was wrong, roll forward to the last good revision and record the
change cause. Never delete revision history to "clean up".

---

## RB-10 — Backup failure / missed window

**Symptoms:** last successful snapshot age exceeds RPO, backup run `Failed`/`Partial`, CronJob
silently failing, coverage matrix cell stale.
**Evidence:** run error code, object-store credentials, snapshot driver, CronJob history, checksum.
**Commands:**

```bash
velero backup get
velero backup describe <backup> --details
velero backup logs <backup> | tail -80
kubectl get cronjob -n velero
kubectl get jobs -n velero --sort-by=.metadata.creationTimestamp
etcdctl snapshot status /backups/etcd-<ts>.db -w table
```

**Diagnose:** expired object-store credentials, snapshot driver timeout, quota, a suspended
CronJob, or a silent failure with no alert.
**Fix:** repair credentials/policy, run a backup now, verify checksum, and fix the alert that should
have paged. Do not mark the window covered without a verified artifact.
**Verify:** new run `Succeeded`, checksum verified, restore point listed, coverage matrix fresh,
RPO back within target.
**Rollback/restore:** if data loss occurred, restore the newest verified point (RB-11) and record the
actual RPO in the incident.

---

## RB-11 — PVC / namespace restore

**Symptoms:** namespace deleted, PVC corrupted, bad migration, data missing after a deploy; a restore
is required, not a rollback.
**Evidence:** restore points and checksums, PVC/PV state, snapshot status, target capacity, app
smoke check.
**Commands:**

```bash
kubectl get volumesnapshot -n checkout
kubectl describe volumesnapshot <snap> -n checkout
velero restore create <name> --from-backup <backup> --include-namespaces checkout --namespace-mappings checkout:checkout-restore
velero restore describe <name> --details
kubectl get pvc -n checkout-restore
kubectl exec -it <pod> -n checkout-restore -- sh -c 'ls -l /data; sha256sum /data/*.db'
```

**Diagnose:** wrong snapshot age, wrong target, insufficient capacity, version incompatibility, or a
conflict with an existing namespace.
**Fix:** run preflight, restore into a **new** namespace first, verify data and app smoke, then cut
over deliberately. Never silent-overwrite production.
**Verify:** PVC bound, object counts/checksums match, pods ready, app smoke passes, RPO/RTO recorded.
**Rollback:** delete the restored namespace if it is wrong; the source data is untouched. A partial
restore is reported as partial, not success.

---

## RB-12 — etcd quorum loss / control-plane recovery

**Symptoms:** API server errors, `etcdserver: no leader`, scheduler/controller-manager degraded,
`kubectl` timeouts, workloads still running but the control plane is not.
**Evidence:** etcd endpoint health/status, member list, API server logs, static pod status, snapshot
age.
**Commands:**

```bash
etcdctl endpoint health --cluster
etcdctl endpoint status --cluster -w table
etcdctl member list -w table
crictl ps | grep -E 'etcd|kube-apiserver'
journalctl -u kubelet --no-pager | tail -80
etcdctl snapshot status /backups/etcd-<ts>.db -w table
```

**Diagnose:** lost quorum (majority down), split brain, corrupted member, or a bad restore that
rejoined the wrong cluster.
**Fix:** restore **one** member from a verified snapshot to a new data dir, fix peer URLs, start it,
then rejoin/rebuild the others one at a time. Never restore all members from different snapshots.
**Verify:** quorum restored, `endpoint health` green, API server serving, controllers reconciled,
workloads still healthy, new snapshot taken.
**Rollback:** if the restore worsens quorum, stop and restore the pre-change snapshot; do not keep
restarting members blindly. Record the data-loss window (RPO).

---

## RB-13 — Certificate expiry

**Symptoms:** ingress 502/TLS handshake failures, `x509: certificate has expired`, service-to-service
mTLS failures, browser warnings on an internal host.
**Evidence:** cert expiry/issuer/SAN, `kubectl describe certificate`, ingress secret, cert-manager
logs, app logs.
**Commands:**

```bash
echo | openssl s_client -connect checkout.vela.internal:443 -servername checkout.vela.internal 2>/dev/null | openssl x509 -noout -dates -issuer -subject
kubectl get certificate,order,challenge -A
kubectl describe certificate checkout-tls -n checkout
kubectl get secret checkout-tls -n checkout -o jsonpath='{.data.tls\.crt}' | base64 -d | openssl x509 -noout -dates
kubectl logs -n cert-manager deploy/cert-manager --tail=80
```

**Diagnose:** renewal failed (DNS-01/HTTP-01 challenge), wrong secret referenced, clock skew, or a
manual cert that nobody rotated.
**Fix:** fix the challenge/issuer, force renewal, update the secret, restart ingress if it caches.
**Verify:** new `notAfter` in the future, chain valid, ingress 200, mTLS calls succeed, no new 502s.
**Rollback:** keep the old secret until the new chain is verified; revert the ingress annotation if a
renewal changed the wrong host.

---

## RB-14 — Multi-region failover

**Symptoms:** one region degraded (latency/5xx), global error budget burning, capacity tight in the
survivors, a namespace restore needed after failover.
**Evidence:** per-region error/latency, DNS/traffic weights, capacity headroom, backup age, restore
verification, SLO burn.
**Commands:**

```bash
kubectl --context prod-use1 get nodes
kubectl --context prod-euw1 top nodes
vela backup list --cluster prod-use1
vela restore create --point <id> --target prod-euw1 --namespace checkout
```

**Diagnose:** region-local failure (node/control plane/cert), dependency egress, or capacity
exhaustion in the survivor. Fail over only when the survivor has headroom and a verified restore path.
**Fix:** shift traffic in the Deploy region control (canary → 50% → 100%), restore required
namespaces, scale survivors, communicate the blast radius. Do not fail over into an unverified
backup.
**Verify:** error rate and p99 in the new region within SLO, all namespaces restored with checksums,
traffic weights at 100%, no queue backlog, on-call handoff recorded.
**Rollback:** fail back only after the original region is healthy and has caught up; shift in steps,
not instantly, and keep the old region warm until verification passes.

---

## In-app mapping

| Runbook | Incidents | Modules |
|---|---|---|
| RB-01 CrashLoop | #1, #6 | 1, 7, 9 |
| RB-02 Image pull | #2, #18 | 2, 5 |
| RB-03 Pending | #3, #9 | 6 |
| RB-04 502/DNS | #4, #7 | 3, 8 |
| RB-05 OOM | #5, #17 | 6, 7 |
| RB-06 Rollout stuck | #6, #10 | 9 |
| RB-07 Node pressure | #8, #19 | 6, 12 |
| RB-08 HPA | #9 | 6 |
| RB-09 Rollback verify | #10, #12 | 9 |
| RB-10 Backup failure | #13 | 11 |
| RB-11 PVC restore | #14, #20 | 4, 11 |
| RB-12 etcd recovery | #15 | 11, 12 |
| RB-13 Cert expiry | #16 | 8, 12 |
| RB-14 Multi-region failover | #20 | 12 |
