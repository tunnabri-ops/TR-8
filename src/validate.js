'use strict';

const { EASINGS, isBezier } = require('./easing');
const { CATEGORIES } = require('./recipes');

// CSS properties a recipe is allowed to animate or set. Animating
// anything outside this list is almost always a typo, and layout
// properties (width, top, margin...) are flagged as warnings because
// they force reflow on every frame.
const KNOWN_PROPERTIES = new Set([
  'opacity', 'transform', 'transform-origin', 'filter', 'visibility',
  'color', 'background-color', 'background-image', 'background-size',
  'background-position', 'box-shadow', 'border-color', 'outline-color',
  'grid-template-rows', 'grid-template-columns', 'clip-path',
  'display', 'position', 'left', 'right', 'top', 'bottom', 'width',
  'height', 'content', 'backface-visibility', 'overflow', 'z-index',
  'pointer-events', 'stroke-dashoffset', 'letter-spacing',
]);

const LAYOUT_PROPERTIES = new Set(['width', 'height', 'top', 'left', 'right', 'bottom']);

const KNOWN_KEYS = new Set([
  'id', 'name', 'category', 'description', 'duration', 'easing',
  'trigger', 'kind', 'properties', 'from', 'to', 'stops', 'extra',
  'hostExtra', 'pseudo', 'delayStep', 'iteration', 'reduced',
]);

const TRIGGERS = ['class', 'hover', 'active', 'auto'];
const REDUCED_STRATEGIES = ['fade', 'instant', 'static'];

function checkProps(props, label, errors, warnings) {
  if (!props || typeof props !== 'object' || Array.isArray(props)) {
    errors.push(`${label} must be an object of CSS property/value pairs`);
    return;
  }
  for (const [prop, value] of Object.entries(props)) {
    if (!KNOWN_PROPERTIES.has(prop)) {
      errors.push(`${label}: unknown CSS property "${prop}"`);
    } else if (LAYOUT_PROPERTIES.has(prop) && (label === 'from' || label === 'to')) {
      warnings.push(`${label}: animating "${prop}" forces layout every frame; prefer transform`);
    }
    if (typeof value !== 'string' || value.trim() === '') {
      errors.push(`${label}: value for "${prop}" must be a non-empty string`);
    }
    if (typeof value === 'string' && /[;{}<>]/.test(value)) {
      errors.push(`${label}: value for "${prop}" contains characters that would break generated CSS`);
    }
  }
}

// Validate one recipe object (built-in or user-supplied JSON).
// Returns { valid, errors, warnings }; never throws on bad input.
function validateRecipe(recipe) {
  const errors = [];
  const warnings = [];

  if (!recipe || typeof recipe !== 'object' || Array.isArray(recipe)) {
    return { valid: false, errors: ['recipe must be a JSON object'], warnings };
  }

  for (const key of Object.keys(recipe)) {
    if (!KNOWN_KEYS.has(key)) warnings.push(`unknown top-level key "${key}" (ignored by generators)`);
  }

  if (typeof recipe.id !== 'string' || !/^[a-z][a-z0-9-]*$/.test(recipe.id)) {
    errors.push('id must be a lowercase slug starting with a letter (a-z, 0-9, -)');
  }
  if (typeof recipe.name !== 'string' || recipe.name.trim() === '') {
    errors.push('name is required');
  }
  if (!CATEGORIES.includes(recipe.category)) {
    errors.push(`category must be one of: ${CATEGORIES.join(', ')}`);
  }
  if (typeof recipe.description !== 'string' || recipe.description.trim() === '') {
    warnings.push('description is missing; catalogue entries should explain when to use the recipe');
  }

  if (typeof recipe.duration !== 'number' || !Number.isFinite(recipe.duration) || recipe.duration <= 0) {
    errors.push('duration must be a positive number of milliseconds');
  } else if (recipe.duration > 2000 && recipe.kind !== 'keyframes') {
    warnings.push(`duration ${recipe.duration}ms is very long for a transition; most UI motion belongs under 500ms`);
  } else if (recipe.duration < 50) {
    warnings.push(`duration ${recipe.duration}ms is too short to perceive; consider "instant" reduced handling instead`);
  }

  if (typeof recipe.easing === 'string') {
    if (!EASINGS[recipe.easing]) {
      errors.push(`unknown easing "${recipe.easing}" (known: ${Object.keys(EASINGS).join(', ')})`);
    }
  } else if (!isBezier(recipe.easing)) {
    errors.push('easing must be a known name or [x1, y1, x2, y2] with x1, x2 in [0, 1]');
  }

  if (!TRIGGERS.includes(recipe.trigger)) {
    errors.push(`trigger must be one of: ${TRIGGERS.join(', ')}`);
  }
  if (!['transition', 'keyframes'].includes(recipe.kind)) {
    errors.push('kind must be "transition" or "keyframes"');
  }

  if (!Array.isArray(recipe.properties) || recipe.properties.length === 0) {
    errors.push('properties must be a non-empty array of CSS property names');
  } else {
    for (const prop of recipe.properties) {
      if (!KNOWN_PROPERTIES.has(prop)) errors.push(`unknown CSS property "${prop}" in properties`);
    }
  }

  if (recipe.kind === 'transition') {
    checkProps(recipe.from, 'from', errors, warnings);
    checkProps(recipe.to, 'to', errors, warnings);
    if (recipe.from && recipe.to && Array.isArray(recipe.properties)) {
      for (const prop of recipe.properties) {
        if (!(prop in recipe.from) && !(prop in recipe.to)) {
          warnings.push(`property "${prop}" is listed but appears in neither from nor to`);
        }
      }
    }
  }

  if (recipe.kind === 'keyframes') {
    if (!Array.isArray(recipe.stops) || recipe.stops.length < 2) {
      errors.push('keyframes recipes need at least two stops');
    } else {
      for (const [i, stop] of recipe.stops.entries()) {
        if (!stop || typeof stop.offset !== 'string' ||
            !(/^\d+(\.\d+)?%$/.test(stop.offset) || stop.offset === 'from' || stop.offset === 'to')) {
          errors.push(`stops[${i}].offset must be a percentage, "from" or "to"`);
        }
        checkProps(stop && stop.props, `stops[${i}].props`, errors, warnings);
      }
    }
  }

  if (recipe.extra) checkProps(recipe.extra, 'extra', errors, warnings);
  if (recipe.hostExtra) checkProps(recipe.hostExtra, 'hostExtra', errors, warnings);
  if (recipe.pseudo && !/^::(before|after)$/.test(recipe.pseudo)) {
    errors.push('pseudo must be "::before" or "::after"');
  }
  if (recipe.delayStep !== undefined &&
      (typeof recipe.delayStep !== 'number' || recipe.delayStep < 0 || recipe.delayStep > 500)) {
    errors.push('delayStep must be a number of milliseconds between 0 and 500');
  }

  // Reduced motion is not optional: every recipe must say what
  // happens for users who ask the OS for less movement.
  if (!recipe.reduced || typeof recipe.reduced !== 'object') {
    errors.push('reduced is required: every recipe must define prefers-reduced-motion handling');
  } else {
    if (!REDUCED_STRATEGIES.includes(recipe.reduced.strategy)) {
      errors.push(`reduced.strategy must be one of: ${REDUCED_STRATEGIES.join(', ')}`);
    }
    if (recipe.reduced.strategy === 'fade' &&
        recipe.reduced.duration !== undefined &&
        (typeof recipe.reduced.duration !== 'number' || recipe.reduced.duration <= 0)) {
      errors.push('reduced.duration must be a positive number of milliseconds');
    }
    if (recipe.reduced.strategy === 'fade' && recipe.kind === 'keyframes') {
      warnings.push('reduced strategy "fade" on a keyframes recipe falls back to "static" in generated CSS');
    }
  }

  return { valid: errors.length === 0, errors, warnings };
}

module.exports = { validateRecipe, KNOWN_PROPERTIES };
