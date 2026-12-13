(() => {
  'use strict';

  const { state, duration, isFrictionless, WEIGHT, INNER, OUTER, KINETIC_RATIO } = PhysicsModel;
  const C = LessonColors;
  const TAU = 2 * Math.PI;
  const MAX_RADIUS = 80;
  const SIDE_RADIUS = 40;
  const ELEVATION_SIN = 0.52;
  const ELEVATION_COS = Math.sqrt(1 - ELEVATION_SIN ** 2);
  const ROAD = { face: '#354a60', edge: '#86a0b9', wall: '#1d3248', lane: '#b6c6d6' };
  const WHEELS = { across: [-0.067, 0.067], forward: [-0.085, 0.085], halfWidth: 0.012, halfLength: 0.03 };
  const modes = [
    ['flat', '粗糙平面'],
    ['smooth', '光滑斜面（設計速率）'],
    ['smooth-free', '光滑斜面（自由調速）'],
    ['rough', '粗糙斜面']
  ];
  const labels = {
    weight: { symbol: 'mg', color: C.red },
    normal: { symbol: 'N', color: C.blue },
    friction: { symbol: 'fₛ', color: C.orange }
  };
  const scenario = document.getElementById('road-name');
  const frictionKey = document.getElementById('friction-key');
  const slideKey = document.getElementById('slide-key');

  function forceSymbol(s, force) {
    return force.id === 'friction' && s.sliding ? 'fₖ' : labels[force.id].symbol;
  }

  function polygon(ctx, points, fill, stroke) {
    ctx.beginPath();
    points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  function orbit(radius, z, start = 0, end = TAU) {
    const count = Math.ceil(72 * (end - start) / TAU);
    return Array.from({ length: count + 1 }, (_, index) => {
      const angle = start + (end - start) * index / count;
      return [radius * Math.cos(angle), radius * Math.sin(angle), z];
    });
  }

  function trace(ctx, points) {
    points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  }

  function drawTrack(a, s, project, oblique) {
    const ctx = a.ctx;
    const rise = Math.tan(s.slope) * (OUTER - 1);
    if (oblique) {
      for (const [radius, height, start] of [[OUTER, rise, 0], [INNER, -rise, Math.PI]]) {
        const top = orbit(radius, height, start, start + Math.PI);
        const bottom = top.map(([x, y, z]) => [x, y, z - 0.055]).reverse();
        polygon(ctx, top.concat(bottom).map(project), ROAD.wall, '#293f55');
      }
    }
    const outer = orbit(OUTER, rise).map(project);
    const inner = orbit(INNER, -rise).map(project);
    ctx.beginPath();
    trace(ctx, outer);
    ctx.closePath();
    trace(ctx, inner);
    ctx.closePath();
    ctx.fillStyle = ROAD.face;
    ctx.fill('evenodd');
    ctx.strokeStyle = ROAD.edge;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.beginPath();
    trace(ctx, orbit(1, 0).map(project));
    ctx.strokeStyle = ROAD.lane;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([6, 7]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function carPoints(angle, slope, orbitRadius, size) {
    const cosSlope = Math.cos(slope);
    const sinSlope = Math.sin(slope);
    const roadHeight = (orbitRadius - 1) * Math.tan(slope);
    const x = Math.cos(angle);
    const y = Math.sin(angle);
    return ([across, forward, up]) => {
      const radial = orbitRadius + size * (across * cosSlope - up * sinSlope);
      return [radial * x - size * forward * y, radial * y + size * forward * x,
        roadHeight + size * (across * sinSlope + up * cosSlope)];
    };
  }

  function drawCar(ctx, project, toWorld, depth) {
    const faces = [];
    function box(lower, upper, colors) {
      const [x, front, z] = lower;
      const [right, back] = upper;
      const corners = [
        [x, front, z], [right, front, z], [right, back, z], [x, back, z],
        [upper[0], upper[1], upper[2]], [lower[0], upper[1], upper[2]],
        [lower[0], lower[1], upper[2]], [upper[0], lower[1], upper[2]]
      ].map(toWorld);
      const sides = [[0, 1, 7, 6], [1, 2, 4, 7], [2, 3, 5, 4], [3, 0, 6, 5], [6, 7, 4, 5]];
      sides.forEach((indices, i) => {
        const points = indices.map(index => corners[index]);
        faces.push({ points, color: colors[i], depth: points.reduce((sum, point) => sum + depth(point) / 4, 0) });
      });
    }

    const tires = ['#101c28', '#101c28', '#101c28', '#101c28', '#1f3242'];
    const { across, forward, halfWidth, halfLength } = WHEELS;
    for (const x of across) {
      for (const y of forward) {
        box([x - halfWidth, y - halfLength, 0], [x + halfWidth, y + halfLength, 0.054], tires);
      }
    }
    box([-0.082, -0.145, 0.033], [0.082, 0.145, 0.091],
      ['#88714a', '#ba8b42', '#f5d18a', '#b88743', '#ffca72']);
    box([-0.06, -0.067, 0.09], [0.06, 0.067, 0.155],
      ['#3f657e', '#37627c', '#547d98', '#37627c', '#a3d5ed']);

    faces.sort((a, b) => a.depth - b.depth);
    for (const face of faces) polygon(ctx, face.points.map(project), face.color, '#142536');
  }

  function sideHeader(a) {
    return Math.min(a.height * 0.15, 40);
  }

  function tireContact(s, toWorld) {
    // Show net tire friction at the front wheel on the side the arrow points toward.
    const across = WHEELS.across[s.friction < 0 ? 1 : 0];
    return toWorld([across, WHEELS.forward[1], 0]);
  }

  function basis(a, s, toWorld, project, radial, sideView = false) {
    let weightLength;
    if (sideView) weightLength = Math.min(a.width * 0.24, a.height * 0.19);
    else if (a.canvas.id === 'comparison-0') weightLength = Math.min(a.width * 0.25, a.height * 0.173);
    else weightLength = Math.min(a.width * 0.21, a.height * 0.155);
    const forceScale = weightLength / WEIGHT;
    const base = project(toWorld([0, 0, 0.103]));
    const zero = project([0, 0, 0]);
    const inward = project([-radial[0], -radial[1], 0]);
    const up = project([0, 0, 1]);
    const worldScale = Math.hypot(...project([1, 0, 0]).map((n, i) => n - zero[i]));
    return {
      base,
      frictionBase: project(tireContact(s, toWorld)),
      radial: inward.map((n, i) => (n - zero[i]) / worldScale * forceScale),
      vertical: up.map((n, i) => (n - zero[i]) / worldScale * forceScale)
    };
  }

  function forceArrow(a, x, y, dx, dy, color, component = false) {
    const length = Math.hypot(dx, dy);
    if (length < (component ? 2 : 0.5)) return;
    const main = a.canvas.id === 'scene';
    const oblique = a.canvas.id === 'comparison-0';
    const width = component ? (main ? 4 : 3) : (main ? 8.5 : oblique ? 6.5 : 5);
    const maxHead = component ? (main ? 14 : 11) : (main ? 27 : oblique ? 20 : 16);
    const head = Math.min(maxHead, length * 0.65);
    const ux = dx / length;
    const uy = dy / length;
    const tipX = x + dx;
    const tipY = y + dy;
    const neckX = tipX - ux * head;
    const neckY = tipY - uy * head;
    const halfWidth = head * 0.49;
    a.line(x, y, neckX + ux * head * 0.28, neckY + uy * head * 0.28, color,
      Math.min(width, length * 0.45), component ? [7, 5] : []);
    polygon(a.ctx, [[tipX, tipY], [neckX - uy * halfWidth, neckY + ux * halfWidth],
      [neckX + uy * halfWidth, neckY - ux * halfWidth]], color);
  }

  function forceText(a, text, x, y, color, subscript = '') {
    const size = a.canvas.id === 'scene' ? (a.width < 420 ? 22 : 28) : (a.width < 210 ? 15 : 19);
    const actualSize = (a.large ? size * 1.2 : size) * (subscript ? 0.82 : 1);
    const subSize = actualSize * 0.72;
    const subOffset = subscript ? actualSize * 0.2 : 0;
    const font = pixels => '700 ' + pixels + 'px system-ui,sans-serif';
    const c = a.ctx;
    c.save();
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
    c.lineWidth = 3;
    c.strokeStyle = '#101e2e';
    c.fillStyle = color;
    c.font = font(subSize);
    const subWidth = c.measureText(subscript).width;
    c.font = font(actualSize);
    const symbolWidth = c.measureText(text).width;
    const labelWidth = symbolWidth + subWidth;
    const labelX = Math.max(4, Math.min(a.width - labelWidth - 4, x - labelWidth / 2));
    const bottom = a.canvas.id === 'comparison-1' ? a.height - 39 : a.height - 7;
    const labelY = Math.max(actualSize + 2, Math.min(bottom - subOffset, y));
    c.strokeText(text, labelX, labelY);
    c.fillText(text, labelX, labelY);
    if (subscript) {
      c.font = font(subSize);
      c.strokeText(subscript, labelX + symbolWidth, labelY + subOffset);
      c.fillText(subscript, labelX + symbolWidth, labelY + subOffset);
    }
    c.restore();
  }

  function vectorLabel(a, text, x, y, color, dx, dy) {
    const above = dy < 0 || (Math.abs(dy) < 3 && dx < 0);
    const main = a.canvas.id === 'scene';
    const offset = main ? 20 : 12;
    forceText(a, text, x + (dx >= 0 ? offset : -offset), y + (above ? -7 : main ? 23 : 17), color);
  }

  function drawComponents(a, s, vectors) {
    const components = [];
    const main = a.canvas.id === 'scene';
    for (const { force, base, r, z } of vectors) {
      const rLength = Math.hypot(...r);
      const zLength = Math.hypot(...z);
      if (rLength < 2 || zLength < 2) continue;

      const symbol = forceSymbol(s, force);
      const color = labels[force.id].color;
      const aboveRadial = z[1] > 0;
      const besideVertical = r[0] < 0 ? 1 : -1;
      components.push(
        { base, direction: r, length: rLength, color, symbol, subscript: 'r',
          x: base[0] + r[0], y: base[1] + r[1] + (aboveRadial ? -10 : main ? 25 : 19) },
        { base, direction: z, length: zLength, color, symbol, subscript: 'z',
          x: base[0] + z[0] + besideVertical * (main ? 28 : 22), y: base[1] + z[1] + 5 }
      );
    }
    // Draw longer arrows first so shorter components on the same axis keep their arrowheads.
    components.sort((a, b) => b.length - a.length);
    for (const { base, direction, color } of components) forceArrow(a, ...base, ...direction, color, true);
    for (const { symbol, subscript, x, y, color, length } of components) {
      if (length >= (main ? 10 : 6)) forceText(a, symbol, x, y, color, subscript);
    }
  }

  function forceVectors(s, { base, frictionBase, radial, vertical }) {
    return s.forces.filter(force => force.id !== 'friction' || s.friction).map(force => {
      const r = radial.map(value => value * force.radial);
      const z = vertical.map(value => value * force.vertical);
      return { force, base: force.id === 'friction' ? frictionBase : base,
        r, z, resultant: r.map((value, i) => value + z[i]) };
    });
  }

  function forcePan(a, s, axes) {
    // Leave room for both component tips even while the decomposition display is off.
    const vectors = forceVectors(s, axes);
    const drawableHeight = a.canvas.id === 'comparison-1' ? a.height - 31 : a.height;
    return [a.width, drawableHeight].map((edge, i) => {
      const margin = Math.min(8, edge * 0.02);
      const points = vectors.flatMap(({ base, r, z, resultant }) =>
        [base[i], base[i] + r[i], base[i] + z[i], base[i] + resultant[i]]);
      const low = Math.min(...points);
      const high = Math.max(...points);
      return Math.max(margin - low, Math.min(0, edge - margin - high));
    });
  }

  function markForceOrigins(a, s, { base, frictionBase }) {
    a.dot(...base, a.canvas.id === 'scene' ? 4.5 : 3.5, '#f5f9ff');
    if (s.friction) a.dot(...frictionBase, a.canvas.id === 'scene' ? 4.5 : 3.5, C.orange);
  }

  function drawElevationForces(a, s, axes) {
    const vectors = forceVectors(s, axes);
    for (const { force, base, resultant } of vectors) {
      forceArrow(a, ...base, ...resultant, labels[force.id].color);
    }
    if (a.p.components) drawComponents(a, s, vectors);
    for (const { force, base, resultant: [dx, dy] } of vectors) {
      if (Math.hypot(dx, dy) >= (a.canvas.id === 'scene' ? 10 : 5)) {
        vectorLabel(a, forceSymbol(s, force), base[0] + dx, base[1] + dy, labels[force.id].color, dx, dy);
      }
    }
    markForceOrigins(a, s, axes);
  }

  function drawTopForces(a, s, axes) {
    const visible = forceVectors(s, axes).filter(({ force }) => Math.abs(force.radial) > 1e-8);
    const parallel = visible.length === 2 && s.friction > 0;
    for (const { force, base, r: [dx, dy] } of visible) {
      const color = labels[force.id].color;
      const symbol = a.p.components && force.id === 'normal' ? 'Nᵣ' : forceSymbol(s, force);
      const length = Math.hypot(dx, dy);
      forceArrow(a, ...base, dx, dy, color);
      if (length < (force.id === 'friction' ? 0.5 : 5)) continue;

      const x = base[0] + dx;
      const y = base[1] + dy;
      if (parallel) {
        const offset = (a.width < 210 ? 12 : 17) * (force.id === 'normal' ? 1 : -1);
        forceText(a, symbol, x - dy / length * offset, y + dx / length * offset + 5, color);
      } else {
        vectorLabel(a, symbol, x, y, color, dx, dy);
      }
    }
    markForceOrigins(a, s, axes);
  }

  function drawOrbit(a, s, oblique) {
    const radiusRatio = a.p.radius / MAX_RADIUS;
    const fullScale = Math.min(a.width * 0.40, Math.max(12, a.height - (oblique ? 24 : 52)) * (oblique ? 0.58 : 0.42));
    const scale = fullScale * radiusRatio;
    const cx = a.width * 0.5;
    const cy = oblique ? a.height * 0.54 : (a.height - 40) / 2;
    let pan = [0, 0];
    const project = ([x, y, z]) => [cx + pan[0] + scale * x,
      cy + pan[1] + scale * (oblique ? ELEVATION_SIN * y - ELEVATION_COS * z : y)];
    const radial = [Math.cos(s.angle), Math.sin(s.angle)];
    const toWorld = carPoints(s.angle, s.slope, s.radiusRatio, 0.68 / radiusRatio);
    const roadSlope = Math.tan(s.slope);
    pan = forcePan(a, s, basis(a, s, toWorld, project, radial));
    const contact = project(toWorld([0, 0, 0]));
    const [centerX, centerY] = project([0, 0, (s.radiusRatio - 1) * roadSlope]);

    drawTrack(a, s, project, oblique);
    if (s.trail.length > 1) {
      const ctx = a.ctx;
      ctx.beginPath();
      trace(ctx, s.trail.map(([radius, angle]) => project([
        radius * Math.cos(angle), radius * Math.sin(angle), (radius - 1) * roadSlope
      ])));
      ctx.strokeStyle = C.green;
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
    a.line(centerX, centerY, ...contact, C.ink, 1.4, [5, 5]);
    a.dot(centerX, centerY, 4, C.ink);
    const centerLabelAtLeft = contact[0] >= centerX;
    a.text('圓心', centerX + (centerLabelAtLeft ? -7 : 7), centerY - 8, C.ink,
      a.width < 210 ? 12 : 15, centerLabelAtLeft ? 'right' : 'left');
    const displayedRadius = s.radius.toFixed(s.radius === a.p.radius ? 0 : 1);
    a.text('r = ' + displayedRadius + ' m', 8, 19, C.ink, a.width < 210 ? 12 : 14);

    drawCar(a.ctx, project, toWorld, ([, y, z]) => oblique ? ELEVATION_COS * y + ELEVATION_SIN * z : z);
    const axes = basis(a, s, toWorld, project, radial);
    if (oblique) drawElevationForces(a, s, axes);
    else {
      drawTopForces(a, s, axes);
      drawVerticalKey(a, s);
    }
  }

  function drawSide(a, s) {
    const radiusRatio = a.p.radius / SIDE_RADIUS;
    const header = sideHeader(a);
    const plotHeight = a.height - header;
    const scale = Math.min(a.width * 0.87, plotHeight * 0.73) * radiusRatio;
    const cx = a.width * 0.56;
    const cy = header + plotHeight * (0.67 - 0.10 * a.p.radius / MAX_RADIUS);
    let pan = [0, 0];
    const project = ([x, , z]) => [cx + pan[0] + (x - 1) * scale, cy + pan[1] - z * scale];
    const toWorld = carPoints(0, s.slope, s.radiusRatio, 1 / radiusRatio);
    pan = forcePan(a, s, basis(a, s, toWorld, project, [1, 0], true));
    const rise = (OUTER - 1) * Math.tan(s.slope);
    const road = [[INNER, 0, -rise], [OUTER, 0, rise], [OUTER, 0, rise - 0.06], [INNER, 0, -rise - 0.06]];
    polygon(a.ctx, road.map(project), ROAD.face, ROAD.edge);
    a.line(...project(road[0]), ...project(road[1]), ROAD.lane, 2);
    if (s.trail.length > 1) {
      const radii = s.trail.map(([radius]) => radius);
      const onRoad = radius => project([radius, 0, (radius - 1) * rise / (OUTER - 1)]);
      a.line(...onRoad(Math.min(...radii)), ...onRoad(Math.max(...radii)), C.green, 2.5);
    }
    a.dot(...project([1, 0, 0]), 2.5, ROAD.lane);
    const axes = basis(a, s, toWorld, project, [1, 0], true);
    const [x, y] = axes.base;
    a.line(9, y, a.width - 9, y, '#7890a7', 1, [5, 5]);
    a.line(x, header + 3, x, a.height - 20, '#7890a7', 1, [5, 5]);
    a.text('← 圓心', 12, y - 12, C.ink, a.width < 420 ? 17 : 23);
    a.text('鉛直 ↑', a.width - 12, 27, C.ink, a.width < 420 ? 17 : 23, 'right');
    a.text('θ = ' + (s.slope * 180 / Math.PI).toFixed(0) + '°', a.width - 12, a.height - 14, C.ink, a.width < 420 ? 17 : 23, 'right');
    drawCar(a.ctx, project, toWorld, ([, forward]) => forward);
    drawElevationForces(a, s, axes);
  }

  function drawVerticalKey(a, s) {
    const vertical = s.forces.filter(force => force.vertical !== 0);
    const gap = a.width / vertical.length;
    const size = a.width < 210 ? 12 : 15;
    vertical.forEach((force, index) => {
      const { color } = labels[force.id];
      const symbol = forceSymbol(s, force);
      const sign = force.vertical < 0 ? '⊗' : '⊙';
      a.text(symbol + ' ' + sign, gap * (index + 0.5), a.height - 28, color, size, 'center');
    });
    a.text('⊙ 向上　⊗ 向下', a.width / 2, a.height - 9, C.ink, size, 'center');
  }

  function setReadout(a, key, text) {
    const output = a.$(key + 'Value');
    if (output.textContent !== text) output.textContent = text;
  }

  function drawMain(a, s) {
    drawSide(a, s);
    const roadName = isFrictionless(a.p.road) ? '光滑斜面' : modes.find(([value]) => value === a.p.road)[1];
    let motion = '未側滑';
    if (s.sliding) motion = s.atEdge ? '抵達路緣' : '側滑';
    else if (s.regainedGrip) motion = '恢復抓地';
    const title = roadName + '・' + motion;
    if (scenario.textContent !== title) scenario.textContent = title;
    scenario.classList.toggle('is-sliding', s.sliding);
    frictionKey.hidden = !s.friction;
    const frictionLegend = s.sliding ? '動摩擦力 fₖ' : '靜摩擦力 fₛ';
    if (frictionKey.textContent !== frictionLegend) frictionKey.textContent = frictionLegend;
    slideKey.hidden = !s.trail.length;
    if (a.p.road === 'smooth') {
      setReadout(a, 'velocity', s.designSpeed.toFixed(2) + ' m/s');
    }
    if (isFrictionless(a.p.road)) setReadout(a, 'coefficient', '0.00');
    if (a.p.road === 'flat') setReadout(a, 'bank', '0 °');
  }

  window.lesson = new Classroom({
    title: '車輛過彎側視圖',
    defaults: { road: 'flat', radius: 40, velocity: 14, bank: 18, coefficient: 0.55, components: false, speed: 1 },
    controls: [
      { key: 'road', label: '路面情境', type: 'select', options: modes },
      { key: 'radius', label: '初始轉彎半徑 r', min: 20, max: MAX_RADIUS, step: 5, unit: 'm' },
      { key: 'bank', label: '路面傾角 θ', min: 5, max: 35, step: 1, unit: '°', disabled: p => p.road === 'flat' },
      { key: 'velocity', label: '初始車速 v', min: 3, max: 30, step: 0.5, digits: 1, unit: 'm/s', disabled: p => p.road === 'smooth' },
      { key: 'coefficient', label: '靜摩擦係數 μₛ', min: 0, max: 1, step: 0.05, disabled: p => isFrictionless(p.road) },
      { key: 'components', label: '力的分解', type: 'check', display: true }
    ],
    normalize(p, changedKey) {
      if (changedKey === 'road') window.lesson.presetIndex = modes.findIndex(([value]) => value === p.road);
    },
    state,
    duration,
    step: 0.1,
    views: [{ label: '側視圖', draw: drawMain }],
    comparisonLayout: 'paired',
    comparisonTitle: '同步立體圖與俯視圖',
    comparisonViews: [
      { label: '立體圖', draw: (a, s) => drawOrbit(a, s, true) },
      { label: '俯視圖', draw: (a, s) => drawOrbit(a, s, false) }
    ],
    metrics: (p, s) => [
      ['車速', s.speed.toFixed(2), 'm/s'],
      [s.sliding ? '徑向加速度（向內為正）' : '向心加速度', s.acceleration.toFixed(2), 'm/s²'],
      ['正向力', (s.normal / 1000).toFixed(2), 'kN'],
      [isFrictionless(p.road) ? '摩擦力' : s.sliding ? '動摩擦力大小' : '靜摩擦力大小', (Math.abs(s.friction) / 1000).toFixed(2), 'kN']
    ],
    note(p, s) {
      if (p.road === 'smooth') return '車速鎖定於無摩擦設計速率，正向力的水平分量提供向心力。';
      const limit = '靜摩擦上限 ' + (s.frictionLimit / 1000).toFixed(2) + ' kN';
      if (s.sliding) {
        const side = s.slideDirection > 0 ? '外側' : '內側';
        if (s.atEdge) return '車輛已滑到' + side + '路緣。青綠線是側滑軌跡。';
        if (p.road === 'smooth-free') {
          return '無摩擦力。車輛向' + side + '側滑，無摩擦設計速率為 ' + s.designSpeed.toFixed(2) + ' m/s。';
        }
        const demand = (s.initialRequired / 1000).toFixed(2);
        const maximum = (s.initialLimit / 1000).toFixed(2);
        return '初始所需靜摩擦力 ' + demand + ' kN，高於上限 ' + maximum +
          ' kN。車輛向' + side + '側滑，模型取 μₖ = ' + KINETIC_RATIO + ' μₛ。';
      }
      if (p.road === 'smooth-free') return '初始車速等於設計速率，車輛沿原圓周行駛。';
      if (s.regainedGrip) return '側滑停止，車輛在新的半徑上做等速圓周運動。青綠線保留先前的側滑軌跡。';
      if (p.road === 'flat') return '靜摩擦力朝圓心。' + limit + '。';
      const direction = s.friction > 0 ? '靜摩擦力沿坡向內下方' : s.friction < 0 ? '靜摩擦力沿坡向外上方' : '靜摩擦力為零';
      return direction + '。無摩擦設計速率 ' + s.designSpeed.toFixed(2) + ' m/s。' + limit + '。';
    },
    presets: [
      { label: '粗糙平面', values: {}, question: '正向力和重力平衡後，哪個力使車子的速度改變方向？', answer: '靜摩擦力水平朝向圓心，提供向心力。' },
      { label: '光滑斜面（設計速率）', values: { road: 'smooth' }, question: '比較同半徑的平面與斜面。沒有摩擦力時，哪個分量使車過彎？', answer: '正向力的水平分量朝圓心，鉛直分量與重力平衡。' },
      { label: '光滑斜面（自由調速）', values: { road: 'smooth-free', velocity: 7 }, question: '把初始車速從設計速率以下調到以上，車輛開始往哪一側滑？', answer: '低於設計速率時先向內側滑，高於設計速率時先向外側滑。車輛只受重力與正向力。' },
      { label: '粗糙斜面', values: { road: 'rough', velocity: 8 }, question: '讓車速從低於設計速率逐漸升到高於設計速率。靜摩擦力會如何改變？', answer: '靜摩擦力從沿坡向外上方改成沿坡向內下方。恰在設計速率時，靜摩擦力為零。' },
      { label: '粗糙平面打滑', values: { velocity: 22, coefficient: 0.35 }, question: '靜摩擦力不足時，車輛會往哪一側偏離原本的路徑？', answer: '車輛滑向外側。動摩擦力仍指向內側，但不足以使車輛留在原來的圓周上。' }
    ]
  });

  const viewTools = document.getElementById('view-tools');
  document.querySelector('.lesson-paired-views').before(viewTools);
  viewTools.hidden = false;
  document.querySelector('.paired-primary .canvas-box').append(scenario);
  viewTools.insertBefore(document.getElementById('components').closest('.lesson-control'), document.getElementById('force-key'));

  const toolbar = document.querySelector('.lesson-toolbar');
  const controls = document.getElementById('controls');
  new ResizeObserver(() => {
    controls.style.setProperty('--toolbar-height', toolbar.offsetHeight + 'px');
  }).observe(toolbar);

  const toggleControls = document.getElementById('controlToggle');
  const dockedControls = matchMedia('(min-width: 720px)');
  let controlsWereHidden;

  function showFullscreenControls() {
    if (controls.hidden === dockedControls.matches) toggleControls.click();
  }

  dockedControls.addEventListener('change', () => {
    if (document.fullscreenElement === document.documentElement) showFullscreenControls();
  });
  document.addEventListener('fullscreenchange', () => {
    if (document.fullscreenElement === document.documentElement) {
      controlsWereHidden = controls.hidden;
      showFullscreenControls();
    } else if (controlsWereHidden !== undefined) {
      if (controls.hidden !== controlsWereHidden) toggleControls.click();
      controlsWereHidden = undefined;
    }
  });
})();
