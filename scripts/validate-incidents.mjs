import { createInitialState } from '../lib/sim/seed.js';
import { reduce } from '../lib/sim/actions.js';
import { Shell } from '../lib/shell/shell.js';
import { evaluateChecks } from '../lib/sim/checks.js';
import { INCIDENTS_CONTENT } from '../lib/content/incidents.js';

let failures = 0;
for (const [id, inc] of Object.entries(INCIDENTS_CONTENT)) {
  let state = createInitialState();
  if (state.incidents.find((i) => i.id === id)?.status !== 'active') state = reduce(state, { type: 'START_INCIDENT', id });
  const shell = new Shell({ getState: () => state, apply: (a) => { state = reduce(state, a); return state; }, getHistory: () => [] });
  for (const cmd of inc.commands || []) {
    if (cmd.startsWith('Use Clusters')) { state = reduce(state, { type: 'RENEW_CERT', id: 'cert-edge-wildcard' }); continue; }
    if (cmd.startsWith('Use Command Center')) { state = reduce(state, { type: 'FAILOVER_REGION', clusterId: 'prod-use1' }); continue; }
    try { await shell.exec(cmd); } catch (e) { console.log(id, 'CMD ERROR', cmd, e.message); }
  }
  const results = evaluateChecks(state, inc.checks, []);
  const bad = results.filter((r) => !r.passed);
  if (bad.length) {
    failures += 1;
    console.log(`FAIL ${id}`, bad.map((b) => `${b.label}: ${b.detail}`));
  } else {
    console.log(`PASS ${id}`);
  }
}
console.log('failures', failures);
