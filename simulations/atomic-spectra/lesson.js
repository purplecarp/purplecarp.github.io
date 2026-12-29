(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const { levels, energy, lines, bands, transition, scale, position } = Hydrogen;
  const modes = document.querySelectorAll('.modes button');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const colors = {
    'Hα': ['#ff5e69','紅光'], 'Hβ': ['#43dcff','藍綠光'],
    'Hγ': ['#728cff','藍紫光'], 'Hδ': ['#ac80ff','紫光']
  };
  const levelY = [0,244,166,108,68,37,12];
  let mode, from, to, paused;
  for (const field of [$('initial'), $('final')]) {
    for (const n of levels) {
      const button = document.createElement('button');
      button.textContent = n;
      button.value = n;
      button.setAttribute('aria-label', 'n = ' + n);
      button.onclick = () => {
        if (field.id === 'initial') from = n;
        else to = n;
        mode = transition(from,to)?.mode || mode;
        render();
      };
      field.append(button);
    }
  }

  $('scale').style.setProperty('--uv', position(bands.visible.min) + '%');
  $('scale').style.setProperty('--ir', (100-position(bands.visible.max)) + '%');
  for (const nm of [...scale.map(([nm]) => nm),480,580,680].sort((a,b) => a-b)) {
    const tick = document.createElement('span');
    tick.style.left = position(nm) + '%';
    tick.textContent = nm;
    if ([130,480,680,3000].includes(nm)) tick.className = 'minor';
    $('ticks').append(tick);
  }

  function spectrum(selected) {
    const strip = $('strip');
    strip.replaceChildren();
    $('soloLabel').hidden = !selected;
    $('pointer').hidden = !selected;
    if (mode === 'continuous') return;
    if (selected) {
      $('pointer').style.setProperty('--pos', position(selected.nm) + '%');
      $('pointer').firstElementChild.textContent = selected.nm.toFixed(1) + ' nm';
    }
    const plotted = selected && $('solo').checked ? lines.filter(l => l.nm === selected.nm) : lines;
    for (const [index,line] of plotted.entries()) {
      const button = document.createElement('button');
      const active = line.nm === selected?.nm;
      const input = mode === 'emission' ? line.from : line.to;
      const output = mode === 'emission' ? line.to : line.from;
      button.className = 'line';
      const x = position(line.nm);
      button.style.setProperty('--x', x + '%');
      button.style.setProperty('--ink', colors[line.name]?.[0] || '#f4f6ff');
      const gap = Math.min(x-position(plotted[index-1]?.nm ?? bands.uv.min),
        position(plotted[index+1]?.nm ?? bands.ir.max)-x);
      button.style.width = 'min(36px,' + gap + '%)';
      button.classList.toggle('invisible-band',line.band !== 'visible');
      button.title = `${line.name}  ${line.nm.toFixed(1)} nm（${input} → ${output}）`;
      button.setAttribute('aria-label', button.title);
      button.setAttribute('aria-pressed', active);
      button.onclick = () => {
        from = input;
        to = output;
        render();
        strip.querySelector('[aria-pressed=true]').focus({preventScroll:true});
      };
      strip.append(button);
    }
  }

  function diagram(t, ink) {
    const start = levelY[from], end = levelY[to], sign = Math.sign(end-start);
    const mid = (start+end)/2;
    $('diagram').setAttribute('aria-label', t ? `電子從 n = ${from} 躍遷至 n = ${to}，${$('direction').textContent}` : '初末能階相同，沒有躍遷');
    const rows = levels.map(n => {
      const y = levelY[n], active = n === from || n === to;
      return `<g transform="translate(0 ${y})" fill="${active ? '#e6deff':'#9caac4'}" font-size="14">
        <text y="5">n = ${n}</text>
        <path d="M51 0H264" stroke="${active ? '#b5a2ff':'#42506c'}" stroke-width="${active ? 2.2:1.3}"/>
        <text x="335" y="5" text-anchor="end">${energy(n).toFixed(2).replace('-','−')}</text>
      </g>`;
    }).join('');
    const wave = Array.from({length:97},(_,i) =>
      (i ? 'L' : 'M') + i + ' ' + (6*Math.sin(i*Math.PI/12)).toFixed(2)).join(' ');
    $('diagram').innerHTML = `<svg viewBox="0 0 336 259" aria-hidden="true">
      ${rows}
      ${t ? `<path d="M113 ${start}V${end-sign*6}" stroke="#c0acff" stroke-width="2.5"/>
      <path d="M106 ${end-sign*12}l7 ${sign*12} 7 ${-sign*12}Z" fill="#c0acff"/>
      <g transform="translate(${sign>0?139:250} ${mid}) scale(${sign} 1)">
        <g id="photon" stroke="${ink}" stroke-width="2.2" stroke-linecap="round" fill="none">
          <path d="${wave}h12m-6-5 6 5-6 5" stroke="#121929" stroke-width="6"/>
          <path d="${wave}h12m-6-5 6 5-6 5"/>
        </g>
      </g>` : ''}
      <g transform="translate(113 ${start})">
        <g id="electron" style="--jump:${end-start}px">
        <circle r="15" fill="#af91ff" opacity=".17"/><circle r="8" fill="#b499ff" stroke="#eee8ff" stroke-width="1.5"/>
        <path d="M-4 0H4" stroke="#261841" stroke-width="2"/>
        </g>
      </g>
    </svg>`;
  }

  function renderQuantum(t) {
    const [ink,name] = colors[t?.name] || ['#d6dfef', t ? bands[t.band].label : '無光子'];
    document.body.style.setProperty('--line',ink);
    for (const button of document.querySelectorAll('.selectors button')) {
      const selected = button.parentElement.id === 'initial' ? from : to;
      button.setAttribute('aria-pressed', Number(button.value) === selected);
    }
    $('direction').textContent = !t ? '無躍遷' : t.delta < 0 ? '↓ 發射光子' : '↑ 吸收光子';
    $('series').textContent = t ? t.series + '　' + t.name : '初末能階相同';
    $('color').textContent = name;
    $('wavelength').innerHTML = t ? t.nm.toFixed(1) + ' <small>nm</small>' : '—';
    $('energy').innerHTML = t ? Math.abs(t.delta).toFixed(3) + ' <small>eV</small>' : '—';
    $('diagram').classList.toggle('transitioning', Boolean(t));
    diagram(t,ink);
    if (!t) {
      $('explain').innerHTML = '<b>沒有躍遷。</b> 初末能階相同，能量沒有改變，也就沒有對應的光子。請選兩個不同能階。';
      return;
    }
    const gap = Math.abs(t.delta).toFixed(3) + ' eV';
    const event = mode === 'emission'
      ? `<b>為什麼有亮線？</b> 放電使稀薄氫氣中的原子受激。電子從 n = ${from} 降到 n = ${to}，原子放出能量為 ${gap} 的光子，形成亮線。`
      : `<b>為什麼有暗線？</b> 連續光穿過較冷的氫氣。原子吸收能量恰為 ${gap} 的光子，電子從 n = ${from} 升到 n = ${to}。這個波長的光變弱，形成暗線。`;
    $('explain').innerHTML = event + (t.band !== 'visible' ? ' 此次躍遷在可見光範圍外。' : '');
  }

  function thermal() {
    const temperature = Number($('temperature').value);
    const {peak,peakPower,rgb} = PhysicsModel.state({temperature},0);
    drawOptics(mode,'rgb(' + rgb.join(',') + ')');
    $('kelvin').textContent = temperature + ' K';
    $('peak').textContent = '峰值波長 ≈ ' + Math.round(peak) + ' nm';
    $('chart').setAttribute('aria-label','相對輻射強度曲線，' + $('peak').textContent);
    const points = [];
    for (let nm=5;nm<=2000;nm+=5) {
      const power = PhysicsModel.spectrum(nm,temperature)/peakPower;
      points.push((nm*.15+15).toFixed(2) + ',' + (187-150*power).toFixed(2));
    }
    $('chart').innerHTML = `<svg viewBox="0 0 336 228" font-size="13" fill="#becbe1" aria-hidden="true">
      <text x="8" y="16">相對輻射強度（峰值為 1）</text>
      <rect x="72" y="30" width="60" height="157" fill="#9c87fa" opacity=".16"/>
      <text x="102" y="175" text-anchor="middle">可見光</text>
      <path d="M15 28V187H315" stroke="#71819e" fill="none"/>
      <polyline points="${points.join(' ')}" stroke="#ffc689" stroke-width="2.5" fill="none"/>
      <circle cx="${15+peak*.15}" cy="37" r="5" fill="#ffdbab"/>
      ${[0,500,1000,1500,2000].map(n => `<text x="${15+n*.15}" y="204" text-anchor="middle">${n}</text>`).join('')}
      <text x="166" y="226" text-anchor="middle">波長（nm）</text>
    </svg>`;
    const weights = [];
    for (let i=1; i<scale.length; i++) {
      const start = scale[i-1][0], end = scale[i][0];
      for (let j=0; j<=24; j++) {
        const nm = start + (end-start)*j/24;
        const ratio = PhysicsModel.spectrum(nm,temperature)/peakPower;
        weights.push(`rgba(0,0,0,${.87*(1-Math.sqrt(ratio))}) ${position(nm)}%`);
      }
    }
    $('strip').style.setProperty('--shade', 'linear-gradient(90deg,' + weights.join(',') + ')');
    $('explain').innerHTML = '<b>為什麼顏色沒有中斷？</b> 高溫緻密物體會發出涵蓋連續波長的熱輻射。稜鏡把不同波長的光分開，就能看見連續色帶。';
  }

  function render() {
    const continuous = mode === 'continuous';
    document.body.dataset.mode = mode;
    for (const button of modes) button.setAttribute('aria-pressed',button.dataset.mode === mode);
    $('quantum').hidden = continuous;
    $('thermal').hidden = !continuous;
    const selected = continuous ? null : transition(from,to);
    spectrum(selected);
    if (continuous) thermal();
    else {
      drawOptics(mode,'#fff3ce');
      renderQuantum(selected);
    }
  }

  function setPaused(value) {
    paused = value;
    document.body.classList.toggle('paused',paused);
    $('motion').querySelector('span').textContent = paused ? '播放動畫' : '暫停動畫';
    $('motionIcon').setAttribute('d',paused ? 'M6 4v16l13-8z' : 'M8 5v14m8-14v14');
  }

  function reset() {
    mode = 'emission';
    from = 3;
    to = 2;
    $('solo').checked = false;
    $('temperature').value = 5500;
    setPaused(reduced.matches);
    render();
  }

  for (const button of modes) button.onclick = () => {
    mode = button.dataset.mode;
    if (mode !== 'continuous') {
      if (from === to) [from,to] = [3,2];
      if (mode !== transition(from,to).mode) [from,to] = [to,from];
    }
    render();
  };
  $('swap').onclick = () => {
    [from,to] = [to,from];
    mode = transition(from,to)?.mode || mode;
    render();
  };
  $('solo').onchange = () => spectrum(transition(from,to));
  $('temperature').oninput = thermal;
  $('motion').onclick = () => setPaused(!paused);
  $('reset').onclick = reset;
  $('full').hidden = !document.fullscreenEnabled;
  $('full').onclick = async () => {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  };
  document.addEventListener('fullscreenchange', () => {
    $('full').querySelector('span').textContent = document.fullscreenElement ? '離開全螢幕' : '全螢幕';
  });
  reset();
})();
