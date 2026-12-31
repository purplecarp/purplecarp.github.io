(() => {
  'use strict';
  const M = Motorcycle;
  const white = '#f2f9ff', light = '#bccee0', mint = '#46ffbb', gold = '#ffda49';
  const blue = '#51bbff', red = '#ff747e', tau = Math.PI * 2;
  const rider = new Image();
  rider.onload = () => window.lesson.render();
  rider.src = 'rider.svg';

  function text(c, str, x, y, size, color = white, align = 'left', weight = 600) {
    c.font = weight + ' ' + size + 'px system-ui, "Microsoft JhengHei", sans-serif';
    c.fillStyle = color;
    c.textAlign = align;
    c.textBaseline = 'middle';
    c.fillText(str, x, y);
  }

  function ring(c, x, y, radius, color, width, dash = [], start = 0, end = tau) {
    c.beginPath();
    c.arc(x, y, radius, start, end);
    c.strokeStyle = color;
    c.lineWidth = width;
    c.setLineDash(dash);
    c.stroke();
    c.setLineDash([]);
  }

  function panels(a, s) {
    const {ctx:c, width:w, height:h} = a;
    const stack = w < 620;
    const pw = stack ? w : (w - 2) / 2, ph = stack ? (h - 2) / 2 : h;
    c.fillStyle = '#dbe6ee';
    c.fillRect(0, 0, w, h);
    [front, track].forEach((draw, i) => {
      c.save();
      if (i) c.translate(stack ? 0 : pw + 2, stack ? ph + 2 : 0);
      c.beginPath();
      c.rect(0, 0, pw, ph);
      c.clip();
      c.fillStyle = '#102337';
      c.fillRect(0, 0, pw, ph);
      const font = Math.min(22, pw / 18, ph / 16) * (a.large ? 1.15 : 1);
      draw(a, s, pw, ph, font);
      c.restore();
    });
  }

  function roadside(a, s, w, h) {
    const c = a.ctx, horizon = h * .69;
    const sky = c.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, '#0b1c31');
    sky.addColorStop(.57, '#214361');
    sky.addColorStop(1, '#53849b');
    c.fillStyle = sky;
    c.fillRect(0, 0, w, horizon);
    for (let layer = 0; layer < 2; layer++) {
      c.fillStyle = layer ? '#193b4e' : '#31566c';
      c.beginPath();
      c.moveTo(0, horizon);
      for (let i = 0; i <= 24; i++) {
        const y = .075 + .038 * Math.cos(i * 1.1 + layer) + .035 * Math.sin(i * .74);
        c.lineTo(i * w / 24, horizon - h * (y + .06 - layer * .068));
      }
      c.lineTo(w, horizon);
      c.fill();
    }
    c.fillStyle = '#344759';
    c.fillRect(0, horizon, w, h - horizon);
    for (const sign of [-1, 1]) {
      const edge = w * (.5 + sign * .34);
      a.line(edge, horizon, w * (.5 + sign * .65), h, '#c9d9df', 3);
      for (let i = 0; i < 5; i++) {
        const d = (i + (1 - (s.distance / 6) % 1)) / 5;
        const e = d + .085;
        a.line(edge + sign*w*.31*d*d, horizon + h*.31*d*d,
          edge + sign*w*.31*e*e, horizon + h*.31*e*e, '#f1836c', 2 + d*6);
      }
    }
    c.fillStyle = '#8bacb8';
    for (let i = 0; i < w; i += 32) c.fillRect(i, horizon - 15, 3, 15);
    c.fillRect(0, horizon - 14, w, 5);
    c.fillStyle = '#526c7e';
    c.fillRect(0, horizon - 9, w, 2);
  }

  function front(a, s, w, h, font) {
    const c = a.ctx, angle = s.lean * Math.PI / 180;
    roadside(a, s, w, h);
    // Tone down the landscape before drawing the rider and full-contrast vectors.
    c.fillStyle = 'rgba(11, 26, 45, .62)';
    c.fillRect(0, 0, w, h);
    // Front view looks into the bike's path. A larger radius moves the tire left.
    // Reserve space on both sides for the full skid, with a fixed scale throughout.
    const displaced = s.sliding || Math.abs(s.offset) > .005;
    const length = Math.min(h * .66, w * .59, w * .51 / Math.max(.01,Math.sin(angle)));
    const targetX = w * .39;
    const drift = s.offset * w / a.p.radius;
    const x = targetX - drift;
    const y = h * .845 - Math.max(0, angle - 1.05) * length * .33;
    const axis = length * 1.16, arc = length * 1.075;
    const color = s.sliding ? red : gold;
    if (displaced) {
      // Match the white target and red displacement to the overhead view.
      const baseline = h - 13;
      a.line(targetX, y, targetX, baseline, '#d9e5f599', 1.5, [3,4]);
      a.line(x, y, x, baseline, red, 1.5, [3,4]);
      if (Math.abs(drift) > .5) a.arrow(targetX, baseline, -drift, 0, red);
      ring(c, targetX, baseline, 4, white, 2);
    }
    c.fillStyle = '#09132188';
    c.beginPath();
    c.ellipse(x, y, length * .28, length * .04, 0, 0, tau);
    c.fill();
    // Keep the vertical guide clear of the translucent face near upright.
    const guideStart = angle < .33 ? length : 0;
    a.line(x, y - guideStart, x, y - axis, '#f3fbffcc', 2, [6, 6]);
    a.line(x + length*Math.sin(angle), y - length*Math.cos(angle),
      x + axis*Math.sin(angle), y - axis*Math.cos(angle), color, 2, [7, 5]);
    c.save();
    c.translate(x, y);
    c.scale(length / 332, length / 332);
    c.translate(0, -14);
    c.rotate(angle);
    c.translate(0, 14);
    if (rider.naturalWidth) c.drawImage(rider, -90, -332, 180, 332);
    c.restore();

    if (!a.p.autoLean && s.tendency !== 'balanced') {
      const direction = s.reactionAngle * Math.PI / 180;
      a.line(x, y, x + length*.65*Math.sin(direction), y - length*.65*Math.cos(direction), mint, 2, [4,5]);
    }
    forces(a, s, x, y, length, angle, font);
    if (angle > .01) ring(c, x, y, arc, color, 3, [], -Math.PI/2, -Math.PI/2 + angle);
    if (angle > .4) {
      const tx = x + arc * .88 * Math.sin(angle * .35), ty = y - arc * .88 * Math.cos(angle * .35);
      c.shadowColor = '#0a1c2e';
      c.shadowBlur = 5;
      text(c, 'θ', tx, ty, font * 1.24, color, 'center');
      c.shadowBlur = 0;
    }
    const right = displaced || (x < font * 5.3 + 16 && y - axis < 44 + font * 2.3);
    const side = right ? 'right' : 'left', labelX = right ? w - 16 : 16;
    text(c, !a.p.autoLean ? '手動傾角' : s.sliding ? '目標傾角' : '車身傾角', labelX, 26, font, light, side);
    text(c, s.lean.toFixed(1) + '°', labelX, 32 + font * 1.45, font * 1.8, color, side);
    if (displaced) text(c, '← 彎外', 10, 16, font * .76, red);
    text(c, '彎內 →', w - 14, h - 17, font * .82, white, 'right');
  }

  function topBike(c, x, y, heading, size) {
    c.save();
    c.translate(x, y);
    c.rotate(-heading);
    c.scale(size, size);
    c.globalAlpha = .68;
    c.fillStyle = '#030c14';
    c.fillRect(-4, -23, 8, 48);
    c.fillRect(-14, -9, 28, 5);
    c.fillStyle = '#19cab9';
    c.beginPath();
    c.roundRect(-8, -18, 16, 38, 7);
    c.fill();
    c.fillStyle = '#edffff';
    c.fillRect(-4, -18, 8, 3);
    c.fillStyle = '#ff8477';
    c.fillRect(-4, 16, 8, 3);
    c.fillStyle = '#193347';
    c.beginPath();
    c.roundRect(-11, -6, 22, 15, 6);
    c.fill();
    c.globalAlpha = .46;
    c.lineWidth = 1.5;
    c.strokeStyle = '#3a2724';
    c.beginPath();
    c.ellipse(0, -5, 10, 8, 0, 0, tau);
    c.fillStyle = '#fcf1cc';
    c.fill();
    c.stroke();
    for (const side of [-1,1]) {
      c.beginPath();
      c.ellipse(side * 3.7, 4, 2.9, 8.5, -side * .08, 0, tau);
      c.fillStyle = '#fcf1cc';
      c.fill();
      c.stroke();
      c.beginPath();
      c.ellipse(side * 3.7, 4, 1.2, 6, -side * .08, 0, tau);
      c.fillStyle = '#f5cace';
      c.fill();
    }
    c.restore();
  }

  function track(a, s, w, h, font) {
    const c = a.ctx, p = a.p;
    const x = w / 2, y = h * .525, r = Math.min(w * .34, (h - 88) / 2.38);
    const scale = r / p.radius, road = .27*r;
    const bx = x + scale*s.x, by = y - scale*s.y;
    c.save();
    c.lineCap = 'butt';
    ring(c, x, y, r, '#456477', road + 12);
    ring(c, x, y, r, '#d0dce2', road + 6);
    ring(c, x, y, r, '#df796b', road + 6, [tau*r/80, tau*r/80]);
    ring(c, x, y, r, '#344659', road);
    ring(c, x, y, r, '#b1c6d2', 1.6, [tau*r/64, tau*r/64]);
    // Dim the finished road as a whole so the curbs don't show through the asphalt.
    ring(c, x, y, r, 'rgba(16,35,55,.45)', road + 14);
    c.restore();
    const intended = s.distance / p.radius;
    const ex = x + Math.cos(intended)*r, ey = y - Math.sin(intended)*r;
    a.line(x, y, ex, ey, '#99b7cf', 2, [4, 5]);
    a.dot(x, y, 4, white);
    // Sample each speed interval separately so old trails keep their shape and colour.
    const parts = p.ride.segments;
    for (let i=0; i<parts.length && parts[i].t<s.t; i++) {
      const part = parts[i];
      const span = Math.min(s.t, parts[i+1]?.t ?? s.t) - part.t;
      const steps = Math.ceil(span * part.v / p.radius * 32);
      if (!steps) continue;
      c.beginPath();
      c.moveTo(x + scale*part.x, y - scale*part.y);
      for (let j=1; j<=steps; j++) {
        const pos = p.ride.position(part, part.t + span*j/steps);
        c.lineTo(x + scale*pos.x, y - scale*pos.y);
      }
      c.strokeStyle = part.sliding ? red : mint;
      c.lineWidth = part.sliding ? 4 : 3;
      c.stroke();
    }
    if (s.sliding || Math.abs(s.offset) > .005) ring(c, ex, ey, 5, white, 2);
    if (s.v) {
      const dx = -Math.sin(s.heading), dy = -Math.cos(s.heading);
      a.arrow(bx, by, dx * r * .51, dy * r * .51, gold);
    }
    topBike(c, bx, by, s.heading, Math.min(1.3, r / 107));
    const labelY = y + (ey < y ? 1 : -1) * r * .32;
    text(c, 'r = ' + p.radius + ' m', x, labelY, Math.min(font, r * .19), white, 'center');
    text(c, '俯視軌跡', 16, 26, font, light);
    text(c, s.v.toFixed(1) + ' m/s', w - 16, 26, font, gold, 'right');
    text(c, s.sliding || Math.abs(s.offset) > .005 ? '偏離 ' + Math.abs(s.offset).toFixed(2) + ' m' : s.v ? '速度沿切線方向' : '車輛靜止',
      x, h - 17, font * .84, s.sliding ? red : light, 'center');
  }

  function forces(a, s, x, y, length, angle, font) {
    const c = a.ctx, n = length * .34, f = n * s.friction / s.normal;
    // Normal and friction act at the tire. Weight starts at the combined centre of mass.
    const cx = x + length * .52 * Math.sin(angle);
    const cy = y - length * .52 * Math.cos(angle);
    const size = font * 1.13;
    function vector(px, py, dx, dy, color) {
      const span = Math.hypot(dx,dy);
      if (span < .5) return;
      const tip = Math.min(17, length * .063, span * .65);
      const halfWidth = Math.min(3.5, Math.max(2.5, length * .012), span * .28);
      const shape = new Path2D();
      shape.moveTo(0,-halfWidth);
      shape.lineTo(span-tip,-halfWidth);
      shape.lineTo(span-tip,-tip*.53);
      shape.lineTo(span,0);
      shape.lineTo(span-tip,tip*.53);
      shape.lineTo(span-tip,halfWidth);
      shape.lineTo(0,halfWidth);
      shape.closePath();
      c.save();
      c.translate(px,py);
      c.rotate(Math.atan2(dy,dx));
      c.lineWidth = 4;
      c.strokeStyle = '#061020';
      c.stroke(shape);
      c.fillStyle = color;
      c.fill(shape);
      c.restore();
    }
    function label(str, px, py, color, align) {
      c.font = 'bold ' + size + 'px system-ui, sans-serif';
      c.textAlign = align;
      c.textBaseline = 'middle';
      c.strokeStyle = '#061020';
      c.lineWidth = 5;
      c.strokeText(str, px, py);
      c.fillStyle = color;
      c.fillText(str, px, py);
    }
    c.save();
    c.shadowColor = '#07101e';
    c.shadowBlur = 4;
    if (f > 0) {
      a.line(x, y-n, x+f, y-n, '#ffffffaa', 1.5, [4,5]);
      a.line(x+f, y, x+f, y-n, '#ffffffaa', 1.5, [4,5]);
      vector(x, y, f, -n, mint);
    }
    vector(x, y, 0, -n, blue);
    vector(x, y, f, 0, gold);
    // Separate near-collinear arrows by a few pixels along a guide line.
    const gx = Math.max(cx, x + 12);
    if (gx > cx) a.line(cx, cy, gx, cy, red, 2, [2,2]);
    vector(gx, cy, 0, n, red);
    a.dot(cx, cy, 4.5, white);
    a.dot(x, y, 4.5, white);
    c.shadowBlur = 0;
    if (!f && (s.sliding || x < size*3.6)) label('N = R', x+22, y-n-9, blue, 'left');
    else label(f > 0 ? 'N' : 'N = R', x-9, y-n, blue, 'right');
    if (f > size * 1.45) label('R', x+f-9, y-n-10, mint, 'right');
    else if (f > 0) label('R', Math.max(gx, x+f)+9, y-n-8, mint, 'left');
    if (f > .5) label(s.sliding ? 'fₖ' : 'fₛ', x+f+7, y+font*.63, gold, 'left');
    label('mg', Math.max(gx, x+f)+9, cy+n*.8, red, 'left');
    c.restore();
  }

  const legend = document.createElement('div'), limits = document.createElement('div');
  legend.className = 'force-legend';
  legend.setAttribute('aria-label', '即時受力');
  limits.className = 'force-limits';
  const keys = ['weight','normal','friction','ground'].map(name => {
    const item = document.createElement('span');
    item.className = name;
    legend.append(item);
    return item;
  });
  function updateValues(s) {
    const values = [
      '重力 mg ' + s.normal.toFixed(0) + ' N',
      '正向力 N ' + s.normal.toFixed(0) + ' N',
      (s.sliding ? '動摩擦力 fₖ ' : '靜摩擦力 fₛ ') + s.friction.toFixed(1) + ' N',
      '地面合力 R ' + s.ground.toFixed(1) + ' N'
    ];
    keys.forEach((el,i) => {
      if (el.textContent !== values[i]) el.textContent = values[i];
    });
    const info = '所需向心力 ' + s.required.toFixed(1) + ' N　 靜摩擦上限 ' + s.limit.toFixed(1) +
      ' N　 地面合力上限 ' + s.maxGround.toFixed(1) + ' N　 最高不打滑車速 ' + s.maxSpeed.toFixed(1) + ' km/h';
    if (limits.textContent !== info) limits.textContent = info;
  }

  const grip = document.createElement('div');
  const comparison = document.createElement('span');
  comparison.className = 'lean-comparison';
  comparison.setAttribute('role', 'status');
  grip.className = 'grip';
  grip.innerHTML = '<span></span><div class="grip-track"><span></span></div><span></span>';
  function updateGrip(s) {
    const ratio = s.required / s.limit * 100;
    const mode = s.sliding ? 'slide' : s.critical ? 'limit' : 'stable';
    grip.dataset.mode = mode;
    grip.firstChild.textContent = s.sliding ? '打滑' : s.critical ? '抓地臨界' :
      !s.v ? '靜止' : s.tendency === 'balanced' ? '穩定過彎' : '未打滑';
    grip.querySelector('.grip-track span').style.width = Math.min(ratio, 100) + '%';
    grip.lastChild.textContent = '抓地需求 ' + Number(ratio.toFixed(1)) + '%';
    grip.title = '所需向心力 ÷ 最大靜摩擦力，超過 100% 就會打滑';
  }

  // The classroom shell can render freshly restored defaults before onReset.
  function rideFor(p) {
    return p.ride ??= new M.Ride(p);
  }

  window.lesson = new Classroom({
    title:'烏薩奇騎摩托車過彎的傾角、俯視軌跡與受力分析',
    defaults:{kmh:54, radius:39, mass:100, muS:.75, muK:.60, speed:1, autoLean:true, lean:30},
    controlsHelp:'調整傾角會連動車速，直接調整車速會切回自動計算傾角。取 g = 10 m/s²。',
    controls:[
      {key:'lean', label:'車身傾角 θ', min:0, max:85, step:.1, digits:1, unit:'°', live:true},
      {key:'autoLean', label:'自動計算', type:'check', live:true},
      {key:'kmh', label:'車速 v', min:0, max:108, step:.1, digits:1, unit:'km/h', live:true},
      {key:'radius', label:'轉彎半徑 r', min:10, max:100, step:1, unit:'m'},
      {key:'muS', label:'靜摩擦係數 μₛ', min:.05, max:1, step:.05},
      {key:'muK', label:'動摩擦係數 μₖ', min:0, max:1, step:.05},
      {key:'mass', label:'人車總質量 m', min:50, max:300, step:5, unit:'kg'}
    ],
    normalize(p, key) {
      if (key === 'lean') p.autoLean = false;
      if (key === 'kmh') p.autoLean = true;
      if (key === 'radius') delete p.ride;
      if (p.autoLean) {
        p.lean = M.state(p).angle;
        // A speed derived at a larger radius may exceed the 85° control range.
        if (p.lean > 85) {
          p.kmh = M.state({...p, autoLean:false, lean:85}).kmh;
          p.lean = 85;
        }
      }
      if (key === 'kmh' || key === 'lean' || key === 'autoLean') {
        rideFor(p).changeSpeed(p, window.lesson.time);
      }
      p.muK = Math.min(p.muS, p.muK);
      document.getElementById('muK').max = p.muS;
    },
    onReset(a) { a.p.ride = new M.Ride(a.p); },
    state:(p,t) => rideFor(p).at(p,t),
    duration:p => rideFor(p).end,
    views:[{label:'過彎演示與受力分析', draw:panels}],
    metrics(p,s) {
      // Restore both linked controls when seeking across a speed or lean change.
      const speedControl = document.getElementById('kmh');
      const speedMax = Math.max(108, Math.ceil(s.kmh * 10) / 10);
      if (Number(speedControl.max) !== speedMax) speedControl.max = speedMax;
      if (p.kmh !== s.kmh || p.lean !== s.lean || p.autoLean !== s.autoLean) {
        p.kmh = s.kmh;
        p.lean = s.lean;
        p.autoLean = s.autoLean;
        window.lesson.sync();
      }
      updateGrip(s);
      updateValues(s);
      const description = p.autoLean ? '所需 ' + s.angle.toFixed(1) + '°' + (s.sliding ? '，無法維持' : '，平衡') :
        '所需摩擦力 ' + s.required.toFixed(1) + ' N';
      if (comparison.textContent !== description) comparison.textContent = description;
      comparison.classList.toggle('warning', s.sliding || s.tendency !== 'balanced');
      return [
        ['所需傾角 θ', s.angle.toFixed(1) + '°', '與鉛直方向的夾角'],
        ['最大傾角', s.maxAngle.toFixed(1) + '°', '不打滑上限'],
        ['最小轉彎半徑', s.minRadius.toFixed(1), 'm'],
        ['地面合力', s.ground.toFixed(1), 'N']
      ];
    },
    note(p,s) {
      if (!p.autoLean) {
        if (!s.v) return '傾角為 0° 時，對應車速和摩擦力都為零。';
        return s.sliding ? '所需摩擦力 mg tan θ 超過靜摩擦上限，車輛向彎外滑，實際摩擦力改為 μₖmg。' :
          '固定轉彎半徑時，傾角越大，對應車速越高，所需靜摩擦力 fₛ = mg tan θ 也越大。';
      }
      if (s.sliding) return '靜摩擦力不足，車輛向彎外滑。白圈標示原定位置，正面圖下方的紅箭頭表示向外偏移的距離。';
      if (!s.v) return '車輛靜止，所需向心力為零。';
      return s.critical ? '靜摩擦力恰好達到上限，再提高車速就會打滑。' : '靜摩擦力指向圓心，提供過彎所需的向心力。';
    },
    presets:[
      {label:'約 30°', values:{}, question:'以 54 km/h 通過半徑 39 m 的彎道，輪胎會打滑嗎？',
        answer:'不會。所需靜摩擦力約 577 N，小於上限 750 N，車身傾角約為 30°。'},
      {label:'臨界過彎', values:{radius:30}, question:'半徑縮小至 30 m，地面合力有多大？',
        answer:'靜摩擦力恰達 750 N，與 1000 N 的正向力合成 1250 N 的地面作用力。'},
      {label:'打滑', values:{radius:17}, question:'半徑只有 17 m，能靠傾斜約 53° 穩定過彎嗎？',
        answer:'不能。所需向心力約 1324 N，超出 750 N 的靜摩擦上限，打滑後動摩擦力只有 600 N。'}
    ]
  });
  document.querySelector('.canvas-box').before(legend);
  legend.append(grip);
  const leanBar = document.createElement('div');
  leanBar.className = 'lean-bar';
  leanBar.append(document.getElementById('lean').closest('.lesson-control'),
    document.getElementById('autoLean').closest('.lesson-control'), comparison);
  legend.after(leanBar);
  document.getElementById('status').before(limits);
  const controls = document.getElementById('controls');
  controls.querySelector('h2').append(document.getElementById('defaults'));
  controls.querySelector('.help').after(controls.querySelector('.lesson-presets'));
  controls.querySelector('.lesson-presets h3').remove();
  const close = document.createElement('button');
  close.id = 'close-controls';
  close.textContent = '收合';
  close.onclick = () => document.getElementById('controlToggle').click();
  controls.querySelector('h2').append(close);
  document.getElementById('presentation').addEventListener('click', () => {
    if (!matchMedia('(max-width:900px)').matches) return;
    if (document.body.classList.contains('is-presenting') !== controls.hidden) {
      document.getElementById('controlToggle').click();
    }
  });
})();
