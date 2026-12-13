/* Radius increases outward; displayed force components are positive toward the center and upward. */
(function (root) {
  'use strict';

  const G = 9.8;
  const MASS = 1000;
  const WEIGHT = MASS * G;
  const START_ANGLE = Math.PI / 5;
  const INNER = 0.77;
  const OUTER = 1.23;
  const KINETIC_RATIO = 0.8;
  const STEP = 1 / 120;
  const MAX_SLIDE_TIME = 30;
  const TOLERANCE = 1e-8;
  let cachedPath;

  const isFrictionless = road => road === 'smooth' || road === 'smooth-free';

  function contact(path, radius) {
    // The lateral tire force has no azimuthal component, so r * v_t is fixed.
    const tangentSpeed = path.angularMomentum / radius;
    const centripetalDemand = tangentSpeed ** 2 / radius;
    return {
      tangentSpeed,
      normal: MASS * (G * path.cos + centripetalDemand * path.sin),
      required: MASS * (centripetalDemand * path.cos - G * path.sin)
    };
  }

  function derivatives(path, radius, radialSpeed, direction) {
    const { normal, required } = contact(path, radius);
    const kinetic = direction * path.kineticCoefficient * normal;
    // Project Newton's law onto the bank, then convert to horizontal radius.
    return [radialSpeed, path.cos * (required - kinetic) / MASS, path.angularMomentum / radius ** 2];
  }

  function integrate(path, frame, dt) {
    const { radius, radialSpeed, angle, direction } = frame;
    const k1 = derivatives(path, radius, radialSpeed, direction);
    const k2 = derivatives(path, radius + dt * k1[0] / 2, radialSpeed + dt * k1[1] / 2, direction);
    const k3 = derivatives(path, radius + dt * k2[0] / 2, radialSpeed + dt * k2[1] / 2, direction);
    const k4 = derivatives(path, radius + dt * k3[0], radialSpeed + dt * k3[1], direction);
    const change = i => dt * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]) / 6;
    return { t: frame.t + dt, radius: radius + change(0), radialSpeed: radialSpeed + change(1),
      angle: angle + change(2), direction };
  }

  function crossing(path, frame, dt, crossed) {
    let low = 0;
    let high = dt;
    for (let i = 0; i < 26; i++) {
      const middle = (low + high) / 2;
      if (crossed(integrate(path, frame, middle))) high = middle;
      else low = middle;
    }
    return integrate(path, frame, high);
  }

  function slide(path) {
    const frames = path.frames;
    let current = frames[0];
    while (current.t < MAX_SLIDE_TIME) {
      const dt = Math.min(STEP, MAX_SLIDE_TIME - current.t);
      const direction = current.direction;
      let next = integrate(path, current, dt);
      const turned = next.radialSpeed * direction <= 0;
      if (turned) {
        next = crossing(path, current, dt, frame => frame.radialSpeed * direction <= 0);
        next.radialSpeed = 0;
      }

      const edge = path.startRadius * (direction > 0 ? OUTER : INNER);
      if ((next.radius - edge) * direction >= 0) {
        next = crossing(path, current, next.t - current.t, frame => (frame.radius - edge) * direction >= 0);
        next.radius = edge;
        frames.push(next);
        path.end = 'edge';
        return;
      }

      frames.push(next);
      if (turned) {
        const { normal, required } = contact(path, next.radius);
        if (path.coefficient > 0 && Math.abs(required) <= path.coefficient * normal + TOLERANCE) {
          path.end = 'grip';
          return;
        }
        next.direction = Math.sign(required);
      }
      current = next;
    }
  }

  function trajectory(p) {
    const key = [p.road, p.radius, p.bank, p.velocity, p.coefficient].join(',');
    if (cachedPath?.key === key) return cachedPath;

    const slope = p.road === 'flat' ? 0 : p.bank * Math.PI / 180;
    const designSpeed = Math.sqrt(p.radius * G * Math.tan(slope));
    const speed = p.road === 'smooth' ? designSpeed : p.velocity;
    const coefficient = isFrictionless(p.road) ? 0 : p.coefficient;
    const path = {
      key, slope, sin: Math.sin(slope), cos: Math.cos(slope), designSpeed, coefficient,
      kineticCoefficient: KINETIC_RATIO * coefficient, startRadius: p.radius,
      angularMomentum: p.radius * speed, period: 2 * Math.PI * p.radius / speed,
      frames: [], end: 'circle'
    };
    const { required, normal } = contact(path, p.radius);
    path.initialRequired = Math.abs(required);
    path.initialLimit = coefficient * normal;
    path.startedSliding = p.road !== 'smooth' && path.initialRequired > path.initialLimit + TOLERANCE;
    if (path.startedSliding) {
      path.frames.push({ t: 0, radius: p.radius, radialSpeed: 0, angle: START_ANGLE, direction: Math.sign(required) });
      path.end = 'time';
      slide(path);
    }
    const last = path.frames.at(-1);
    path.duration = !last ? path.period : last.t +
      (path.end === 'grip' ? 2 * Math.PI * last.radius ** 2 / path.angularMomentum : 0);
    cachedPath = path;
    return path;
  }

  function sample(path, time) {
    const frames = path.frames;
    const last = frames.at(-1);
    if (!last || (path.end === 'grip' && time >= last.t)) {
      const radius = last?.radius ?? path.startRadius;
      const angle = (last?.angle ?? START_ANGLE) + path.angularMomentum * (time - (last?.t ?? 0)) / radius ** 2;
      return { radius, angle, radialSpeed: 0, direction: 0, index: frames.length - 1 };
    }
    if (time >= last.t) return { ...last, index: frames.length - 1 };

    let first = 0;
    let next = frames.length - 1;
    while (next - first > 1) {
      const middle = (first + next) >> 1;
      if (frames[middle].t <= time) first = middle;
      else next = middle;
    }
    const a = frames[first];
    const b = frames[next];
    const blend = (time - a.t) / (b.t - a.t);
    return {
      radius: a.radius + (b.radius - a.radius) * blend,
      radialSpeed: a.radialSpeed + (b.radialSpeed - a.radialSpeed) * blend,
      angle: a.angle + (b.angle - a.angle) * blend,
      direction: a.direction,
      index: first
    };
  }

  function slideTrail(path, frame) {
    const points = [];
    if (!path.startedSliding || frame.angle === START_ANGLE) return points;
    const stride = Math.max(1, Math.ceil((frame.index + 1) / 80));
    for (let i = 0; i <= frame.index; i += stride) {
      const point = path.frames[i];
      points.push([point.radius / path.startRadius, point.angle]);
    }
    const end = frame.direction === 0 ? path.frames.at(-1) : frame;
    points.push([end.radius / path.startRadius, end.angle]);
    return points;
  }

  function state(p, time) {
    const path = trajectory(p);
    const t = Math.min(Math.max(0, time), path.duration);
    const frame = sample(path, t);
    const { normal, required, tangentSpeed } = contact(path, frame.radius);
    const sliding = frame.direction !== 0;
    const friction = path.coefficient === 0 ? 0 : sliding ? frame.direction * path.kineticCoefficient * normal
      : Math.abs(required) <= TOLERANCE ? 0 : required;
    const forces = [
      { id: 'weight', radial: 0, vertical: -WEIGHT },
      { id: 'normal', radial: normal * path.sin, vertical: normal * path.cos },
      { id: 'friction', radial: friction * path.cos, vertical: -friction * path.sin }
    ];

    return {
      t, slope: path.slope, designSpeed: path.designSpeed, period: path.period,
      radius: frame.radius, radiusRatio: frame.radius / path.startRadius, angle: frame.angle,
      radialSpeed: frame.radialSpeed, tangentSpeed, speed: Math.hypot(tangentSpeed, frame.radialSpeed / path.cos),
      normal, friction, frictionLimit: path.coefficient * normal, forces,
      acceleration: (forces[1].radial + forces[2].radial) / MASS,
      initialRequired: path.initialRequired, initialLimit: path.initialLimit,
      sliding, slideDirection: frame.direction, trail: slideTrail(path, frame),
      regainedGrip: path.startedSliding && !sliding,
      atEdge: path.end === 'edge' && t === path.duration
    };
  }

  const api = { state, duration: p => trajectory(p).duration, isFrictionless, WEIGHT, INNER, OUTER, KINETIC_RATIO };
  if (typeof module !== 'undefined') module.exports = api;
  else root.PhysicsModel = api;
})(globalThis);
