import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialState } from '../lib/sim/seed.js';
import { reduce } from '../lib/sim/actions.js';
import { evaluateCheck, evaluateChecks } from '../lib/sim/checks.js';
import { seriesFor, kpis, coverageMatrix } from '../lib/sim/selectors.js';
import { Shell } from '../lib/shell/shell.js';

function current() {
  return createInitialState();
}

test('seed world is deterministic and coherent', () => {
  const a = current();
  const b = current();
  assert.equal(a.version, b.version);
  assert.equal(a.clusters.length, 5);
  assert.equal(a.nodes.length, 26);
  assert.ok(a.workloads.length >= 60);
  assert.ok(a.pods.length >= 170);
  assert.equal(a.incidents.filter((i) => i.status === 'active').length, 3);
  assert.equal(a.incidents.length, 20);
  assert.equal(a.slos.length, 6);
  assert.ok(a.backups.restorePoints.length >= 15);
});

test('incident 1: set env clears the crashloop check', () => {
  let state = current();
  const wl = state.workloads.find((w) => w.name === 'checkout-api' && w.clusterId === 'staging-usw2');
  assert.equal(wl.status, 'CrashLoopBackOff');
  const check = { type: 'state', predicate: 'workload-env', workload: 'checkout-api', clusterId: 'staging-usw2', name: 'CHECKOUT_MODE', notValue: 'production-ish' };
  assert.equal(evaluateCheck(state, check).passed, false);
  state = reduce(state, { type: 'SET_ENV', id: wl.id, name: 'CHECKOUT_MODE', value: 'strict' });
  assert.equal(evaluateCheck(state, check).passed, true);
  assert.equal(evaluateCheck(state, { type: 'state', predicate: 'workload-ready', workload: 'checkout-api', clusterId: 'staging-usw2' }).passed, true);
});

test('incident 3: lower requests and pods schedule', () => {
  let state = current();
  const wl = state.workloads.find((w) => w.name === 'payment-gateway' && w.clusterId === 'prod-euw1');
  assert.ok(state.pods.filter((p) => p.workloadId === wl.id).every((p) => p.status === 'Pending'));
  state = reduce(state, { type: 'SET_RESOURCES', id: wl.id, requests: { cpu: '500m', memory: '512Mi' } });
  const check = { type: 'state', predicate: 'workload-ready', workload: 'payment-gateway', clusterId: 'prod-euw1' };
  assert.equal(evaluateCheck(state, check).passed, true);
});

test('scale creates and removes pods without losing the workload', () => {
  let state = current();
  const wl = state.workloads.find((w) => w.name === 'checkout-web' && w.clusterId === 'staging-usw2');
  const before = state.pods.filter((p) => p.workloadId === wl.id).length;
  state = reduce(state, { type: 'SCALE_WORKLOAD', id: wl.id, replicas: before + 2 });
  assert.equal(state.pods.filter((p) => p.workloadId === wl.id).length, before + 2);
  assert.equal(state.workloads.find((w) => w.id === wl.id).replicas, before + 2);
  state = reduce(state, { type: 'SCALE_WORKLOAD', id: wl.id, replicas: 1 });
  assert.equal(state.pods.filter((p) => p.workloadId === wl.id).length, 1);
});

test('rollback creates a new revision and restores the workload', () => {
  let state = current();
  const wl = state.workloads.find((w) => w.name === 'growth-experiments' && w.clusterId === 'prod-euw1');
  const oldRevision = wl.revision;
  state = reduce(state, { type: 'ROLLBACK_REVISION', id: wl.id, revision: 3 });
  const next = state.workloads.find((w) => w.id === wl.id);
  assert.ok(next.revision > oldRevision);
  assert.equal(next.imageTag, 'v1.9.4');
  assert.equal(evaluateCheck(state, { type: 'state', predicate: 'workload-ready', workload: 'growth-experiments', clusterId: 'prod-euw1' }).passed, true);
});

test('backup increases policy freshness and creates a verified restore point', () => {
  let state = current();
  const policy = state.backups.policies.find((p) => p.clusterId === 'prod-euw1' && p.dataClass === 'etcd');
  assert.equal(policy.status, 'Warning');
  state = reduce(state, { type: 'CREATE_BACKUP', clusterId: 'prod-euw1', dataClass: 'etcd', policyId: policy.id });
  const updated = state.backups.policies.find((p) => p.id === policy.id);
  assert.equal(updated.status, 'Healthy');
  assert.ok(state.backups.restorePoints.some((r) => r.clusterId === 'prod-euw1' && r.verified));
  const age = evaluateCheck(state, { type: 'state', predicate: 'backup-age', clusterId: 'prod-euw1', dataClass: 'etcd', maxHours: 1 });
  assert.equal(age.passed, true);
});

test('chart selectors are deterministic and bounded', () => {
  const state = current();
  const a = seriesFor(state, { metric: 'rps', range: '1h' });
  const b = seriesFor(state, { metric: 'rps', range: '1h' });
  assert.equal(a.length, 30);
  assert.deepEqual(a.map((d) => d.v), b.map((d) => d.v));
  assert.ok(a.every((d) => Number.isFinite(d.v)));
  assert.ok(kpis(state).readyPods <= kpis(state).desiredPods);
  assert.equal(coverageMatrix(state).length, 5);
});

test('terminal reads the same state as the dashboard', async () => {
  const state = current();
  const shell = new Shell({ getState: () => state, apply: () => state, getHistory: () => [] });
  const out = await shell.exec('kubectl get pods -n checkout');
  assert.match(out.output, /checkout-api/);
  const logs = await shell.exec('kubectl logs deploy/checkout-api -n checkout --previous --tail=5');
  assert.match(logs.output, /CHECKOUT_MODE|FATAL|previous|Back-off/i);
});

test('game day causes a visible failure and writes an audit trail', () => {
  let state = current();
  const wl = state.workloads.find((w) => w.name === 'checkout-api' && w.clusterId === 'prod-use1');
  state = reduce(state, { type: 'RUN_GAME_DAY', experiment: 'pod-kill', clusterId: 'prod-use1', workloadId: wl.id });
  assert.equal(state.gameDays.length, 1);
  assert.ok(state.pods.some((p) => p.workloadId === wl.id && p.status === 'CrashLoopBackOff'));
  assert.ok(state.auditLogs.some((a) => a.action === 'game-day.start'));
  assert.ok(state.events.some((e) => e.reason === 'GameDayStarted'));
});
