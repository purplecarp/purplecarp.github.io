(() => {
  'use strict';
  const M = PhysicsModel, C = LessonColors;
  const fixedMax = 400; // kW/(m² nm)
  const references = [
    [8000, '#c0a1ff'], [7000, '#71baff'], [6000, '#4adedf'],
    [5000, '#87dc91'], [4000, '#ffb577'], [3000, '#ff8c9c']
  ].map(([temperature, color]) => ({...M.state({temperature}, 0), color}));
  const band = [[0,'#794dff'], [.18,'#307aff'], [.3,'#27e5df'], [.4,'#70e34d'],
    [.5,'#ffdf44'], [.58,'#ff8732'], [.7,'#ff3e38'], [1,'#a72444']];

  function colorName(t) {
    if (t < 1600) return '橙紅色';
    if (t < 3200) return '橙色';
    if (t < 5000) return '暖白色';
    if (t < 7200) return '近白色';
    return '藍白色';
  }

  function peakBand(nm) {
    return nm < 380 ? '紫外線' : nm > 780 ? '紅外線' : '可見光';
  }

  function totalPower(s) {
    return Number((s.total / 1e6).toPrecision(3));
  }

  function object(a, s, side, size) {
    const {ctx, width:w, height:h} = a;
    const x = side ? size / 2 : w * .22;
    const y = side ? h * .335 : size / 2;
    const r = side ? Math.min(size * .31, h * .18) : size * .32;
    const rgb = s.rgb.join(',');
    const glow = ctx.createRadialGradient(x, y, r, x, y, 1.9 * r);
    glow.addColorStop(0, 'rgba(' + rgb + ',.36)');
    glow.addColorStop(.4, 'rgba(' + rgb + ',.10)');
    glow.addColorStop(1, 'rgba(' + rgb + ',0)');
    a.dot(x, y, 1.9 * r, glow);
    a.dot(x, y, r, 'rgb(' + rgb + ')');
    const rim = ctx.createRadialGradient(x, y, .55 * r, x, y, r);
    rim.addColorStop(0, 'rgba(0,0,0,0)');
    rim.addColorStop(1, 'rgba(0,0,0,.16)');
    a.dot(x, y, r, rim);

    const tx = side ? x : w * .65;
    const power = totalPower(s) + ' MW/m²';
    const font = Math.min(32, (side ? size * .18 : w * .085) / (a.large ? 1.12 : 1));
    if (side) {
      const ty = y + r + Math.min(48, h * .14);
      a.text('黑體色溫', tx, h * .115, C.ink, 20, 'center');
      a.text(Math.round(s.temperature) + ' K', tx, ty, '#fff', font, 'center');
      a.text(colorName(s.temperature), tx, ty + Math.min(32, h * .095), 'rgb(' + rgb + ')', 19, 'center');
      const powerY = Math.min(h - 46, ty + 92);
      a.text('總輻射功率', tx, powerY, C.ink, 16, 'center');
      a.text(power, tx, powerY + 31, '#fff', Math.min(22, size * .095), 'center');
      a.line(size, 20, size, h - 20, C.grid);
    } else {
      a.text('黑體色溫 · ' + colorName(s.temperature), tx, y - 31, C.ink, 14, 'center');
      a.text(Math.round(s.temperature) + ' K', tx, y, '#fff', Math.min(26, font), 'center');
      a.text('總輻射功率', tx, y + 21, C.ink, 13, 'center');
      a.text(power, tx, y + 43, '#fff', 16, 'center');
      a.line(16, size, w - 16, size, C.grid);
    }
  }

  function niceStep(value) {
    const power = 10 ** Math.floor(Math.log10(value));
    return [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find(n => n * power >= value) * power;
  }

  function peakMarker(a, x, y, color, above, current) {
    if (above) {
      a.line(x - 5, y + 7, x, y, color, 2.5);
      a.line(x + 5, y + 7, x, y, color, 2.5);
    } else {
      a.dot(x, y, current ? 7 : 5, '#101e2e');
      a.dot(x, y, current ? 5 : 3.5, color);
    }
  }

  // Keep labels in temperature order, even when several peaks are near the axis.
  function comparePeaks(a, curves, X, Y, l, r, t, b) {
    const {ctx} = a;
    const width = r - l;
    const size = width < 270 ? 12 : width < 450 ? 14 : 17;
    const font = size * (a.large ? 1.2 : 1);
    ctx.font = font + 'px system-ui,sans-serif';
    const labels = curves.map((curve, i) => {
      const x = X(curve.peak), above = Y(curve.peakPower) < t;
      const y = above ? t : Y(curve.peakPower);
      const text = Math.round(curve.temperature) + ' K · ' + Math.round(curve.peak) + ' nm' + (above ? ' ↑' : '');
      const row = t + 12 + i * (b - t - 34) / (curves.length - 1);
      return {curve, x, y, above, text, row};
    });
    const labelX = r - Math.max(...labels.map(item => ctx.measureText(item.text).width)) - 4;
    ctx.globalAlpha = .75;
    for (const {curve, x, y, row} of labels) {
      // A cool object's peak can lie directly under its label on compact screens.
      a.line(x, y, Math.max(x, labelX - 6), row, curve.color, 1.3);
    }
    ctx.globalAlpha = 1;
    for (const {curve, x, y, above, text, row} of labels) {
      peakMarker(a, x, y, curve.color, above, curve.current);
      ctx.fillStyle = '#101e2e';
      ctx.fillRect(labelX - 3, row - font * .65, r - labelX + 3, font * 1.3);
      a.text(text, labelX, row + font * .35, curve.color, size);
    }
  }

  function chart(a, s, left, top) {
    const {ctx, width:w, height:h} = a;
    const small = w - left < (a.large ? 520 : 460);
    const tick = small ? 12 : 15;
    const current = {...s, color:C.yellow, current:true};
    // Avoid duplicate labels when playback rounds to a reference temperature.
    const curves = a.p.compare
      ? [...references.filter(ref => ref.temperature !== Math.round(s.temperature)), current]
          .sort((a, b) => b.temperature - a.temperature)
      : [current];
    const maxPeak = curves[0].peakPower;
    const fixed = a.p.fixedAxes;
    const scale = fixed ? 1000 : (maxPeak >= 1e6 ? 1e6 : maxPeak >= 1000 ? 1000 : 1);
    const unit = scale === 1e6 ? 'MW' : scale === 1000 ? 'kW' : 'W';
    const yCount = !fixed && h - top < 260 ? 3 : 4;
    const dy = fixed ? fixedMax / yCount : niceStep(maxPeak / scale * 1.12 / yCount);
    const longest = curves[curves.length - 1].peak;
    // Expand smoothly at low T so a hotter peak always moves left on screen.
    const xmax = fixed ? 3000 : 3000 + 1.5 * Math.max(0, longest - 1200);
    const dx = (small ? 1000 : 500) * (xmax > 4000 ? 2 : 1);
    const l = left + (a.large ? 59 : 49), r = w - (a.large ? 32 : 25);
    const t = top + (a.large ? 62 : 52) + (fixed ? 14 : 0), b = h - (a.large ? 69 : 59);
    const X = nm => l + nm / xmax * (r - l);
    const Y = power => b - power / scale / (dy * yCount) * (b - t);

    a.text('光譜輻射出射度 (' + unit + '/m²/nm)', left + 12, top + 26, C.ink, small ? 14 : 18);
    for (let i = 0; i <= yCount; i++) {
      const y = Y(i * dy * scale);
      a.line(l, y, r, y);
      a.text(String(Number((i * dy).toPrecision(4))), l - 7, y + 5, C.ink, tick, 'right');
    }
    for (let nm = 0; nm <= xmax; nm += dx) {
      a.line(X(nm), t, X(nm), b);
      a.text(String(nm), X(nm), b + 21, C.ink, tick, 'center');
    }
    const rainbow = ctx.createLinearGradient(X(380), 0, X(780), 0);
    for (const [stop, color] of band) rainbow.addColorStop(stop, color);
    ctx.fillStyle = rainbow;
    ctx.globalAlpha = .23;
    ctx.fillRect(X(380), t, X(780) - X(380), b - t);
    ctx.globalAlpha = 1;
    ctx.fillRect(X(380), b - 6, X(780) - X(380), 6);
    a.line(l, t, l, b, C.ink);
    a.line(l, b, r, b, C.ink);

    function curve({temperature, color, current}) {
      ctx.beginPath();
      ctx.moveTo(l, b);
      const count = Math.ceil(r - l);
      for (let i = 1; i <= count; i++) {
        const nm = xmax * i / count;
        ctx.lineTo(X(nm), Y(M.spectrum(nm, temperature)));
      }
      ctx.lineWidth = current ? 3.5 : 2;
      ctx.strokeStyle = color;
      ctx.setLineDash(current ? [] : [6, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
      if (!a.p.compare) {
        ctx.lineTo(r, b);
        const area = ctx.createLinearGradient(0, t, 0, b);
        area.addColorStop(0, 'rgba(239,219,114,.20)');
        area.addColorStop(1, 'rgba(239,219,114,.015)');
        ctx.fillStyle = area;
        ctx.fill();
      }
    }
    // Clip the path, not the data: an off-screen peak must not become a plateau.
    ctx.save();
    ctx.beginPath();
    ctx.rect(l, t, r - l, b - t + 2);
    ctx.clip();
    for (const ref of curves) if (!ref.current) curve(ref);
    curve(current);
    ctx.restore();

    const above = fixed && s.peakPower > fixedMax * 1000;
    const px = X(s.peak), py = above ? t : Y(s.peakPower);
    a.line(px, py, px, b, C.yellow, 1.5, [4, 5]);
    if (a.p.compare) {
      comparePeaks(a, curves, X, Y, l, r, t, b);
    } else {
      peakMarker(a, px, py, C.yellow, above, true);
      const peak = Math.round(s.peak) + ' nm · ' + peakBand(s.peak);
      const label = above && small ? '↑ ' + peak : '峰值 ' + peak + (above ? ' ↑ 超出上限' : '');
      const labelSize = small ? 14 : 18;
      ctx.font = labelSize * (a.large ? 1.2 : 1) + 'px system-ui,sans-serif';
      const half = ctx.measureText(label).width / 2;
      const cx = Math.min(r - half - 4, Math.max(l + half + 4, px));
      ctx.fillStyle = '#101e2e';
      ctx.fillRect(cx - half - 3, py - labelSize * 1.4 - 11, 2 * half + 6, labelSize * 1.4 + 5);
      a.text(label, cx, py - 12, C.yellow, labelSize, 'center');
    }

    const legend = ctx.createLinearGradient(left + 12, 0, left + 42, 0);
    for (const [stop, color] of band) legend.addColorStop(stop, color);
    ctx.fillStyle = legend;
    ctx.fillRect(left + 12, h - 21, 30, 9);
    a.text(small ? '可見光' : '可見光 380–780 nm', left + 48, h - 10, C.ink, tick);
    a.text('波長 λ (nm)', w - 12, h - 10, C.ink, small ? 14 : 18, 'right');
  }

  function draw(a, s) {
    const side = a.width >= 580;
    const size = side ? Math.min(310, a.width * .28) : Math.max(108, Math.min(135, a.height * .3));
    object(a, s, side, size);
    chart(a, s, side ? size : 0, side ? 0 : size);
  }

  window.lesson = new Classroom({
    title:'黑體色溫與不同波長的輻射功率',
    defaults:{temperature:3000, fixedAxes:true, compare:false, speed:1},
    controlsHelp:'播放時先升溫至 12000 K，再降至 1000 K。拖動溫度滑桿可隨時重新設定起點。',
    controls:[
      {key:'temperature', label:'起始溫度', min:M.MIN, max:M.MAX, step:50, unit:'K'},
      {key:'fixedAxes', label:'固定座標軸', type:'check', display:true},
      {key:'compare', label:'同時對照六條曲線（3000～8000 K，每隔 1000 K）', type:'check', display:true}
    ],
    state:M.state,
    duration:M.duration,
    step:.1,
    views:[{label:'黑體輻射曲線', draw}],
    metrics:(p, s) => [
      ['黑體溫度', Math.round(s.temperature), 'K · ' + colorName(s.temperature)],
      ['峰值波長', Math.round(s.peak), 'nm · ' + peakBand(s.peak)],
      ['總輻射功率', totalPower(s), 'MW/m²'],
      ...(p.compare ? references.map(ref => [ref.temperature + ' K 峰值', Math.round(ref.peak), 'nm']) : [])
    ],
    note:(p, s) => {
      let axes = '座標軸自動縮放。';
      if (p.fixedAxes) {
        axes = Math.max(s.peakPower, p.compare ? references[0].peakPower : 0) > fixedMax * 1000
          ? '↑ 表示峰值超出上限，取消勾選「固定座標軸」可查看完整峰頂。'
          : '座標軸固定。';
      }
      return axes + '球體亮度已正規化。' + (p.compare ? '黃實線為目前溫度，峰值在' + peakBand(s.peak) + '。彩色虛線為其他溫度。' : '');
    },
    presets:[
      {label:'① 燈絲　3000 K', values:{temperature:3000},
        question:'燈絲的峰值在紅外線，為什麼仍看得到橙光？',
        answer:'曲線在可見光範圍內仍有一部分，且長波端的紅光比短波端的藍光強。'},
      {label:'② 溫度加倍　6000 K', values:{temperature:6000, compare:true},
        question:'從 3000 K 升至 6000 K，峰值波長和總輻射功率各變成幾倍？',
        answer:'峰值波長從約 966 nm 減半至 483 nm。單位面積的總輻射功率與溫度四次方成正比，增為 16 倍。'},
      {label:'③ 高溫恆星　10000 K', values:{temperature:10000},
        question:'峰值已移到紫外線，這顆恆星看起來會是紫色嗎？',
        answer:'人眼看不見紫外線。可見光波段仍包含各種顏色，短波成分較強，混合後呈藍白色。'}
    ]
  });

  // Keep the primary control next to the spectrum even with the sidebar closed.
  const slider = document.getElementById('temperature').closest('.lesson-control');
  document.querySelector('.lesson-timeline').before(slider);
  // On narrow screens the presentation sidebar overlays the whole spectrum.
  const narrow = window.matchMedia('(max-width:900px)');
  function setPanelHidden(hidden) {
    if (document.getElementById('controls').hidden !== hidden) {
      document.getElementById('controlToggle').click();
    }
  }
  document.getElementById('presentation').addEventListener('click', () => {
    if (narrow.matches) setPanelHidden(document.body.classList.contains('is-presenting'));
  });
  narrow.addEventListener('change', () => {
    if (document.body.classList.contains('is-presenting')) setPanelHidden(narrow.matches);
  });
  document.querySelector('.lesson-stage').setAttribute('aria-label', '黑體輻射演示');
})();
