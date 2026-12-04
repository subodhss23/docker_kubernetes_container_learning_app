import { createInitialState } from '../lib/sim/seed.js';
import { reduce } from '../lib/sim/actions.js';
import { Shell } from '../lib/shell/shell.js';
import { evaluateCheck } from '../lib/sim/checks.js';
import { LESSONS_CONTENT } from '../lib/content/lessons.js';

let failures = 0;
for (const [id, lesson] of Object.entries(LESSONS_CONTENT)) {
  let state = createInitialState();
  if (lesson.lab.context?.clusterId) state = reduce(state, { type: 'SET_CLUSTER', clusterId: lesson.lab.context.clusterId });
  const shell = new Shell({ getState: () => state, apply: (a) => { state = reduce(state, a); return state; }, getHistory: () => [] });
  const history = [];
  for (const cmd of lesson.lab.solution || []) {
    history.push(cmd);
    try { await shell.exec(cmd); } catch (e) { console.log(id, 'CMD ERROR', cmd, e.message); }
  }
  const bad = (lesson.lab.checks || []).map((c) => ({ c, r: evaluateCheck(state, c, history) })).filter(({ r }) => !r.passed);
  if (bad.length) {
    failures += 1;
    console.log(`FAIL ${id}`, bad.map(({ c, r }) => `${c.label}: ${r.detail}`));
  }
}
console.log('failures', failures);
