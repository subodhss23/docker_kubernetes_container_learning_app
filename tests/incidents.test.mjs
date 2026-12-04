import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialState } from '../lib/sim/seed.js';
import { reduce } from '../lib/sim/actions.js';
import { Shell } from '../lib/shell/shell.js';
import { evaluateChecks } from '../lib/sim/checks.js';
import { INCIDENTS_CONTENT } from '../lib/content/incidents.js';

test('all 20 incidents are solvable with their documented evidence path', async () => {
  const failures = [];
  for (const [id, incident] of Object.entries(INCIDENTS_CONTENT)) {
    let state = createInitialState();
    if (state.incidents.find((i) => i.id === id)?.status !== 'active') {
      state = reduce(state, { type: 'START_INCIDENT', id });
    }
    const shell = new Shell({ getState: () => state, apply: (action) => { state = reduce(state, action); return state; }, getHistory: () => [] });
    for (const command of incident.commands || []) {
      if (command.startsWith('Use Clusters')) {
        state = reduce(state, { type: 'RENEW_CERT', id: 'cert-edge-wildcard' });
        continue;
      }
      if (command.startsWith('Use Command Center')) {
        state = reduce(state, { type: 'FAILOVER_REGION', clusterId: 'prod-use1' });
        continue;
      }
      await shell.exec(command);
    }
    const bad = evaluateChecks(state, incident.checks, []).filter((check) => !check.passed);
    if (bad.length) failures.push({ id, bad: bad.map((b) => `${b.label}: ${b.detail}`) });
  }
  assert.deepEqual(failures, [], JSON.stringify(failures, null, 2));
});
