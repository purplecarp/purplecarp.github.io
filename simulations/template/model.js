/* 單位為 m、s。每一段從事件當下的位置出發，段內速度固定。 */
(function (root) {
  'use strict';

  function initial(x0, velocity) {
    return [{ t: 0, x: x0, v: velocity }];
  }

  function state(segments, t) {
    const start = segments.findLast(segment => segment.t <= t);
    return { t, x: start.x + start.v * (t - start.t), v: start.v };
  }

  function changeVelocity(segments, t, v) {
    const { x } = state(segments, t);
    // 倒拖後改速形成新路徑，同一時刻只保留最後一次輸入。
    return [...segments.filter(segment => segment.t < t), { t, x, v }];
  }

  function samples(segments, t, interval) {
    const count = Math.floor(t / interval + 1e-9);
    return Array.from({ length: count + 1 }, (_, i) => state(segments, i * interval));
  }

  const api = { initial, state, changeVelocity, samples };
  if (typeof module !== 'undefined') module.exports = api;
  else root.PhysicsModel = api;
})(globalThis);
