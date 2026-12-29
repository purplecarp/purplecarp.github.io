const { test } = require('node:test');
const assert = require('node:assert/strict');
const { state, duration, createPlayback, isFrictionless, INNER, OUTER, KINETIC_RATIO } = require('../simulations/uniform-circular-motion/model.js');

const base = { road: 'flat', radius: 40, velocity: 14, bank: 18, coefficient: 0.55 };
const near = (actual, expected, eps = 1e-7) =>
  assert.ok(Math.abs(actual - expected) < eps, `${actual} != ${expected}`);

test('changing speed mid-lap keeps the current position and finishes the same lap', () => {
  for (const road of ['flat', 'rough']) {
    const p = { ...base, road, velocity: 8 };
    const playback = createPlayback();
    const before = playback.state(p, 20);
    const history = playback.state(p, 10);
    p.velocity = 14;
    assert.ok(duration(p) < 20);
    assert.equal(playback.changeSpeed(p, 20), 20);
    near(playback.state(p, 20).angle, before.angle);
    near(playback.state(p, 21).angle, before.angle + 14 / p.radius);
    assert.deepEqual(playback.state(p, 10), history);
    const end = playback.duration(p);
    assert.ok(end > 21);
    near(playback.state(p, end).angle, history.angle - 10 * 8 / p.radius + 2 * Math.PI);
    playback.reset();
    near(playback.duration(p), duration(p));
  }
});

test('live speed changes preserve drift, trail and earlier samples during a skid', () => {
  for (const road of ['flat', 'smooth-free', 'rough']) {
    const p = { ...base, road, velocity: 24, coefficient: 0.25 };
    const playback = createPlayback();
    const history = playback.state(p, 0.17);
    const before = playback.state(p, 0.4);
    assert.ok(before.sliding && before.radialSpeed > 0);
    p.velocity = 7;
    playback.changeSpeed(p, 0.4);
    const after = playback.state(p, 0.4);
    near(after.tangentSpeed, 7);
    for (const key of ['angle', 'radius', 'radialSpeed']) near(after[key], before[key]);
    assert.deepEqual(after.trail, before.trail);
    assert.ok(playback.state(p, 0.41).radius > before.radius);
    assert.equal(playback.state(p, 0.17).angle, history.angle);
    p.velocity = 10;
    playback.changeSpeed(p, 0.2);
    near(playback.state(p, 0.2).tangentSpeed, 10);
    assert.equal(playback.state(p, 0.4).setSpeed, 10);
  }
});

test('increasing speed late in a turn starts a new skid without jumping to the edge', () => {
  const p = { ...base };
  const playback = createPlayback();
  const before = playback.state(p, 12);
  p.velocity = 30;
  playback.changeSpeed(p, 12);
  const after = playback.state(p, 12);
  near(after.angle, before.angle);
  assert.ok(after.sliding && !after.atEdge && playback.duration(p) > 12);
  assert.ok(playback.state(p, playback.duration(p)).atEdge);
});

test('a second skid leaves the intervening circular arc unmarked', () => {
  const p = { ...base, coefficient: 0.49 };
  const playback = createPlayback();
  const time = playback.duration(p) - 2;
  const before = playback.state(p, time);
  assert.ok(before.regainedGrip);
  p.velocity = 24;
  playback.changeSpeed(p, time);
  const after = playback.state(p, time + 0.1);
  assert.ok(after.sliding);
  assert.deepEqual(after.trail.slice(0, before.trail.length), before.trail);
  const [radius, angle, newSkid] = after.trail[before.trail.length];
  assert.ok(newSkid);
  near(radius, before.radiusRatio);
  near(angle, before.angle);
});

test('flat road holds at the static limit and begins sliding immediately above it', () => {
  const boundary = state({ ...base, coefficient: 0.5 }, 0);
  near(boundary.acceleration, 4.9);
  near(boundary.normal, 9800);
  near(boundary.friction, 4900);
  assert.equal(boundary.sliding, false);

  const p = { ...base, coefficient: 0.49 };
  const start = state(p, 0);
  const later = state(p, 0.5);
  assert.equal(start.sliding, true);
  assert.ok(later.radius > start.radius && later.angle > start.angle && later.radialSpeed > 0);
  near(later.friction, KINETIC_RATIO * p.coefficient * later.normal);
});

test('frictionless bank uses the design speed and returns to its starting position', () => {
  const p = { ...base, road: 'smooth', bank: 30, velocity: 3 };
  const s = state(p, 0);
  near(s.speed, Math.sqrt(40 * 9.8 / Math.sqrt(3)));
  assert.equal(s.friction, 0);
  assert.equal(s.sliding, false);
  near(s.forces[1].vertical, 9800);
  near(s.forces[1].radial, 1000 * s.acceleration);
  near(state(p, s.period / 4).angle - s.angle, Math.PI / 2);
  near(state(p, s.period).angle - s.angle, 2 * Math.PI);
});

test('free-speed frictionless bank stays circular at the design speed', () => {
  const p = { ...base, road: 'smooth-free', bank: 30, coefficient: 1 };
  const designSpeed = state(p, 0).designSpeed;
  const circular = { ...p, velocity: designSpeed };
  const s = state(circular, 4);
  near(s.speed, designSpeed);
  near(s.radius, p.radius);
  near(s.angle - state(circular, 0).angle, designSpeed * 4 / p.radius);
  assert.equal(s.sliding, false);
  assert.equal(s.friction, 0);
  assert.equal(s.frictionLimit, 0);
});

test('free-speed frictionless bank slips inward or outward without losing mechanical energy', () => {
  const energy = s => s.speed ** 2 / 2 + 9.8 * (s.radius - base.radius) * Math.tan(s.slope);
  for (const [velocity, sign] of [[7, -1], [25, 1]]) {
    const p = { ...base, road: 'smooth-free', bank: 30, velocity, coefficient: 1 };
    const initial = state(p, 0);
    near(initial.speed, velocity);
    assert.equal(initial.slideDirection, sign);
    const later = state(p, duration(p) / 2);
    assert.ok((later.radius - p.radius) * sign > 0);
    assert.equal(later.frictionLimit, 0);
    assert.equal(later.friction, 0);
    near(energy(later), energy(initial), 1e-3);
    const edge = state(p, duration(p));
    assert.equal(edge.atEdge, true);
    near(edge.radiusRatio, sign < 0 ? INNER : OUTER);
  }
});

test('a small speed difference on a frictionless bank can reverse the radial slip', () => {
  const p = { ...base, road: 'smooth-free', bank: 30 };
  const adjusted = { ...p, velocity: state(p, 0).designSpeed + 0.5 };
  const samples = Array.from({ length: 31 }, (_, i) => state(adjusted, i));
  assert.ok(samples.some(s => s.slideDirection > 0) && samples.some(s => s.slideDirection < 0));
  assert.ok(samples.every(s => s.friction === 0 && !s.regainedGrip && !s.atEdge));
});

test('static friction reverses across the design speed and vanishes at it', () => {
  const p = { ...base, road: 'rough' };
  const slow = state({ ...p, velocity: 8 }, 0);
  const fast = state({ ...p, velocity: 15 }, 0);
  assert.ok(slow.forces[2].vertical > 0 && slow.forces[2].radial < 0);
  assert.ok(fast.forces[2].vertical < 0 && fast.forces[2].radial > 0);
  const neutral = state({ ...p, coefficient: 0, velocity: slow.designSpeed }, 0);
  assert.equal(neutral.friction, 0);
  assert.equal(neutral.sliding, false);
});

test('a frictionless flat skid follows a straight tangent and stops the demo at the outer edge', () => {
  const p = { ...base, velocity: 22, coefficient: 0 };
  const start = state(p, 0);
  const edgeTime = p.radius * Math.sqrt(OUTER ** 2 - 1) / p.velocity;
  near(duration(p), edgeTime);
  for (const time of [0.2, 0.63, 1.2]) {
    const s = state(p, time);
    near(s.radius * Math.cos(s.angle - start.angle), p.radius, 0.0001);
    near(s.radius * Math.sin(s.angle - start.angle), p.velocity * time, 0.0001);
    near(s.speed, p.velocity, 0.0001);
    assert.equal(s.friction, 0);
  }
  const end = state(p, duration(p));
  assert.equal(end.atEdge, true);
  near(end.radius, p.radius * OUTER);
  assert.deepEqual(state(p, duration(p) + 10), end);
  assert.deepEqual(state(p, 0), start);
});

test('slow banked turn skids inward against kinetic friction and dissipates energy', () => {
  const p = { ...base, road: 'rough', bank: 30, velocity: 7, coefficient: 0.3 };
  const start = state(p, 0);
  const middle = state(p, duration(p) / 2);
  const end = state(p, duration(p));
  const energyPerMass = s => s.speed ** 2 / 2 + 9.8 * (s.radius - p.radius) * Math.tan(s.slope);
  assert.equal(start.slideDirection, -1);
  assert.ok(middle.radialSpeed < 0 && middle.friction < 0);
  near(Math.abs(middle.friction), KINETIC_RATIO * p.coefficient * middle.normal);
  near(middle.radius * middle.tangentSpeed, p.radius * p.velocity);
  assert.ok(energyPerMass(start) > energyPerMass(middle) && energyPerMass(middle) > energyPerMass(end));
  assert.equal(end.atEdge, true);
  near(end.radius, p.radius * INNER);
});

test('a skid can regain grip and follow a wider circular path', () => {
  const p = { ...base, coefficient: 0.49 };
  const regained = state(p, duration(p) - 1);
  const end = state(p, duration(p));
  assert.ok(regained.regainedGrip && !regained.sliding && !regained.atEdge);
  assert.ok(regained.radius > p.radius && regained.radius < OUTER * p.radius);
  near(regained.radialSpeed, 0);
  near(regained.radius, end.radius);
  near(regained.speed, end.speed);
  assert.ok(Math.abs(end.friction) <= end.frictionLimit);
  assert.deepEqual(regained.trail, end.trail);
});

test('force components and track limits hold across the control range', () => {
  for (const road of ['flat', 'smooth', 'smooth-free', 'rough']) {
    for (const radius of [20, 80]) {
      for (const bank of [5, 35]) {
        for (const velocity of [3, 30]) {
          for (const coefficient of [0, 1]) {
            const p = { road, radius, bank, velocity, coefficient };
            for (const time of [0, duration(p) / 2, duration(p)]) {
              const s = state(p, time);
              const [weight, normal, friction] = s.forces;
              near(normal.radial + friction.radial, 1000 * s.acceleration);
              near(normal.radial * friction.radial + normal.vertical * friction.vertical, 0);
              assert.equal(weight.vertical, -9800);
              assert.ok(s.radiusRatio >= INNER - 1e-8 && s.radiusRatio <= OUTER + 1e-8);
              assert.ok(Number.isFinite(s.angle) && Number.isFinite(s.speed) && duration(p) > 0);
              if (s.sliding) near(Math.abs(s.friction), isFrictionless(road) ? 0 : KINETIC_RATIO * coefficient * s.normal);
              else {
                near(weight.vertical + normal.vertical + friction.vertical, 0);
                assert.ok(Math.abs(s.friction) <= s.frictionLimit + 1e-8);
              }
            }
          }
        }
      }
    }
  }
});
