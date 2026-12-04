// Spaced-review drills. Server-gated by the Academy review page; not imported by
// the public catalog. Each drill is a scenario, not a definition recall.

export const DRILLS = [
  {
    id: 'drill-crashloop',
    skill: 'container health',
    title: 'The two-second exit',
    scenario: 'A pod is in CrashLoopBackOff. The current container has no useful logs. It restarted 14 times in 10 minutes.',
    question: 'What is the highest-signal next command?',
    options: [
      'kubectl logs <pod> --previous --tail=80',
      'kubectl top pod <pod>',
      'kubectl rollout restart deployment/<name>',
      'kubectl delete pod <pod>'
    ],
    answer: 0,
    explanation: 'The previous container is where a startup failure leaves its last words. The current container may have died before logging anything useful.'
  },
  {
    id: 'drill-image-pull',
    skill: 'registry',
    title: 'The tag that never existed',
    scenario: 'Pods show ImagePullBackOff. The deploy pipeline says it pushed v3.8.0. The registry audit shows a 200 for v3.8.0 but the kubelet asks for v3.8.0-typo.',
    question: 'What should you check first?',
    options: [
      'The Deployment image field and the registry digest for that exact tag',
      'The node kubelet version',
      'The HPA target CPU',
      'The Service selector'
    ],
    answer: 0,
    explanation: 'ImagePullBackOff is usually a name/tag/credential problem. Compare what the workload asks for with what the registry actually has.'
  },
  {
    id: 'drill-pending',
    skill: 'scheduling',
    title: 'Pending in the parking lot',
    scenario: 'A pod is Pending. The scheduler event says "0/6 nodes are available: 6 Insufficient cpu". The pod requests 8 CPU and each worker allocates 15.5.',
    question: 'What is the smallest safe fix to try first?',
    options: [
      'Lower the request to a value that fits the workload and node headroom',
      'Delete the node',
      'Add a taint to every node',
      'Set replicas to 0'
    ],
    answer: 0,
    explanation: 'The scheduler is following your request. Right-size the request (after checking actual usage), or add capacity if the request is genuinely needed.'
  },
  {
    id: 'drill-endpoints',
    skill: 'networking',
    title: 'The 502 with healthy pods',
    scenario: 'Pods are Ready. Requests through the Service return 502. `kubectl get endpoints` shows `<none>`.',
    question: 'What is the most likely cause?',
    options: [
      'The Service selector does not match the pod labels',
      'The pods are OOMKilled',
      'The image tag is wrong',
      'The HPA is at max replicas'
    ],
    answer: 0,
    explanation: 'A Service without endpoints cannot route traffic even if the pods are healthy. Check the selector against the pod labels first.'
  },
  {
    id: 'drill-probes',
    skill: 'container health',
    title: 'The probe that killed a healthy app',
    scenario: 'A new Deployment never becomes Ready, but the app responds on `/health`. The readiness probe points at `/healthz`.',
    question: 'What should you change?',
    options: [
      'Patch the readiness probe path to `/health` and watch the rollout',
      'Increase the memory limit',
      'Scale the Deployment to zero and back',
      'Delete the namespace'
    ],
    answer: 0,
    explanation: 'Readiness fails mean the pod is removed from endpoints; a wrong path is a self-inflicted outage. Fix the probe and verify the rollout.'
  },
  {
    id: 'drill-oom',
    skill: 'container health',
    title: 'The 137 exit code',
    scenario: 'A worker is OOMKilled every few minutes. Its memory limit is 128Mi and the app’s steady state is around 600Mi.',
    question: 'What is the right first move?',
    options: [
      'Raise the memory limit to a measured value and investigate the leak',
      'Raise the CPU limit',
      'Add a liveness probe',
      'Restart the node'
    ],
    answer: 0,
    explanation: 'Exit 137 + OOMKilled is a memory cgroup kill. Raise the limit to a measured value, then investigate why the app needs that much.'
  },
  {
    id: 'drill-rollback',
    skill: 'rollbacks',
    title: 'The rollback that wasn’t',
    scenario: 'You roll back to revision 3. The error rate drops for two minutes and then climbs again. The current revision is 4 and the app has a schema migration.',
    question: 'What did the rollback actually do?',
    options: [
      'Created a new revision pointing at the old template; the database schema may still be new',
      'Rewrote history and deleted revision 4',
      'Restored the database automatically',
      'Reverted the Service selector'
    ],
    answer: 0,
    explanation: 'Kubernetes rollback restores the pod template, not your data or schema. If a migration shipped, the old image may be incompatible with the new database.'
  },
  {
    id: 'drill-canary',
    skill: 'rollouts',
    title: 'The canary is failing at 25%',
    scenario: 'A canary in one region has a 2.8x error rate. The other two regions are clean. The rollout is paused.',
    question: 'What is the safest sequence?',
    options: [
      'Keep the canary paused, inspect the failing region, abort and roll back, then verify health',
      'Promote to 100% to gather more data',
      'Delete the Service',
      'Scale the canary to zero without a rollback'
    ],
    answer: 0,
    explanation: 'Paused is a feature. Keep the blast radius small, diagnose, abort, roll back, and prove recovery with metrics/logs before promoting anything.'
  },
  {
    id: 'drill-backup',
    skill: 'backups',
    title: 'Backup green, restore unknown',
    scenario: 'The backup dashboard says green. The last restore drill was 80 days ago. A PVC was deleted in staging.',
    question: 'What should you do before trusting the backup?',
    options: [
      'Restore it into staging, verify checksums/object counts, and run a smoke check',
      'Assume the green status means the data is recoverable',
      'Take a second backup immediately',
      'Restart the backup controller'
    ],
    answer: 0,
    explanation: 'A backup is a rumor until restored. Verify the restore target, integrity, and application behavior; RPO without a restore proof is theater.'
  },
  {
    id: 'drill-etcd',
    skill: 'disaster recovery',
    title: 'The control plane is degraded',
    scenario: 'The API server is slow, etcd reports quorum loss, and the last snapshot is 26 hours old.',
    question: 'What is the priority order?',
    options: [
      'Protect the current snapshot, restore quorum from a known-good point, verify the API, then investigate the upgrade',
      'Delete the etcd pods and hope the scheduler recreates them',
      'Scale the application to zero',
      'Rotate every TLS certificate'
    ],
    answer: 0,
    explanation: 'Do not destroy the only evidence. Preserve the snapshot, restore a known-good state, verify the control plane, then do the root-cause work.'
  },
  {
    id: 'drill-hpa',
    skill: 'scaling',
    title: 'The HPA that couldn’t',
    scenario: 'Traffic doubled, replicas stayed at 4, and the HPA events say it cannot get CPU metrics.',
    question: 'What is the most likely root cause?',
    options: [
      'The pods have no CPU requests, so the HPA cannot compute utilization',
      'The nodes are too fast',
      'The Service has too many endpoints',
      'The image tag is immutable'
    ],
    answer: 0,
    explanation: 'HPA utilization is a percentage of requests. No request means no denominator. Set requests based on real usage, then tune the target.'
  },
  {
    id: 'drill-drain',
    skill: 'infrastructure',
    title: 'Drain without an outage',
    scenario: 'You need to drain a worker. The service has a PDB with minAvailable=4 and currently runs 5 ready pods.',
    question: 'What should you check before draining?',
    options: [
      'The PDB and eviction budget; drain one node at a time and verify readiness',
      'Only the node’s CPU percentage',
      'Whether the node has a public IP',
      'The image pull policy'
    ],
    answer: 0,
    explanation: 'Drain evicts pods. PDBs cap voluntary disruption. Check the budget, drain one node, verify the service stays available, then continue.'
  }
];

export default DRILLS;
