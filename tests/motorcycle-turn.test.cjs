const { test } = require('node:test');
const assert = require('node:assert/strict');
const { state, duration, Ride } = require('../simulations/motorcycle-turn/model.js');
const base = {kmh:54, mass:100, muS:.75, muK:.60, radius:30};
const near = (actual, expected) =>
  assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} != ${expected}`);

test('54 km/h at 30 m is exactly the static friction limit', () => {
  const s = state(base);
  assert.equal(s.critical, true);
  assert.equal(s.sliding, false);
  near(s.v, 15);
  near(s.minRadius, 30);
  near(s.maxSpeed, 54);
  near(s.normal, 1000);
  near(s.friction, 750);
  near(s.ground, 1250);
  near(s.maxGround, 1250);
  near(s.maxAngle, 36.86989764584402);
  near(s.angle, s.maxAngle);
});

test('30 degrees is possible, but 53 degrees requires too much grip', () => {
  for (const angle of [30,53]) {
    const radius = 15 ** 2 / (10 * Math.tan(angle * Math.PI / 180));
    const s = state({...base,radius});
    near(s.angle,angle);
    assert.equal(s.sliding,angle === 53);
    near(s.friction, s.sliding ? 600 : s.required);
  }
});

test('manual lean changes the roll tendency without changing the path or tire force', () => {
  const p = {...base, radius:39};
  const automatic = state(p,1);
  near(automatic.lean,automatic.angle);
  assert.equal(automatic.tendency,'balanced');
  for (const [lean,tendency] of [[0,'outward'],[30,'balanced'],[53,'inward'],[85,'inward']]) {
    const s = state({...p,autoLean:false,lean},1);
    near(s.lean,lean);
    assert.equal(s.tendency,tendency);
    assert.equal(s.sliding,false);
    near(s.friction,automatic.friction);
    near(s.angle,automatic.angle);
    near(s.x,automatic.x);
    near(s.y,automatic.y);
  }
});

test('a manual pose cannot restore grip and uses kinetic friction for the force direction', () => {
  const p = {...base,radius:17,autoLean:false,lean:40};
  const s = state(p,duration(p));
  assert.ok(s.lean < s.angle);
  assert.equal(s.tendency,'inward');
  near(s.reactionAngle,Math.atan(.60)*180/Math.PI);
  near(s.offset,3.4);
  const aligned = state({...p,lean:s.reactionAngle},s.t);
  assert.equal(aligned.tendency,'balanced');
  assert.equal(aligned.sliding,true);
  near(aligned.offset,s.offset);
});

test('mass scales forces but has no effect on lean, grip ratio or radius', () => {
  const a = state(base), b = state({...base,mass:250});
  near(b.angle,a.angle);
  near(b.minRadius,a.minRadius);
  near(b.required/b.limit,a.required/a.limit);
  near(b.ground,2.5*a.ground);
});

test('no-slip motion completes a circle and is independent of kinetic friction', () => {
  const p = {...base,radius:39};
  const t = duration(p);
  const quarter = state(p,t/4);
  near(quarter.x,0);
  near(quarter.y,p.radius);
  near(state(p,t).x,p.radius);
  near(state(p,t).y,0);
  assert.deepEqual(state({...p,muK:0}, t),state(p,t));
});

test('sliding follows a wider arc, or the tangent if kinetic friction vanishes', () => {
  const p = {...base,radius:17};
  const end = state(p,duration(p));
  near(end.friction,600);
  near(end.offset,3.4);
  const r = end.v ** 2 / 6;
  near(Math.hypot(end.x-p.radius+r,end.y),r);
  const tangent = state({...p,muK:0},.5);
  near(tangent.x,17);
  near(tangent.y,7.5);
  near(tangent.ground,1000);
});

test('a live speed change preserves elapsed travel and updates the remaining lap time', () => {
  const ride = new Ride(base);
  const slower = {...base,kmh:36};
  ride.changeSpeed(slower,4);
  near(ride.at(slower,3).kmh,54);
  near(ride.at(slower,4).heading,2);
  near(ride.at(slower,5).distance,70);
  near(ride.at(slower,5).heading,70/30);
  near(ride.end,4+(2*Math.PI*30-60)/10);
  near(ride.at(slower,ride.end).x,30);
  near(ride.at(slower,ride.end).y,0);
  // Editing the past replaces the obsolete speed change.
  ride.changeSpeed({...base,kmh:18},2);
  near(ride.at(base,5).kmh,18);
  near(ride.at(base,5).distance,45);
});

test('accelerating into a skid, changing speed mid-skid, stopping and restarting are continuous', () => {
  const ride = new Ride(base);
  function change(kmh,t) {
    const before = ride.at(base,t);
    ride.changeSpeed({...base,kmh},t);
    const after = ride.at(base,t);
    for (const key of ['x','y','heading','distance']) near(after[key],before[key]);
    assert.ok(ride.end > t);
    return after;
  }
  assert.ok(change(72,8).sliding);
  assert.ok(change(90,8.3).sliding);
  near(ride.at(base,ride.end).offset,6);
  const stopped = change(0,8.5);
  near(ride.at(base,10).x,stopped.x);
  near(ride.at(base,10).y,stopped.y);
  assert.equal(change(36,10).sliding,false);
  near(ride.at(base,13).offset,0);
  near(ride.at(base,8.1).kmh,72);
});

test('live and fixed-speed paths agree when the speed is held constant', () => {
  for (const p of [base,{...base,kmh:0},{...base,kmh:60},{...base,kmh:90,muK:0}]) {
    const ride = new Ride(p);
    near(ride.end,duration(p));
    for (const t of [0,ride.end/2,ride.end]) {
      const actual = ride.at(p,t), expected = state(p,t);
      for (const key of ['x','y','heading','offset','friction']) near(actual[key],expected[key]);
    }
  }
});

test('stationary and extreme settings stay finite and within the demonstration bounds', () => {
  for (const kmh of [0,1,54,55,108]) for (const radius of [10,30,100])
  for (const muS of [.05,.75,1]) for (const muK of [0,muS]) {
    const p = {...base,kmh,radius,muS,muK};
    const t = duration(p);
    assert.ok(Number.isFinite(t) && t > 0);
    const s = state(p,t);
    for (const v of Object.values(s)) if (typeof v === 'number') assert.ok(Number.isFinite(v));
    if (!kmh) { near(s.angle,0); near(s.friction,0); near(s.x,radius); }
    if (s.sliding) {
      assert.ok(s.offset > 0 && s.offset <= radius * .2 + 1e-8);
      assert.ok(t <= Math.PI * radius / (2*s.v) + 1e-8);
    } else near(s.offset,0);
  }
});
