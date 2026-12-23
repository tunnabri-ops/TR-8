'use strict';

// Cubic-bezier easing evaluation. A CSS timing function maps input
// progress x to output progress y through a cubic Bezier curve with
// fixed endpoints (0,0) and (1,1) and control points (x1,y1),(x2,y2).
// Evaluating it means solving x(t) = x for t, then reading y(t).

const EASINGS = {
  linear: [0, 0, 1, 1],
  ease: [0.25, 0.1, 0.25, 1],
  'ease-in': [0.42, 0, 1, 1],
  'ease-out': [0, 0, 0.58, 1],
  'ease-in-out': [0.42, 0, 0.58, 1],
  'out-quart': [0.25, 1, 0.5, 1],
  'out-expo': [0.16, 1, 0.3, 1],
  'out-back': [0.34, 1.56, 0.64, 1],
  'in-back': [0.36, 0, 0.66, -0.56],
  'in-out-cubic': [0.65, 0, 0.35, 1],
  'out-cubic': [0.33, 1, 0.68, 1],
  'in-cubic': [0.32, 0, 0.67, 0],
  snap: [0.2, 0, 0, 1],
  gentle: [0.4, 0, 0.2, 1],
};

function isBezier(value) {
  return Array.isArray(value) && value.length === 4 &&
    value.every((n) => typeof n === 'number' && Number.isFinite(n)) &&
    value[0] >= 0 && value[0] <= 1 && value[2] >= 0 && value[2] <= 1;
}

function resolveEasing(easing) {
  if (typeof easing === 'string') {
    const found = EASINGS[easing];
    if (!found) throw new Error(`unknown easing: ${easing}`);
    return { name: easing, bezier: found.slice() };
  }
  if (isBezier(easing)) return { name: null, bezier: easing.slice() };
  throw new Error('easing must be a known name or [x1, y1, x2, y2] with x1, x2 in [0, 1]');
}

function bezierCss(bezier) {
  return `cubic-bezier(${bezier.map((n) => round(n, 4)).join(', ')})`;
}

function round(n, places) {
  const f = 10 ** places;
  return Math.round(n * f) / f;
}

// Returns a function f(x) -> y for x in [0, 1].
function cubicBezier(x1, y1, x2, y2) {
  if (!isBezier([x1, y1, x2, y2])) {
    throw new Error('control point x values must be within [0, 1]');
  }
  // Polynomial coefficients for x(t) and y(t).
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;

  const sampleX = (t) => ((ax * t + bx) * t + cx) * t;
  const sampleY = (t) => ((ay * t + by) * t + cy) * t;
  const sampleSlopeX = (t) => (3 * ax * t + 2 * bx) * t + cx;

  function solveT(x) {
    // Newton-Raphson first; fall back to bisection when the slope is
    // too flat or Newton wanders outside [0, 1].
    let t = x;
    for (let i = 0; i < 8; i += 1) {
      const err = sampleX(t) - x;
      if (Math.abs(err) < 1e-6) return t;
      const slope = sampleSlopeX(t);
      if (Math.abs(slope) < 1e-6) break;
      t -= err / slope;
      if (t < 0 || t > 1) break;
    }
    let lo = 0;
    let hi = 1;
    t = x;
    for (let i = 0; i < 40; i += 1) {
      const value = sampleX(t);
      if (Math.abs(value - x) < 1e-6) return t;
      if (value < x) lo = t; else hi = t;
      t = (lo + hi) / 2;
    }
    return t;
  }

  return function easingAt(x) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    return sampleY(solveT(x));
  };
}

// Evenly spaced {x, y} points along the curve, endpoints included.
function sampleEasing(easing, count = 11) {
  if (!Number.isInteger(count) || count < 2 || count > 1001) {
    throw new Error('sample count must be an integer between 2 and 1001');
  }
  const { name, bezier } = resolveEasing(easing);
  const fn = cubicBezier(...bezier);
  const points = [];
  for (let i = 0; i < count; i += 1) {
    const x = i / (count - 1);
    points.push({ x: round(x, 6), y: round(fn(x), 6) });
  }
  return { name, bezier, css: bezierCss(bezier), points };
}

// SVG path for the curve in a width x height box (y axis flipped, as
// SVG coordinates grow downwards). Uses the true Bezier control
// points, so the path is the exact curve, not an approximation.
function easingSvgPath(easing, width = 100, height = 100) {
  const { bezier } = resolveEasing(easing);
  const [x1, y1, x2, y2] = bezier;
  const px = (v) => round(v * width, 2);
  const py = (v) => round(height - v * height, 2);
  return `M 0 ${height} C ${px(x1)} ${py(y1)}, ${px(x2)} ${py(y2)}, ${width} 0`;
}

function easingSvg(easing, width = 160, height = 160) {
  const { css } = sampleEasing(easing, 2);
  const path = easingSvgPath(easing, width, height);
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="Easing curve ${css}">`,
    `<rect width="${width}" height="${height}" fill="none" stroke="#ccc"/>`,
    `<path d="${path}" fill="none" stroke="#2563eb" stroke-width="2"/>`,
    '</svg>',
  ].join('\n');
}

module.exports = {
  EASINGS,
  isBezier,
  resolveEasing,
  bezierCss,
  cubicBezier,
  sampleEasing,
  easingSvgPath,
  easingSvg,
};
