const {test} = require('node:test');
const assert = require('node:assert/strict');
const {energy, transition, levels, lines, bands, position, scale} = require('../simulations/atomic-spectra/model.js');

test('One continuous scale maps all 15 lines to the correct spectral regions', () => {
  for (const [nm, percent] of scale) assert.equal(position(nm), percent);
  let previous = 0;
  for (const line of lines) {
    const x = position(line.nm);
    assert.ok(x > previous);
    assert.ok(x > position(bands[line.band].min) && x < position(bands[line.band].max));
    previous = x;
  }
  assert.equal(position(580), (position(380) + position(780))/2);
  assert.throws(() => position(89), RangeError);
  assert.throws(() => position(8001), RangeError);
});

test('Hydrogen levels converge towards the ionization limit', () => {
  assert.ok(Math.abs(energy(1) + 13.6) < .002);
  for (const n of levels) {
    assert.equal(transition(n,n), null);
    assert.ok(energy(n) < 0);
    if (n > 1) assert.ok(energy(n) > energy(n-1));
    if (n > 2) assert.ok(energy(n)-energy(n-1) < energy(n-1)-energy(n-2));
  }
  for (const n of [0,1.5,7]) assert.throws(() => energy(n), RangeError);
});

test('Each downward transition has exactly one matching absorption line', () => {
  assert.equal(lines.length, 15);
  assert.equal(new Set(lines.map(l => l.nm)).size, 15);
  for (const l of lines) {
    const reverse = transition(l.to,l.from);
    assert.equal(l.mode, 'emission');
    assert.equal(reverse.mode, 'absorption');
    assert.equal(reverse.delta, -l.delta);
    assert.equal(reverse.nm, l.nm);
    assert.equal(reverse.band, l.band);
    assert.ok(Math.abs(l.nm * reverse.delta - 1239.842) < .001);
    assert.ok(l.nm > bands[l.band].min && l.nm < bands[l.band].max);
  }
});

test('Vacuum wavelengths of Balmer, Lyman and infrared lines', () => {
  assert.deepEqual(lines.filter(l => l.band === 'visible').map(l => [l.name,l.nm.toFixed(1)]),
    [['Hδ','410.3'],['Hγ','434.2'],['Hβ','486.3'],['Hα','656.5']]);
  assert.equal(transition(1,2).nm.toFixed(1),'121.6');
  assert.equal(transition(4,3).nm.toFixed(1),'1875.6');
  assert.equal(lines.filter(l => l.band === 'uv').length,5);
  assert.equal(lines.filter(l => l.band === 'ir').length,6);
});
