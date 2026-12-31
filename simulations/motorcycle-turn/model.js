(function (root) {
  'use strict';
  const g = 10;
  const radToDeg = 180 / Math.PI;

  function state(p, t = 0) {
    // Keep the road radius fixed. Manual lean selects the speed for a
    // balanced turn, even if the tires cannot supply the requested force.
    const autoLean = p.autoLean !== false;
    const v = autoLean ? p.kmh / 3.6 : Math.sqrt(p.radius * g * Math.tan(p.lean / radToDeg));
    const kmh = autoLean ? p.kmh : v * 3.6;
    const normal = p.mass * g;
    const required = p.mass * v * v / p.radius;
    const limit = p.muS * normal;
    const sliding = required > limit + 1e-9;
    const critical = Math.abs(required - limit) <= 1e-9;
    const friction = sliding ? p.muK * normal : required;
    const angle = Math.atan(required / normal) * radToDeg;
    const lean = autoLean ? angle : p.lean;
    const reactionAngle = Math.atan(friction / normal) * radToDeg;
    const tiltError = lean - reactionAngle;
    const tendency = Math.abs(tiltError) < .05 ? 'balanced' : tiltError > 0 ? 'inward' : 'outward';
    const maxAngle = Math.atan(p.muS) * radToDeg;
    const minRadius = v * v / (p.muS * g);
    const maxSpeed = Math.sqrt(p.muS * g * p.radius) * 3.6;
    const ground = Math.hypot(normal, friction);
    const maxGround = Math.hypot(normal, limit);

    // Begin at (r, 0), heading along +y. For the short skid, approximate
    // tire force as entirely lateral. The zero-friction limit is a tangent.
    const omega = sliding ? p.muK * g / v : v / p.radius;
    const heading = omega * t;
    const x = omega ? p.radius - 2 * v / omega * Math.sin(heading / 2) ** 2 : p.radius;
    const y = omega ? v / omega * Math.sin(heading) : v * t;
    return {t, v, kmh, autoLean, distance:v*t, normal, required, limit, sliding, critical, friction, angle, maxAngle,
      lean, reactionAngle, tendency,
      minRadius, maxSpeed, ground, maxGround, heading, x, y, offset: Math.hypot(x, y) - p.radius};
  }

  function duration(p) {
    const s = state(p);
    if (!s.v) return 10;
    if (!s.sliding) return 2 * Math.PI * p.radius / s.v;
    // Stop at 20% radial deviation or one quarter of the intended lap.
    const quarter = Math.PI * p.radius / (2 * s.v);
    if (!p.muK) return Math.sqrt(1.2 ** 2 - 1) * p.radius / s.v;
    const radius = s.v ** 2 / (p.muK * g);
    const sinHalf = Math.sqrt((1.2 ** 2 - 1) * p.radius ** 2 / (4 * radius * (radius - p.radius)));
    return Math.min(quarter, 2 * Math.asin(Math.min(1, sinHalf)) * radius / s.v);
  }

  // Each speed change starts a new constant-speed arc at the current position.
  // Retaining the previous arcs makes the time slider reversible.
  class Ride {
    constructor(p) {
      this.segments = [];
      this.changeSpeed(p, 0);
    }

    changeSpeed(p, t) {
      const parts = this.segments;
      while (parts.length && parts.at(-1).t >= t) parts.pop();
      const prev = parts.at(-1);
      const start = prev ? this.position(prev, t) :
        {x:p.radius, y:0, heading:0, distance:0};
      const {kmh, v, sliding, autoLean, lean} = state(p);
      const skidStart = sliding && prev?.sliding ? prev.skidStart : start.distance;
      const part = {...start, t, kmh, v, autoLean, lean, sliding, skidStart, radius:p.radius, muK:p.muK};
      parts.push(part);
      this.end = this.endTime(part);
    }

    position(part, t) {
      const {radius:r, v} = part;
      const travel = (t - part.t) * v;
      const distance = part.distance + travel;
      if (part.sliding) {
        // Chord of the arc, directed along the tangent at its midpoint.
        const turn = part.muK * g * (t - part.t) / v;
        const mid = part.heading + turn / 2;
        const chord = turn ? travel * Math.sin(turn/2) / (turn/2) : travel;
        return {distance, heading:part.heading + turn,
          x:part.x - chord * Math.sin(mid), y:part.y + chord * Math.cos(mid)};
      }
      // After a skid, ease the remaining offset back onto the reference
      // circle as the bike moves. At zero speed the position stays fixed.
      const u = Math.min(1, travel / r);
      const remaining = 1 - u*u*(3 - 2*u);
      const origin = part.distance / r;
      const phase = distance / r;
      return {distance, heading:phase + (part.heading - origin)*remaining,
        x:r*Math.cos(phase) + (part.x - r*Math.cos(origin))*remaining,
        y:r*Math.sin(phase) + (part.y - r*Math.sin(origin))*remaining};
    }

    endTime(part) {
      const {t, v, radius:r, distance} = part;
      if (!v) return t + 10;
      if (!part.sliding) {
        const lap = 2*Math.PI*r;
        return t + (lap - distance % lap) / v;
      }
      // Quarter-lap cap measured from loss of grip, including earlier speeds.
      let lo = t, hi = t + Math.max(0, part.skidStart + Math.PI*r/2 - distance) / v;
      for (let i=0; i<40; i++) {
        const mid = (lo + hi) / 2;
        const {x,y} = this.position(part, mid);
        if (Math.hypot(x,y) >= 1.2*r) hi = mid;
        else lo = mid;
      }
      return hi;
    }

    at(p, t) {
      const part = this.segments.findLast(segment => segment.t <= t);
      const pos = this.position(part, t);
      const {kmh, autoLean, lean} = part;
      return {...state({...p, kmh, autoLean, lean}), ...pos, t, offset:Math.hypot(pos.x,pos.y) - part.radius};
    }
  }

  const api = {state, duration, Ride};
  if (typeof module !== 'undefined') module.exports = api;
  else root.Motorcycle = api;
})(globalThis);
