import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialState } from '../lib/sim/seed.js';
import { reduce } from '../lib/sim/actions.js';
import { Shell } from '../lib/shell/shell.js';
import { evaluateCheck } from '../lib/sim/checks.js';
import { LESSONS_CONTENT } from '../lib/content/lessons.js';

test('all 72 lesson solutions satisfy their lab checks', async () => {
  const failures = [];
  for (const [id, lesson] of Object.entries(LESSONS_CONTENT)) {
    let state = createInitialState();
    if (lesson.lab.context?.clusterId) state = reduce(state, { type: 'SET_CLUSTER', clusterId: lesson.lab.context.clusterId });
    const shell = new Shell({ getState: () => state, apply: (action) => { state = reduce(state, action); return state; }, getHistory: () => [] });
    const history = [];
    for (const command of lesson.lab.solution || []) {
      history.push(command);
      await shell.exec(command);
    }
    const bad = (lesson.lab.checks || []).map((check) => ({ check, result: evaluateCheck(state, check, history) })).filter(({ result }) => !result.passed);
    if (bad.length) failures.push({ id, bad: bad.map(({ check, result }) => `${check.label}: ${result.detail}`) });
  }
  assert.deepEqual(failures, [], JSON.stringify(failures, null, 2));
});
