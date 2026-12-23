'use strict';

// Minimal MCP stdio server (JSON-RPC 2.0, newline-delimited) so an AI
// agent can browse recipes and generate CSS without shelling out.
// Read/generate only: nothing here writes files or touches the network.

const readline = require('node:readline');
const {
  listRecipes, getRecipe, generateCss, generateDemoHtml,
  validateRecipe, sampleEasing, easingSvgPath, recommendTiming,
} = require('./index');

const TOOLS = [
  {
    name: 'list_recipes',
    description: 'List built-in CSS transition recipes, optionally filtered by category.',
    inputSchema: {
      type: 'object',
      properties: { category: { type: 'string' } },
    },
  },
  {
    name: 'get_recipe',
    description: 'Get one recipe by id, as structured data.',
    inputSchema: {
      type: 'object',
      properties: { id: { type: 'string' } },
      required: ['id'],
    },
  },
  {
    name: 'generate_css',
    description: 'Generate copy-ready CSS for recipe ids. Format: plain, vars (CSS variables theme) or tailwind (utility-class notes). Always includes prefers-reduced-motion handling.',
    inputSchema: {
      type: 'object',
      properties: {
        ids: { type: 'array', items: { type: 'string' } },
        format: { type: 'string', enum: ['plain', 'vars', 'tailwind'] },
      },
    },
  },
  {
    name: 'generate_demo',
    description: 'Generate a standalone HTML demo page for the given recipe ids.',
    inputSchema: {
      type: 'object',
      properties: { ids: { type: 'array', items: { type: 'string' } } },
    },
  },
  {
    name: 'validate_recipe',
    description: 'Validate a user recipe object: unknown properties, bad easing/duration, and missing reduced-motion handling are flagged.',
    inputSchema: {
      type: 'object',
      properties: { recipe: { type: 'object' } },
      required: ['recipe'],
    },
  },
  {
    name: 'sample_easing',
    description: 'Sample a cubic-bezier easing curve (by name or [x1,y1,x2,y2]) and return points plus an SVG path.',
    inputSchema: {
      type: 'object',
      properties: {
        easing: {},
        samples: { type: 'integer' },
      },
      required: ['easing'],
    },
  },
  {
    name: 'recommend_timing',
    description: 'Recommend duration and easing from travel distance, element size and motion kind, with the heuristic stated.',
    inputSchema: {
      type: 'object',
      properties: {
        distancePx: { type: 'number' },
        elementSizePx: { type: 'number' },
        kind: { type: 'string', enum: ['entrance', 'exit', 'move', 'feedback'] },
      },
    },
  },
];

function callTool(name, args = {}) {
  switch (name) {
    case 'list_recipes':
      return { recipes: listRecipes(args.category) };
    case 'get_recipe':
      return { recipe: getRecipe(args.id) };
    case 'generate_css':
      return { css: generateCss(args.ids, args.format || 'plain') };
    case 'generate_demo':
      return { html: generateDemoHtml(args.ids) };
    case 'validate_recipe':
      return validateRecipe(args.recipe);
    case 'sample_easing': {
      const result = sampleEasing(args.easing, args.samples || 11);
      return { ...result, svgPath: easingSvgPath(args.easing) };
    }
    case 'recommend_timing':
      return recommendTiming(args);
    default:
      throw new Error(`unknown tool: ${name}`);
  }
}

function handleMessage(msg) {
  const { id, method, params } = msg;
  if (method === 'initialize') {
    return {
      jsonrpc: '2.0', id,
      result: {
        protocolVersion: '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: { name: 'tr8', version: '1.0.0' },
      },
    };
  }
  if (method === 'notifications/initialized') return null;
  if (method === 'tools/list') return { jsonrpc: '2.0', id, result: { tools: TOOLS } };
  if (method === 'tools/call') {
    try {
      const result = callTool(params.name, params.arguments || {});
      return {
        jsonrpc: '2.0', id,
        result: { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] },
      };
    } catch (err) {
      return {
        jsonrpc: '2.0', id,
        result: {
          content: [{ type: 'text', text: JSON.stringify({ ok: false, error: err.message }) }],
          isError: true,
        },
      };
    }
  }
  if (id === undefined) return null;
  return {
    jsonrpc: '2.0', id,
    error: { code: -32601, message: `method not found: ${method}` },
  };
}

function startMcp() {
  const rl = readline.createInterface({ input: process.stdin });
  rl.on('line', (line) => {
    if (!line.trim()) return;
    let msg;
    try {
      msg = JSON.parse(line);
    } catch {
      return;
    }
    const response = handleMessage(msg);
    if (response) process.stdout.write(`${JSON.stringify(response)}\n`);
  });
}

module.exports = { TOOLS, callTool, handleMessage, startMcp };
