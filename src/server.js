'use strict';

// Local studio server. Binds to 127.0.0.1 only; it is a preview and
// copy-paste tool for your own machine, not a hosted service.

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const {
  listRecipes, getRecipe, generateCss, generateDemoHtml,
  validateRecipe, sampleEasing, easingSvg, recommendTiming, EASINGS,
} = require('./index');

function send(res, status, body, type = 'application/json') {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(body);
}

function sendJson(res, status, value) {
  send(res, status, JSON.stringify(value));
}

function readJson(req, res, onOk) {
  let body = '';
  req.on('data', (chunk) => {
    body += chunk;
    if (body.length > 1024 * 1024) req.destroy();
  });
  req.on('end', () => {
    try {
      onOk(body ? JSON.parse(body) : {});
    } catch {
      sendJson(res, 400, { ok: false, error: 'body must be JSON' });
    }
  });
}

function createServer() {
  return http.createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    const route = url.pathname;

    try {
      if (req.method === 'GET' && (route === '/' || route === '/index.html')) {
        const file = path.join(__dirname, '..', 'public', 'index.html');
        return send(res, 200, fs.readFileSync(file, 'utf8'), 'text/html; charset=utf-8');
      }
      if (req.method === 'GET' && route === '/health') {
        return sendJson(res, 200, { ok: true, service: 'tr8' });
      }
      if (req.method === 'GET' && route === '/api/recipes') {
        const category = url.searchParams.get('category') || undefined;
        return sendJson(res, 200, { ok: true, recipes: listRecipes(category) });
      }
      if (req.method === 'GET' && route.startsWith('/api/recipes/')) {
        const id = decodeURIComponent(route.slice('/api/recipes/'.length));
        return sendJson(res, 200, { ok: true, recipe: getRecipe(id) });
      }
      if (req.method === 'GET' && route === '/api/easings') {
        return sendJson(res, 200, { ok: true, easings: EASINGS });
      }
      if (req.method === 'GET' && route === '/api/easing') {
        const name = url.searchParams.get('name') || 'ease-out';
        const samples = Number(url.searchParams.get('samples') || 11);
        const result = sampleEasing(name, samples);
        return sendJson(res, 200, { ok: true, ...result, svg: easingSvg(name) });
      }
      if (req.method === 'GET' && route === '/api/recommend') {
        const result = recommendTiming({
          distancePx: Number(url.searchParams.get('distance') || 0),
          elementSizePx: Number(url.searchParams.get('size') || 0),
          kind: url.searchParams.get('kind') || 'entrance',
        });
        return sendJson(res, 200, { ok: true, ...result });
      }
      if (req.method === 'GET' && route === '/api/demo') {
        const ids = (url.searchParams.get('ids') || '').split(',').filter(Boolean);
        return send(res, 200, generateDemoHtml(ids.length ? ids : undefined),
          'text/html; charset=utf-8');
      }
      if (req.method === 'POST' && route === '/api/css') {
        return readJson(req, res, (input) => {
          try {
            const css = generateCss(input.ids, input.format || 'plain');
            sendJson(res, 200, { ok: true, css });
          } catch (err) {
            sendJson(res, 400, { ok: false, error: err.message });
          }
        });
      }
      if (req.method === 'POST' && route === '/api/validate') {
        return readJson(req, res, (input) => {
          const result = validateRecipe(input.recipe || input);
          sendJson(res, result.valid ? 200 : 422, { ok: result.valid, ...result });
        });
      }
      return sendJson(res, 404, { ok: false, error: 'not found' });
    } catch (err) {
      return sendJson(res, 400, { ok: false, error: err.message });
    }
  });
}

function serve(port = 4178) {
  const server = createServer();
  server.listen(port, '127.0.0.1', () => {
    process.stdout.write(`TR-8 studio at http://127.0.0.1:${port}/\n`);
  });
  return server;
}

module.exports = { createServer, serve };
