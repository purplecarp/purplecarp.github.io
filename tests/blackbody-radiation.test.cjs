const {test} = require('node:test');
const assert = require('node:assert/strict');
const M = require('../simulations/blackbody-radiation/model.js');

function near(actual, expected, relative = 1e-6) {
  assert.ok(Math.abs(actual - expected) <= relative * expected, actual + ' != ' + expected);
}

test('Planck spectrum has the correct hemispherical power per nm and Wien peak', () => {
  near(M.spectrum(500, 5800), 84453.04, 1e-5);
  assert.equal(M.spectrum(0, 5800), 0);
  assert.equal(M.spectrum(500, 0), 0);
  for (const temperature of [1000, 3000, 5800, 10000, 12000]) {
    const s = M.state({temperature}, 0);
    near(s.peak * temperature, 2897771.955);
    assert.ok(s.peakPower > M.spectrum(s.peak - 1, temperature));
    assert.ok(s.peakPower > M.spectrum(s.peak + 1, temperature));
    // Midpoint integration from 0 to 100 µm independently checks units and π.
    let power = 0;
    for (let nm = 1; nm < 100000; nm += 2) power += 2 * M.spectrum(nm, temperature);
    near(power, s.total, .0002);
  }
});

test('Doubling temperature halves peak wavelength and increases total exitance 16-fold', () => {
  const a = M.state({temperature:3000}, 0), b = M.state({temperature:6000}, 0);
  near(a.peak, 965.924);
  near(b.peak, a.peak / 2);
  near(b.total, 16 * a.total);
  near(b.peakPower, 32 * a.peakPower);
});

test('Heating, cooling, rewind and endpoint temperatures', () => {
  for (const temperature of [M.MIN, 3000, 10000, M.MAX]) {
    const p = {temperature};
    const at = time => M.state(p, time).temperature;
    assert.equal(at(0), temperature);
    assert.equal(at((M.MAX - temperature) / 1000), M.MAX);
    assert.equal(at(M.duration(p)), M.MIN);
    assert.equal(at(M.duration(p) - 1), M.MIN + 1000);
    assert.equal(at(-1), temperature);
    assert.equal(at(M.duration(p) + 1), M.MIN);
  }
});

test('Visible spectrum produces warm, near-white and cool sRGB values', () => {
  assert.deepEqual(M.color(0), [0, 0, 0]);
  for (let t = M.MIN; t <= M.MAX; t += 50) {
    const rgb = M.color(t);
    assert.ok(rgb.every(v => Number.isInteger(v) && v >= 0 && v <= 255));
    assert.equal(Math.max(...rgb), 255);
  }
  const warm = M.color(3000), cool = M.color(10000);
  assert.ok(warm[0] > warm[1] && warm[1] > warm[2]);
  assert.ok(Math.min(...M.color(6000)) > 230);
  assert.ok(cool[0] < cool[1] && cool[1] < cool[2]);
});
