'use strict';

const { getRecipe } = require('./recipes');
const { resolveEasing, bezierCss } = require('./easing');
const { validateRecipe } = require('./validate');

// CSS generation. Three output formats share one recipe model:
//   plain    - self-contained classes, durations/easings inlined
//   vars     - same classes, but timing read from CSS variables
//              declared in a :root theme block you can override
//   tailwind - utility-class strings (arbitrary values) plus notes;
//              Tailwind has no reduced-motion shorthand for custom
//              keyframes, so the notes say where motion-reduce: fits
// Every format that emits CSS includes a prefers-reduced-motion
// block per recipe. That is a hard rule of this toolkit.

function className(recipe) {
  return `tr8-${recipe.id}`;
}

function decls(props, indent = '  ') {
  return Object.entries(props || {})
    .map(([prop, value]) => `${indent}${prop}: ${value};`)
    .join('\n');
}

function activeSelector(recipe, cls) {
  const pseudo = recipe.pseudo || '';
  switch (recipe.trigger) {
    case 'hover': return `.${cls}:hover${pseudo}, .${cls}:focus-visible${pseudo}`;
    case 'active': return `.${cls}:active${pseudo}`;
    default: return `.${cls}.is-active${pseudo}`;
  }
}

function timing(recipe, format) {
  const { bezier } = resolveEasing(recipe.easing);
  if (format === 'vars') {
    return {
      duration: `var(--tr8-duration-${recipe.id}, ${recipe.duration}ms)`,
      easing: `var(--tr8-ease-${recipe.id}, ${bezierCss(bezier)})`,
    };
  }
  return { duration: `${recipe.duration}ms`, easing: bezierCss(bezier) };
}

function reducedBlock(recipe, cls) {
  const pseudo = recipe.pseudo || '';
  const base = `.${cls}${pseudo}`;
  const active = activeSelector(recipe, cls);
  const { strategy, duration } = recipe.reduced;
  const lines = ['@media (prefers-reduced-motion: reduce) {'];

  if (recipe.kind === 'keyframes' || strategy === 'static') {
    // No animation at all; settle on the final keyframe / end state.
    const endProps = recipe.kind === 'keyframes'
      ? recipe.stops[recipe.stops.length - 1].props
      : recipe.to;
    lines.push(`  ${base} {`);
    lines.push('    animation: none;');
    lines.push('    transition: none;');
    if (endProps) lines.push(decls(endProps, '    '));
    lines.push('  }');
  } else if (strategy === 'fade') {
    // Movement is removed; only a short opacity fade remains. The
    // end-state transform is applied immediately so layout is final.
    const fadeMs = duration || 120;
    lines.push(`  ${base} {`);
    lines.push(`    transition: opacity ${fadeMs}ms linear;`);
    lines.push('    transition-delay: 0ms;');
    if (recipe.to && recipe.to.transform) lines.push(`    transform: ${recipe.to.transform};`);
    if (recipe.to && recipe.to.filter) lines.push(`    filter: ${recipe.to.filter};`);
    lines.push('  }');
    lines.push(`  ${active} {`);
    if (recipe.to && recipe.to.opacity !== undefined) lines.push(`    opacity: ${recipe.to.opacity};`);
    if (recipe.to && recipe.to.visibility) lines.push(`    visibility: ${recipe.to.visibility};`);
    lines.push('  }');
  } else {
    // instant: state change still happens, movement does not.
    lines.push(`  ${base} {`);
    lines.push('    transition-duration: 0.01ms;');
    lines.push('    transition-delay: 0ms;');
    lines.push('  }');
  }
  lines.push('}');
  return lines.join('\n');
}

function recipeCss(recipe, format = 'plain') {
  const check = validateRecipe(recipe);
  if (!check.valid) {
    throw new Error(`invalid recipe "${recipe && recipe.id}": ${check.errors.join('; ')}`);
  }
  const cls = className(recipe);
  const pseudo = recipe.pseudo || '';
  const { duration, easing } = timing(recipe, format);
  const out = [`/* ${recipe.name} (${recipe.id}) - ${recipe.description} */`];

  if (recipe.hostExtra) {
    out.push(`.${cls} {\n${decls(recipe.hostExtra)}\n}`);
  }

  if (recipe.kind === 'keyframes') {
    const stops = recipe.stops
      .map((stop) => `  ${stop.offset} {\n${decls(stop.props, '    ')}\n  }`)
      .join('\n');
    out.push(`@keyframes ${cls} {\n${stops}\n}`);
    const body = [];
    if (recipe.extra) body.push(decls(recipe.extra));
    const iteration = recipe.iteration || '1';
    const fill = iteration === 'infinite' ? '' : ' both';
    body.push(`  animation: ${cls} ${duration} ${easing} ${iteration}${fill};`);
    out.push(`.${cls}${pseudo} {\n${body.join('\n')}\n}`);
  } else {
    const transitions = recipe.properties
      .map((prop) => `${prop} ${duration} ${easing}`)
      .join(', ');
    const body = [];
    if (recipe.extra) body.push(decls(recipe.extra));
    body.push(decls(recipe.from));
    body.push(`  transition: ${transitions};`);
    if (recipe.delayStep) {
      body.push(`  transition-delay: calc(var(--i, 0) * ${recipe.delayStep}ms);`);
    }
    out.push(`.${cls}${pseudo} {\n${body.filter(Boolean).join('\n')}\n}`);
    out.push(`${activeSelector(recipe, cls)} {\n${decls(recipe.to)}\n}`);
  }

  out.push(reducedBlock(recipe, cls));
  return out.join('\n');
}

function resolveRecipes(ids) {
  if (!ids || ids.length === 0) {
    const { RECIPES } = require('./recipes');
    return RECIPES.slice();
  }
  return ids.map((id) => (typeof id === 'string' ? getRecipe(id) : id));
}

function generateCss(ids, format = 'plain') {
  const recipes = resolveRecipes(ids);
  if (format === 'tailwind') return tailwindNotes(recipes);
  if (!['plain', 'vars'].includes(format)) {
    throw new Error('format must be "plain", "vars" or "tailwind"');
  }
  const header = '/* Generated by TR-8. Toggle .is-active for class-triggered recipes. */';
  const parts = [header];
  if (format === 'vars') {
    const vars = recipes.map((r) => {
      const { bezier } = resolveEasing(r.easing);
      return `  --tr8-duration-${r.id}: ${r.duration}ms;\n  --tr8-ease-${r.id}: ${bezierCss(bezier)};`;
    });
    parts.push(`:root {\n${vars.join('\n')}\n}`);
  }
  for (const recipe of recipes) parts.push(recipeCss(recipe, format));
  return `${parts.join('\n\n')}\n`;
}

// Tailwind arbitrary values cannot contain spaces; commas are fine
// inside cubic-bezier(...). Spaces in values become underscores.
function twValue(value) {
  return String(value).replace(/\s+/g, '_');
}

function tailwindNotes(recipes) {
  const lines = [
    '/* TR-8 Tailwind notes.',
    '   Class strings use arbitrary values, so they work with a stock',
    '   Tailwind setup. Add motion-reduce:transition-none (and',
    '   motion-reduce:animate-none for keyframes) to honour',
    '   prefers-reduced-motion; plain/vars output does this for you. */',
    '',
  ];
  for (const recipe of recipes) {
    const { bezier } = resolveEasing(recipe.easing);
    lines.push(`/* ${recipe.name} (${recipe.id}) - ${recipe.description} */`);
    if (recipe.kind === 'keyframes') {
      lines.push(`/* keyframes cannot be expressed as utilities; paste the @keyframes ${className(recipe)} block from plain output into your CSS, then use: */`);
      lines.push(`animate-[${className(recipe)}_${recipe.duration}ms_${twValue(bezierCss(bezier))}_${recipe.iteration || '1'}] motion-reduce:animate-none`);
    } else {
      const props = recipe.properties.join(',');
      const state = recipe.trigger === 'hover' ? 'hover:' : recipe.trigger === 'active' ? 'active:' : '';
      const fromClasses = Object.entries(recipe.from)
        .map(([prop, value]) => `[${prop}:${twValue(value)}]`)
        .join(' ');
      const toClasses = Object.entries(recipe.to)
        .map(([prop, value]) => `${state}[${prop}:${twValue(value)}]`)
        .join(' ');
      const delay = recipe.delayStep ? ` [transition-delay:calc(var(--i,0)*${recipe.delayStep}ms)]` : '';
      lines.push(
        `transition-[${props}] duration-[${recipe.duration}ms] ease-[${twValue(bezierCss(bezier))}]${delay} ${fromClasses} ${toClasses} motion-reduce:transition-none`,
      );
      if (recipe.trigger === 'class') {
        lines.push('/* class-triggered: swap the arbitrary from/to classes when your state changes, or use the plain CSS output with .is-active */');
      }
    }
    lines.push('');
  }
  return `${lines.join('\n')}\n`;
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// A single self-contained HTML file demonstrating the chosen recipes:
// inline CSS from the plain generator, one card per recipe, a toggle
// button for class-triggered recipes. No external requests.
function generateDemoHtml(ids, title = 'TR-8 transition demo') {
  const recipes = resolveRecipes(ids);
  const css = generateCss(recipes.map((r) => r.id), 'plain');
  const cards = recipes.map((recipe) => {
    const cls = className(recipe);
    const needsButton = recipe.trigger === 'class' || recipe.kind === 'keyframes';
    const hint = recipe.trigger === 'hover'
      ? 'Hover or focus the sample.'
      : recipe.trigger === 'active'
        ? 'Press and hold the sample.'
        : 'Use the toggle button.';
    const sampleStyle = recipe.id === 'progress-fill' ? ' style="--value:0.72"' : '';
    const stagger = recipe.delayStep
      ? [0, 1, 2, 3].map((i) => `<div class="sample ${cls}" style="--i:${i}">Item ${i + 1}</div>`).join('')
      : `<div class="sample ${cls}"${sampleStyle} tabindex="0">${escapeHtml(recipe.name)}</div>`;
    return [
      '<section class="card">',
      `  <h2>${escapeHtml(recipe.name)}</h2>`,
      `  <p>${escapeHtml(recipe.description)}</p>`,
      `  <p class="meta">${recipe.duration}ms &middot; ${escapeHtml(String(recipe.easing))} &middot; ${hint}</p>`,
      `  <div class="stage">${stagger}</div>`,
      needsButton ? '  <button type="button" class="toggle">Toggle .is-active</button>' : '',
      '</section>',
    ].join('\n');
  });

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>
  body { font-family: system-ui, sans-serif; margin: 2rem; background: #f8fafc; color: #0f172a; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 1rem; }
  .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 1rem; }
  .card h2 { font-size: 1rem; margin: 0 0 0.25rem; }
  .card p { margin: 0.25rem 0; font-size: 0.875rem; color: #475569; }
  .meta { font-size: 0.75rem; }
  .stage { min-height: 72px; display: grid; place-items: center; gap: 0.5rem; padding: 0.75rem; background: #f1f5f9; border-radius: 8px; overflow: hidden; }
  .sample { background: #2563eb; color: #fff; padding: 0.75rem 1.25rem; border-radius: 8px; text-align: center; min-width: 120px; }
  .toggle { margin-top: 0.75rem; padding: 0.4rem 0.8rem; border-radius: 6px; border: 1px solid #cbd5e1; background: #fff; cursor: pointer; }
${css}
</style>
</head>
<body>
<h1>${escapeHtml(title)}</h1>
<p>Generated by TR-8. Every recipe includes a prefers-reduced-motion fallback.</p>
<div class="grid">
${cards.join('\n')}
</div>
<script>
  document.querySelectorAll('.card').forEach(function (card) {
    var button = card.querySelector('.toggle');
    if (!button) return;
    button.addEventListener('click', function () {
      card.querySelectorAll('.sample').forEach(function (el) {
        el.classList.toggle('is-active');
        // Restart keyframe animations so shake/shimmer replay.
        if (el.classList.contains('is-active')) {
          el.style.animation = 'none';
          void el.offsetWidth;
          el.style.animation = '';
        }
      });
    });
  });
</script>
</body>
</html>
`;
}

module.exports = { generateCss, generateDemoHtml, recipeCss, className };
