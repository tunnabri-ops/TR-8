#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const {
  listRecipes, getRecipe, generateCss, generateDemoHtml,
  validateRecipe, sampleEasing, easingSvg, recommendTiming,
} = require('../src/index');
const { serve } = require('../src/server');
const { startMcp } = require('../src/mcp');

const HELP = `TR-8 - CSS transition recipe toolkit

Usage:
  tr8 list [--category <name>]        List built-in recipes
  tr8 show <id>                       Print one recipe as JSON
  tr8 css [id ...] [--format plain|vars|tailwind] [--out <file>]
                                      Generate copy-ready CSS (all recipes if no ids)
  tr8 demo [id ...] [--out <file>]    Generate a standalone HTML demo page
  tr8 validate <recipe.json>          Validate a recipe JSON file
  tr8 easing <name|x1,y1,x2,y2> [--samples <n>] [--svg]
                                      Sample an easing curve
  tr8 recommend --distance <px> [--size <px>] [--kind entrance|exit|move|feedback]
                                      Recommend duration + easing
  tr8 serve [--port <n>]              Local studio at http://127.0.0.1:4178/
  tr8 mcp                             MCP stdio server
  tr8 help                            This text
`;

function parseArgs(argv) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg.startsWith('--')) {
      const key = arg.slice(2);
      const next = argv[i + 1];
      if (next !== undefined && !next.startsWith('--')) {
        flags[key] = next;
        i += 1;
      } else {
        flags[key] = true;
      }
    } else {
      positional.push(arg);
    }
  }
  return { positional, flags };
}

function output(text, outFile) {
  if (outFile) {
    fs.writeFileSync(outFile, text);
    process.stdout.write(`wrote ${outFile} (${text.length} bytes)\n`);
  } else {
    process.stdout.write(text.endsWith('\n') ? text : `${text}\n`);
  }
}

function main(argv) {
  const [command, ...rest] = argv;
  const { positional, flags } = parseArgs(rest);

  switch (command) {
    case undefined:
    case 'help':
    case '--help':
    case '-h':
      process.stdout.write(HELP);
      return 0;

    case 'list': {
      const recipes = listRecipes(flags.category);
      if (recipes.length === 0) {
        process.stderr.write(`no recipes in category "${flags.category}"\n`);
        return 1;
      }
      for (const r of recipes) {
        process.stdout.write(
          `${r.id.padEnd(18)} ${r.category.padEnd(11)} ${String(r.duration).padStart(5)}ms  ${r.name}\n`,
        );
      }
      return 0;
    }

    case 'show': {
      if (!positional[0]) throw new Error('usage: tr8 show <id>');
      process.stdout.write(`${JSON.stringify(getRecipe(positional[0]), null, 2)}\n`);
      return 0;
    }

    case 'css': {
      const css = generateCss(positional.length ? positional : undefined, flags.format || 'plain');
      output(css, flags.out);
      return 0;
    }

    case 'demo': {
      const html = generateDemoHtml(positional.length ? positional : undefined);
      output(html, flags.out);
      return 0;
    }

    case 'validate': {
      if (!positional[0]) throw new Error('usage: tr8 validate <recipe.json>');
      const data = JSON.parse(fs.readFileSync(positional[0], 'utf8'));
      const recipes = Array.isArray(data) ? data : [data];
      let allValid = true;
      for (const recipe of recipes) {
        const result = validateRecipe(recipe);
        const label = (recipe && recipe.id) || '(no id)';
        if (result.valid) {
          process.stdout.write(`${label}: valid\n`);
        } else {
          allValid = false;
          process.stdout.write(`${label}: INVALID\n`);
          for (const e of result.errors) process.stdout.write(`  error: ${e}\n`);
        }
        for (const w of result.warnings) process.stdout.write(`  warning: ${w}\n`);
      }
      return allValid ? 0 : 1;
    }

    case 'easing': {
      if (!positional[0]) throw new Error('usage: tr8 easing <name|x1,y1,x2,y2>');
      const spec = positional[0].includes(',')
        ? positional[0].split(',').map(Number)
        : positional[0];
      if (flags.svg) {
        process.stdout.write(`${easingSvg(spec)}\n`);
        return 0;
      }
      const result = sampleEasing(spec, flags.samples ? Number(flags.samples) : 11);
      process.stdout.write(`${result.css}\n`);
      for (const p of result.points) {
        process.stdout.write(`  x=${p.x.toFixed(2)}  y=${p.y.toFixed(4)}\n`);
      }
      return 0;
    }

    case 'recommend': {
      const result = recommendTiming({
        distancePx: Number(flags.distance || 0),
        elementSizePx: Number(flags.size || 0),
        kind: flags.kind || 'entrance',
      });
      process.stdout.write(`${result.duration}ms ${result.css} (${result.easing})\n`);
      for (const line of result.rationale) process.stdout.write(`  ${line}\n`);
      return 0;
    }

    case 'serve':
      serve(flags.port ? Number(flags.port) : 4178);
      return 0;

    case 'mcp':
      startMcp();
      return 0;

    default:
      process.stderr.write(`unknown command: ${command}\n\n${HELP}`);
      return 1;
  }
}

if (require.main === module) {
  // Piping into `head` etc. should end quietly, not crash with EPIPE.
  process.stdout.on('error', (err) => {
    if (err.code === 'EPIPE') process.exit(0);
    throw err;
  });
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (err) {
    process.stderr.write(`error: ${err.message}\n`);
    process.exitCode = 1;
  }
}

module.exports = { main };
