const { test } = require('node:test');
const assert = require('node:assert/strict');
const { initial, state, changeVelocity, samples } = require('../simulations/template/model.js');

test('constant motion stays within the fixed scale at both slider limits', () => {
  for (const x of [-4, 4]) {
    for (const v of [-3, 0, 3]) {
      const path = initial(x, v);
      assert.deepEqual(state(path, 8), { t: 8, x: x + 8 * v, v });
      assert.ok(Math.abs(state(path, 8).x) <= 28);
    }
  }
});

test('live changes preserve position and rewind restores the earlier velocity', () => {
  const path = initial(0, 2);
  const reversed = changeVelocity(path, 3, -1);
  const stopped = changeVelocity(reversed, 5, 0);
  assert.deepEqual(state(stopped, 2), state(path, 2));
  assert.deepEqual(state(stopped, 3), { t: 3, x: 6, v: -1 });
  assert.deepEqual(state(stopped, 8), { t: 8, x: 4, v: 0 });
  assert.equal(state(path, 8).x, 16);
});

test('editing a past instant replaces only the future and coalesces repeated inputs', () => {
  let path = changeVelocity(initial(-2, 1), 6, -3);
  path = changeVelocity(path, 2, 2);
  path = changeVelocity(path, 2, 0);
  assert.deepEqual(path, [{ t: 0, x: -2, v: 1 }, { t: 2, x: 0, v: 0 }]);
  assert.deepEqual(changeVelocity(path, 0, -1), initial(-2, -1));
});

test('fixed-time samples survive replay and include no future points after seeking', () => {
  const path = changeVelocity(initial(0, 2), 1.5, -1);
  const later = samples(path, 4, 1);
  assert.deepEqual(later.map(s => s.x), [0, 2, 2.5, 1.5, .5]);
  assert.deepEqual(samples(path, 2.99, 1), later.slice(0, 3));
  assert.deepEqual(samples(path, 4, 1), later);
});
