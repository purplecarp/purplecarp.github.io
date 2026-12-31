/* 只負責繪圖。位置、速度與斜率由同一組分段資料決定。 */
window.LessonScene = (() => {
  'use strict';
  const M = window.PhysicsModel;

  function surface(canvas) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const dpr = window.devicePixelRatio || 1;
    const width = Math.round(w * dpr), height = Math.round(h * dpr);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    function line(x, y, u, v, color, weight = 1, dash = []) {
      ctx.beginPath();
      ctx.setLineDash(dash);
      ctx.moveTo(x, y);
      ctx.lineTo(u, v);
      ctx.lineWidth = weight;
      ctx.strokeStyle = color;
      ctx.stroke();
      ctx.setLineDash([]);
    }
    function dot(x, y, radius, color) {
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    }
    function text(value, x, y, color, size = w < 440 ? 14 : 17, align = 'center') {
      ctx.font = '600 ' + size + 'px system-ui, "Microsoft JhengHei", sans-serif';
      ctx.textAlign = align;
      ctx.textBaseline = 'middle';
      ctx.fillStyle = color;
      ctx.fillText(value, x, y);
    }
    return { w, h, ctx, line, dot, text };
  }

  function scene(canvas, colors, segments, s, options) {
    const { w, h, ctx, line, dot, text } = surface(canvas);
    const { ink, muted, blue, green, grid, field } = colors;
    // |x₀| ≤ 4 m、|v| ≤ 3 m/s、t ≤ 8 s，固定視野保留向量空間。
    const X = x => w / 2 + x * w / 82;
    const x = X(s.x), rail = h * .56, size = Math.min(1.3, w / 480, h / 240);
    const arrowY = rail - 76 * size;
    line(12, rail, w - 12, rail, ink, 2);
    for (let n = -30; n <= 30; n += 2) {
      const major = n % 10 === 0;
      line(X(n), rail, X(n), rail + (major ? 12 : 6), major ? ink : grid, 2);
      if (major) text(n, X(n), rail + 28, ink);
    }
    line(X(0), rail - 50 * size, X(0), rail, grid, 2, [4, 5]);
    if (options.trail) {
      const row = rail + Math.min(78, h * .27);
      for (const point of M.samples(segments, s.t, 1)) dot(X(point.x), row, 3, blue);
      text('每 1 s 記一點', w / 2, row + 23, muted, 15);
    }

    // 小車的中央刻線對準實際位置。
    ctx.save();
    ctx.translate(x, rail);
    ctx.scale(size, size);
    ctx.fillStyle = blue;
    ctx.beginPath();
    ctx.roundRect(-34, -38, 68, 25, 6);
    ctx.fill();
    for (const axle of [-21, 21]) {
      dot(axle, -10, 10, ink);
      dot(axle, -10, 5, field);
    }
    line(0, -34, 0, -17, field, 3);
    line(0, -12, 0, 0, blue, 3);
    ctx.restore();

    if (options.vector) {
      const dx = s.v * w * .046;
      if (dx !== 0) {
        const head = Math.sign(dx) * Math.min(15, Math.abs(dx) * .55);
        line(x, arrowY, x + dx - head * .6, arrowY, green, 5);
        ctx.beginPath();
        ctx.moveTo(x + dx, arrowY);
        ctx.lineTo(x + dx - head, arrowY - Math.abs(head) * .6);
        ctx.lineTo(x + dx - head, arrowY + Math.abs(head) * .6);
        ctx.closePath();
        ctx.fillStyle = green;
        ctx.fill();
      }
      text('v = ' + s.v.toFixed(1) + ' m/s', Math.max(64, Math.min(w - 64, x + dx / 2)),
        arrowY - 24, green, w < 440 ? 16 : 20);
    }
  }

  function plot(canvas, colors, segments, s, duration) {
    const { w, h, line, dot, text } = surface(canvas);
    const { ink, muted, blue, green, grid, field } = colors;
    const left = colors.left, right = w - colors.right, bottom = h - 32, top = 35;
    const X = t => left + t / duration * (right - left);
    const Y = x => bottom - (x + 30) / 60 * (bottom - top);
    text('x (m)', 10, 15, blue, 16, 'left');
    text('t (s)', w - 10, 15, muted, 16, 'right');
    for (let x = -30; x <= 30; x += 10) {
      line(left, Y(x), right, Y(x), x ? grid : ink, x ? 1 : 2);
      text(x, left - 9, Y(x), muted, w < 440 ? 14 : 16, 'right');
    }
    for (let i = 0; i <= 4; i++) {
      const t = duration * i / 4;
      line(X(t), top, X(t), bottom, i ? grid : ink);
      text(t, X(t), bottom + 17, muted);
    }
    // 畫完整的已設定路徑，虛線是從目前時刻往後的預測。
    for (let i = 0; i < segments.length; i++) {
      const start = segments[i], end = segments[i + 1] || M.state(segments, duration);
      const split = s.t <= start.t ? start : s.t >= end.t ? end : s;
      if (start.t < split.t) line(X(start.t), Y(start.x), X(split.t), Y(split.x), blue, 5);
      if (split.t < end.t) line(X(split.t), Y(split.x), X(end.t), Y(end.x), blue, 3, [7, 7]);
    }
    line(X(s.t), top, X(s.t), bottom, green, 2);
    dot(X(s.t), Y(s.x), 10, field);
    dot(X(s.t), Y(s.x), 7, blue);
  }

  return { scene, plot };
})();
