import test from 'node:test';
import assert from 'node:assert/strict';
import { DRILLS } from '../lib/content/drills.js';

test('drill deck has 12 valid scenario drills', () => {
  assert.equal(DRILLS.length, 12);
  const ids = new Set();
  for (const drill of DRILLS) {
    assert.ok(drill.id && !ids.has(drill.id));
    ids.add(drill.id);
    assert.ok(drill.scenario.length > 20);
    assert.equal(drill.options.length, 4);
    assert.ok(Number.isInteger(drill.answer) && drill.answer >= 0 && drill.answer < 4);
    assert.ok(drill.explanation.length > 20);
  }
});
