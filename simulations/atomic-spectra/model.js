(function (root) {
  'use strict';
  // Hydrogen, reduced-mass Bohr approximation. Energies in eV, vacuum wavelengths in nm.
  const HC = 1239.841984;
  const levels = [1, 2, 3, 4, 5, 6];
  const series = ['', '萊曼', '巴耳末', '帕申', '布拉克', '蒲芬'];
  const bands = {
    uv: { label: '紫外線', min: 90, max: 380 },
    visible: { label: '可見光', min: 380, max: 780 },
    ir: { label: '紅外線', min: 780, max: 8000 }
  };

  // Piecewise linear scale [vacuum wavelength in nm, percentage of the strip].
  // Expand the closely spaced Lyman lines while keeping the entire range in view.
  const scale = [[90,0],[100,11],[130,20],[380,26],[780,68],[1500,80],[3000,89],[8000,100]];
  function position(nm) {
    for (let i=1; i<scale.length; i++) {
      const [start,left] = scale[i-1], [end,right] = scale[i];
      if (nm >= start && nm <= end) return left+(nm-start)/(end-start)*(right-left);
    }
    throw new RangeError('波長超出光譜範圍');
  }

  function energy(n) {
    if (!levels.includes(n)) throw new RangeError('能階必須是 1 到 6 的整數');
    return -13.59829 / (n * n);
  }

  function transition(from, to) {
    const delta = energy(to) - energy(from);
    if (!delta) return null;
    const nm = HC / Math.abs(delta);
    const low = Math.min(from, to);
    const band = nm < 380 ? 'uv' : nm > 780 ? 'ir' : 'visible';
    return {
      from, to, delta, nm, band, series: series[low] + '系',
      mode: delta < 0 ? 'emission' : 'absorption',
      name: low === 2 ? 'H' + 'αβγδ'[Math.max(from, to) - 3] : ''
    };
  }

  const lines = levels.flatMap(n => levels.filter(m => m < n).map(m => transition(n, m)))
    .sort((a, b) => a.nm - b.nm);
  const api = { levels, energy, transition, lines, bands, scale, position };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Hydrogen = api;
})(globalThis);
