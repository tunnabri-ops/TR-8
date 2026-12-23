'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const {
  RECIPES, listRecipes, getRecipe, cubicBezier, sampleEasing,
  easingSvgPath, generateCss, generateDemoHtml, validateRecipe,
  recommendTiming,
} = require('../src/index');
const { createServer } = require('../src/server');
const { handleMessage } = require('../src/mcp');

test('catalogue has at least 20 recipes with unique ids', () => {
  assert.ok(RECIPES.length >= 20, `got ${RECIPES.length}`);
  assert.equal(new Set(RECIPES.map((r) => r.id)).size, RECIPES.length);
});

test('every built-in recipe passes its own validator', () => {
  for (const recipe of RECIPES) {
    const result = validateRecipe(recipe);
    assert.deepEqual(result.errors, [], `${recipe.id}: ${result.errors.join('; ')}`);
    assert.equal(result.valid, true, recipe.id);
  }
});

test('listRecipes filters by category and getRecipe throws on unknown id', () => {
  assert.ok(listRecipes('feedback').every((r) => r.category === 'feedback'));
  assert.ok(listRecipes('feedback').length >= 4);
  assert.equal(getRecipe('fade-in').name, 'Fade In');
  assert.throws(() => getRecipe('nope'), /unknown recipe/);
});

test('cubicBezier hits exact endpoints', () => {
  const fn = cubicBezier(0.22, 1, 0.36, 1);
  assert.equal(fn(0), 0);
  assert.equal(fn(1), 1);
  assert.equal(fn(-0.5), 0);
  assert.equal(fn(1.5), 1);
});

test('linear easing is the identity', () => {
  const fn = cubicBezier(0, 0, 1, 1);
  for (const x of [0.1, 0.25, 0.5, 0.9]) {
    assert.ok(Math.abs(fn(x) - x) < 1e-4, `x=${x} y=${fn(x)}`);
  }
});

test('ease-out is ahead of linear at the midpoint and monotonic', () => {
  const { points } = sampleEasing('ease-out', 21);
  assert.equal(points[0].y, 0);
  assert.equal(points[points.length - 1].y, 1);
  const mid = points[10];
  assert.equal(mid.x, 0.5);
  assert.ok(mid.y > 0.6, `mid y=${mid.y}`);
  for (let i = 1; i < points.length; i += 1) {
    assert.ok(points[i].y >= points[i - 1].y, `not monotonic at ${i}`);
  }
});

test('ease-in lags behind linear at the midpoint', () => {
  const { points } = sampleEasing('ease-in', 11);
  assert.ok(points[5].y < 0.4, `mid y=${points[5].y}`);
});

test('out-back overshoots above 1 before settling', () => {
  const { points } = sampleEasing('out-back', 41);
  assert.ok(Math.max(...points.map((p) => p.y)) > 1);
  assert.equal(points[points.length - 1].y, 1);
});

test('cubicBezier rejects out-of-range control x values', () => {
  assert.throws(() => cubicBezier(-0.2, 0, 1, 1), /\[0, 1\]/);
  assert.throws(() => sampleEasing('no-such-easing'), /unknown easing/);
  assert.throws(() => sampleEasing('ease', 1), /sample count/);
});

test('easingSvgPath uses the true control points with flipped y', () => {
  assert.equal(easingSvgPath('linear', 100, 100), 'M 0 100 C 0 100, 100 0, 100 0');
  assert.match(easingSvgPath('ease-out', 160, 160), /^M 0 160 C /);
});

test('plain CSS for one recipe has class, toggle state and reduced-motion block', () => {
  const css = generateCss(['slide-up']);
  assert.match(css, /\.tr8-slide-up \{/);
  assert.match(css, /\.tr8-slide-up\.is-active \{/);
  assert.match(css, /transition: opacity 320ms cubic-bezier\(/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
});

test('every recipe in full plain output has its own reduced-motion block', () => {
  const css = generateCss();
  const blocks = css.match(/@media \(prefers-reduced-motion: reduce\)/g) || [];
  assert.equal(blocks.length, RECIPES.length);
});

test('vars format declares a :root theme and references the variables', () => {
  const css = generateCss(['fade-in', 'modal-pop'], 'vars');
  assert.match(css, /:root \{/);
  assert.match(css, /--tr8-duration-fade-in: 240ms;/);
  assert.match(css, /var\(--tr8-ease-modal-pop,/);
  assert.match(css, /prefers-reduced-motion/);
});

test('tailwind format emits arbitrary values and motion-reduce guidance', () => {
  const css = generateCss(['card-lift'], 'tailwind');
  assert.match(css, /transition-\[transform,box-shadow\]/);
  assert.match(css, /duration-\[200ms\]/);
  assert.match(css, /ease-\[cubic-bezier\(/);
  assert.match(css, /hover:\[transform:translateY\(-4px\)\]/);
  assert.match(css, /motion-reduce:transition-none/);
});

test('keyframes recipes emit @keyframes and disable animation when reduced', () => {
  const css = generateCss(['shake-error', 'skeleton-shimmer']);
  assert.match(css, /@keyframes tr8-shake-error/);
  assert.match(css, /animation: tr8-skeleton-shimmer 1400ms .* infinite/);
  assert.match(css, /animation: none;/);
});

test('hover and press recipes use the right pseudo-classes', () => {
  assert.match(generateCss(['tooltip']), /\.tr8-tooltip:hover, \.tr8-tooltip:focus-visible/);
  assert.match(generateCss(['button-press']), /\.tr8-button-press:active/);
  assert.match(generateCss(['underline-grow']), /\.tr8-underline-grow::after/);
});

test('stagger recipe emits a per-item transition delay', () => {
  assert.match(generateCss(['stagger-list']), /transition-delay: calc\(var\(--i, 0\) \* 45ms\)/);
});

test('validator flags missing reduced-motion handling', () => {
  const bad = { ...getRecipe('fade-in') };
  delete bad.reduced;
  const result = validateRecipe(bad);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => /reduced is required/.test(e)));
});

test('validator flags unknown properties, bad easing and bad duration', () => {
  const result = validateRecipe({
    id: 'x-test', name: 'X', category: 'entrance', duration: -5,
    easing: 'wobble', trigger: 'class', kind: 'transition',
    properties: ['opacity', 'colour'],
    from: { opacity: '0', colour: 'red' }, to: { opacity: '1' },
    reduced: { strategy: 'fade' },
  });
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => /unknown CSS property "colour"/.test(e)));
  assert.ok(result.errors.some((e) => /unknown easing/.test(e)));
  assert.ok(result.errors.some((e) => /duration/.test(e)));
});

test('validator warns on layout-property animation and unknown keys', () => {
  const result = validateRecipe({
    id: 'grow-width', name: 'Grow', category: 'layout', description: 'x',
    duration: 300, easing: 'ease-out', trigger: 'class', kind: 'transition',
    properties: ['width'], from: { width: '0' }, to: { width: '100px' },
    reduced: { strategy: 'instant' }, surprise: true,
  });
  assert.equal(result.valid, true);
  assert.ok(result.warnings.some((w) => /forces layout/.test(w)));
  assert.ok(result.warnings.some((w) => /unknown top-level key "surprise"/.test(w)));
});

test('example files: custom recipe is valid, invalid example is not', () => {
  const dir = path.join(__dirname, '..', 'examples');
  const good = JSON.parse(fs.readFileSync(path.join(dir, 'custom-recipe.json'), 'utf8'));
  const bad = JSON.parse(fs.readFileSync(path.join(dir, 'invalid-recipe.json'), 'utf8'));
  assert.equal(validateRecipe(good).valid, true);
  assert.equal(validateRecipe(bad).valid, false);
});

test('generateCss refuses an invalid custom recipe object', () => {
  assert.throws(() => generateCss([{ id: 'broken' }]), /invalid recipe/);
  assert.throws(() => generateCss(['fade-in'], 'scss'), /format must be/);
});

test('demo HTML is standalone and contains cards plus reduced-motion CSS', () => {
  const html = generateDemoHtml(['fade-in', 'shake-error']);
  assert.match(html, /<!doctype html>/i);
  assert.match(html, /tr8-fade-in/);
  assert.match(html, /prefers-reduced-motion/);
  assert.doesNotMatch(html, /https?:\/\//);
});

test('recommendTiming grows with distance and stays in bounds', () => {
  const near = recommendTiming({ distancePx: 8, elementSizePx: 40, kind: 'feedback' });
  const far = recommendTiming({ distancePx: 600, elementSizePx: 480, kind: 'entrance' });
  assert.ok(far.duration > near.duration);
  assert.ok(near.duration >= 120 && far.duration <= 600);
  assert.equal(far.easing, 'out-quart');
  assert.ok(far.rationale.length >= 4);
});

test('recommendTiming picks easing by kind and validates input', () => {
  assert.equal(recommendTiming({ kind: 'exit' }).easing, 'in-cubic');
  assert.equal(recommendTiming({ kind: 'move' }).easing, 'in-out-cubic');
  assert.throws(() => recommendTiming({ distancePx: -1 }), /non-negative/);
  assert.throws(() => recommendTiming({ kind: 'spin' }), /kind must be/);
});

test('MCP handler lists tools and answers a generate_css call', () => {
  const init = handleMessage({ jsonrpc: '2.0', id: 1, method: 'initialize' });
  assert.equal(init.result.serverInfo.name, 'tr8');
  const list = handleMessage({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
  assert.ok(list.result.tools.some((t) => t.name === 'generate_css'));
  const call = handleMessage({
    jsonrpc: '2.0', id: 3, method: 'tools/call',
    params: { name: 'generate_css', arguments: { ids: ['fade-in'] } },
  });
  const payload = JSON.parse(call.result.content[0].text);
  assert.match(payload.css, /prefers-reduced-motion/);
  const bad = handleMessage({
    jsonrpc: '2.0', id: 4, method: 'tools/call',
    params: { name: 'get_recipe', arguments: { id: 'nope' } },
  });
  assert.equal(bad.result.isError, true);
});

test('studio server serves recipes, CSS generation and validation', async () => {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const health = await (await fetch(`${base}/health`)).json();
    assert.equal(health.ok, true);

    const recipes = await (await fetch(`${base}/api/recipes?category=overlay`)).json();
    assert.ok(recipes.recipes.length >= 3);
    assert.ok(recipes.recipes.every((r) => r.category === 'overlay'));

    const cssRes = await fetch(`${base}/api/css`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: ['modal-pop'], format: 'vars' }),
    });
    const css = await cssRes.json();
    assert.match(css.css, /--tr8-duration-modal-pop/);

    const easing = await (await fetch(`${base}/api/easing?name=ease-out&samples=5`)).json();
    assert.equal(easing.points.length, 5);
    assert.match(easing.svg, /<svg/);

    const rec = await (await fetch(`${base}/api/recommend?distance=200&size=300&kind=entrance`)).json();
    assert.ok(rec.duration > 200);

    const invalid = await fetch(`${base}/api/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ recipe: { id: 'x' } }),
    });
    assert.equal(invalid.status, 422);

    const home = await (await fetch(`${base}/`)).text();
    assert.match(home, /TR-8 Studio/);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
