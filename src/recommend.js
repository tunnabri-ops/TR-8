'use strict';

const { resolveEasing, bezierCss } = require('./easing');

// Timing recommendation from two measurements: how far the element
// travels and how large it is. This is a stated heuristic, not a
// law of physics:
//
//   base        140ms  (below this, motion reads as a jump cut)
//   + distance  0.55ms per px travelled, capped at +260ms
//   + size      0.15ms per px of the larger dimension, capped +90ms
//   total       clamped to [120ms, 600ms], rounded to the nearest 10ms
//
// Rationale: short hops should feel instant, long travel needs time
// for the eye to track, and large surfaces (drawers, modals) feel
// abrupt when they move at small-element speed. Easing follows the
// direction of attention: entrances decelerate (ease-out family),
// exits accelerate away (ease-in), and moves between two on-screen
// states ease at both ends.

const KIND_EASING = {
  entrance: 'out-quart',
  exit: 'in-cubic',
  move: 'in-out-cubic',
  feedback: 'ease-out',
};

function recommendTiming({ distancePx = 0, elementSizePx = 0, kind = 'entrance' } = {}) {
  for (const [label, value] of [['distancePx', distancePx], ['elementSizePx', elementSizePx]]) {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
      throw new Error(`${label} must be a non-negative number`);
    }
  }
  if (!KIND_EASING[kind]) {
    throw new Error(`kind must be one of: ${Object.keys(KIND_EASING).join(', ')}`);
  }

  const base = 140;
  const distancePart = Math.min(260, distancePx * 0.55);
  const sizePart = Math.min(90, elementSizePx * 0.15);
  const raw = base + distancePart + sizePart;
  const duration = Math.round(Math.min(600, Math.max(120, raw)) / 10) * 10;
  const easing = KIND_EASING[kind];
  const { bezier } = resolveEasing(easing);

  const rationale = [
    `base ${base}ms`,
    `distance ${distancePx}px adds ${Math.round(distancePart)}ms (0.55ms/px, capped at 260ms)`,
    `element size ${elementSizePx}px adds ${Math.round(sizePart)}ms (0.15ms/px, capped at 90ms)`,
    `total clamped to 120-600ms and rounded to the nearest 10ms: ${duration}ms`,
    `${kind} motion uses ${easing} (${bezierCss(bezier)})`,
  ];
  if (duration >= 500) {
    rationale.push('at this duration, make sure the motion can be interrupted and has a reduced-motion fallback');
  }

  return { duration, easing, bezier, css: bezierCss(bezier), kind, rationale };
}

module.exports = { recommendTiming, KIND_EASING };
