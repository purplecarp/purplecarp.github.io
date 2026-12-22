(function (root) {
  'use strict';
  const H = 6.62607015e-34, C = 299792458, K = 1.380649e-23;
  const WIEN = 2.897771955e6; // nm K
  const SIGMA = 5.670374419e-8; // W m⁻² K⁻⁴
  const MIN = 1000, MAX = 12000, RATE = 1000; // K, K, K/s

  // Hemispherical spectral exitance πBλ in W/(m² nm). Convert nm to m and back.
  function spectrum(nm, temperature) {
    if (nm <= 0 || temperature <= 0) return 0;
    const m = nm * 1e-9;
    return 2 * Math.PI * H * C ** 2 * 1e-9 /
      (m ** 5 * Math.expm1(H * C / (m * K * temperature)));
  }

  // Wyman, Sloan & Shirley (2013), Eq. 4, CIE 1931 2° observer.
  const observer = [];
  for (let nm = 380; nm <= 780; nm += 5) {
    const g = (center, left, right) => {
      const u = (nm - center) * (nm < center ? left : right);
      return Math.exp(-0.5 * u * u);
    };
    observer.push([
      nm,
      0.362 * g(442, .0624, .0374) + 1.056 * g(599.8, .0264, .0323) - .065 * g(501.1, .049, .0382),
      .821 * g(568.8, .0213, .0247) + .286 * g(530.9, .0613, .0322),
      1.217 * g(437, .0845, .0278) + .681 * g(459, .0385, .0725)
    ]);
  }

  function color(temperature) {
    let x = 0, y = 0, z = 0;
    for (const [nm, cx, cy, cz] of observer) {
      const power = spectrum(nm, temperature);
      x += power * cx;
      y += power * cy;
      z += power * cz;
    }
    // Equal wavelength steps cancel when normalizing the linear sRGB channels.
    const rgb = [
       3.2406 * x - 1.5372 * y - .4986 * z,
      -.9689 * x + 1.8758 * y + .0415 * z,
       .0557 * x - .2040 * y + 1.0570 * z
    ];
    const max = Math.max(...rgb);
    if (max <= 0) return [0, 0, 0];
    return rgb.map(channel => {
      const v = Math.max(0, channel / max);
      return Math.round(255 * (v <= .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055));
    });
  }

  // Prescribed teaching sequence, with no thermal inertia or heat capacity model.
  function duration(p) {
    return (MAX - p.temperature + MAX - MIN) / RATE;
  }

  function state(p, t) {
    const time = Math.min(duration(p), Math.max(0, t));
    const temperature = MAX - Math.abs(MAX - p.temperature - RATE * time);
    const peak = WIEN / temperature;
    return {
      temperature, peak, peakPower: spectrum(peak, temperature),
      total: SIGMA * temperature ** 4, rgb: color(temperature)
    };
  }

  const api = { MIN, MAX, duration, spectrum, state, color };
  if (typeof module !== 'undefined') module.exports = api;
  else root.PhysicsModel = api;
})(globalThis);
