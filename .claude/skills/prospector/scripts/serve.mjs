#!/usr/bin/env node
// serve.mjs: look at built sites exactly as the hosting will serve them.
//   node scripts/serve.mjs [--port 4173]      then open http://localhost:4173/<slug>
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { WORK, SKILL_DIR, parseArgs } from './lib/common.mjs';

const port = Number(parseArgs().port || 4173);
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ico': 'image/x-icon' };
const roots = { sites: path.join(WORK, 'sites'), kit: path.join(SKILL_DIR, 'hosting', 'preview-kit') };

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  let p = decodeURIComponent(url.pathname);
  const send = async (file, status = 200) => {
    const body = await fs.readFile(file);
    res.writeHead(status, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'x-robots-tag': 'noindex, nofollow', 'cache-control': 'no-store' });
    res.end(body);
  };
  try {
    if (p.length > 1 && p.endsWith('/')) { res.writeHead(308, { location: p.slice(0, -1) }); return res.end(); }
    if (p.startsWith('/preview-kit/')) return await send(path.join(roots.kit, path.normalize(p.slice(13)).replace(/^(\.\.[/\\])+/, '')));
    const parts = p.split('/').filter(Boolean);
    if (!parts.length) throw new Error('no root');
    const file = parts.length === 1 ? path.join(roots.sites, parts[0], 'index.html') : path.join(roots.sites, ...parts);
    if (!file.startsWith(roots.sites + path.sep)) throw new Error('outside');
    await send(file);
  } catch {
    res.writeHead(404, { 'content-type': 'text/html; charset=utf-8' });
    res.end('<!doctype html><title>Not found</title><p>Nothing here.</p>');
  }
}).listen(port, () => console.error(`[prospector] serving ${roots.sites} on http://localhost:${port}`));
