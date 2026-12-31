/* 複製範本後，在此連接控制項、物理狀態與兩個視圖。 */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const M = window.PhysicsModel, draw = window.LessonScene;
  const root = document.documentElement;
  const duration = Number($('scrub').max);
  let segments = M.initial(+$('x0').value, +$('v').value);
  let time = 0, frame = null, previous = 0;
  let colors;

  function palette() {
    const style = getComputedStyle(root);
    const read = key => style.getPropertyValue('--' + key).trim();
    colors = Object.fromEntries(['ink', 'muted', 'blue', 'green', 'grid', 'field'].map(key => [key, read(key)]));
    colors.left = parseFloat(read('plot-left'));
    colors.right = parseFloat(read('plot-right'));
  }

  const ticks = Array.from({ length: 5 }, (_, i) => {
    const button = document.createElement('button');
    const t = i * duration / 4;
    button.textContent = t + ' s';
    button.onclick = () => seek(t);
    $('ticks').append(button);
    return button;
  });

  function render() {
    const s = M.state(segments, time);
    $('time').textContent = s.t.toFixed(2);
    $('position').textContent = (Math.abs(s.x) < .005 ? 0 : s.x).toFixed(2);
    $('velocity').textContent = s.v.toFixed(1);
    $('scrub').value = time;
    $('scrub').setAttribute('aria-valuetext', s.t.toFixed(2) + ' 秒');
    ticks.forEach((button, i) => button.setAttribute('aria-pressed', Math.abs(time - i * duration / 4) < 1e-8));
    $('play').textContent = frame !== null ? 'Ⅱ 暫停' : time === duration ? '▶ 重播' : '▶ 播放';
    $('step').disabled = time === duration;
    // 倒拖跨過變速點時，控制項也要回到該時刻的值。
    $('v').value = s.v;
    $('vValue').textContent = s.v.toFixed(1) + ' m/s';
    $('x0Value').textContent = segments[0].x.toFixed(1) + ' m';
    const status = s.v === 0 ? '靜止，位置不變' : s.v > 0 ? '向右，位置增加' : '向左，位置減少';
    if ($('status').textContent !== status) $('status').textContent = status;
    draw.scene($('scene'), colors, segments, s, { vector: $('vector').checked, trail: $('trail').checked });
    draw.plot($('plot'), colors, segments, s, duration);
  }

  function stop() {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
  }

  function seek(t) {
    stop();
    time = Math.max(0, Math.min(duration, t));
    render();
  }

  function advance(now) {
    time += Math.max(0, now - previous) / 1000 * Number($('rate').value);
    previous = now;
    if (time >= duration) {
      if (!$('loop').checked) return seek(duration);
      time %= duration;
    }
    frame = requestAnimationFrame(advance);
    render();
  }

  $('play').onclick = () => {
    if (frame !== null) return seek(time);
    if (time === duration) time = 0;
    previous = performance.now();
    frame = requestAnimationFrame(advance);
    render();
  };
  $('start').onclick = () => seek(0);
  $('step').onclick = () => seek(Math.round((time + .1) * 1e9) / 1e9);
  $('scrub').oninput = () => seek(+$('scrub').value);
  document.addEventListener('visibilitychange', () => { if (document.hidden) seek(time); });

  // 初始條件重開實驗，即時調速只改寫當下以後的運動，顯示選項只重繪。
  $('x0').oninput = () => {
    segments = M.initial(+$('x0').value, +$('v').value);
    seek(0);
  };
  $('v').oninput = () => {
    segments = M.changeVelocity(segments, time, +$('v').value);
    render();
  };
  for (const id of ['vector', 'trail']) $(id).onchange = render;
  for (const button of document.querySelectorAll('[data-step]')) {
    button.onclick = () => {
      const input = $(button.dataset.for);
      const before = input.value;
      input.stepUp(Number(button.dataset.step));
      if (before !== input.value) input.dispatchEvent(new Event('input'));
    };
  }
  $('reset').onclick = () => {
    for (const id of ['x0', 'v']) $(id).value = $(id).defaultValue;
    for (const id of ['vector', 'trail', 'loop']) $(id).checked = $(id).defaultChecked;
    $('rate').value = '1';
    segments = M.initial(+$('x0').value, +$('v').value);
    seek(0);
  };

  function selectTime(event) {
    const rect = $('plot').getBoundingClientRect();
    const fraction = (event.clientX - rect.left - colors.left) / (rect.width - colors.left - colors.right);
    seek(Math.round(fraction * duration * 100) / 100);
  }
  $('plot').onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0) return;
    $('plot').setPointerCapture(event.pointerId);
    selectTime(event);
  };
  $('plot').onpointermove = event => {
    if ($('plot').hasPointerCapture(event.pointerId)) selectTime(event);
  };

  function setPanel(visible) {
    $('settings').hidden = !visible;
    $('panel').setAttribute('aria-expanded', visible);
    $('panel').textContent = visible ? '收合參數' : '顯示參數';
  }
  $('panel').onclick = () => setPanel($('settings').hidden);
  $('notesButton').onclick = () => { seek(time); $('notes').showModal(); };
  $('theme').onclick = () => {
    const dark = root.dataset.mode === 'dark';
    root.dataset.mode = dark ? 'light' : 'dark';
    $('theme').textContent = dark ? '深色模式' : '淺色模式';
    palette();
    render();
  };

  // 不支援原生全螢幕的平板仍可收合參數並還原原本的版面。
  let fallback = false, panelWasOpen = true;
  const fullscreen = () => document.fullscreenElement || document.webkitFullscreenElement;
  function updateFull() {
    $('full').textContent = fullscreen() || fallback ? '還原畫面' : '全螢幕';
  }
  function exitFallback() {
    fallback = false;
    $('notice').hidden = true;
    setPanel(panelWasOpen);
    updateFull();
  }
  $('full').onclick = async () => {
    if (fallback) return exitFallback();
    try {
      if (fullscreen()) await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      else await (root.requestFullscreen || root.webkitRequestFullscreen).call(root);
    } catch {
      if (!fullscreen()) {
        fallback = true;
        panelWasOpen = !$('settings').hidden;
        setPanel(false);
        window.scrollTo(0, 0);
        $('notice').hidden = false;
        setTimeout(() => { $('notice').hidden = true; }, 3200);
      }
    }
    updateFull();
  };
  document.addEventListener('fullscreenchange', updateFull);
  document.addEventListener('webkitfullscreenchange', updateFull);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && fallback && !$('notes').open) exitFallback();
  });

  function resize() { palette(); render(); }
  const observer = new ResizeObserver(resize);
  observer.observe($('scene'));
  observer.observe($('plot'));
  window.addEventListener('resize', resize);
  resize();
})();
