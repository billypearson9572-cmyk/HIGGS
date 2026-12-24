#!/usr/bin/env node
// bundle.mjs: one built site -> one self-contained HTML file that opens anywhere, offline.
//
//   node scripts/bundle.mjs <slug> [--out <file>]
//
// For showing a site to Billy before it is online, or attaching it to a message. Styles, scripts,
// fonts and pictures are folded into the page. It is the preview build, banner and all.
import fs from 'node:fs/promises';
import path from 'node:path';
import { WORK, SKILL_DIR, parseArgs, exists } from './lib/common.mjs';

const args = parseArgs();
const slug = args._?.[0] || args.slug;
if (!slug) { console.log('Usage: node scripts/bundle.mjs <slug> [--out <file>]'); process.exit(2); }
const site = path.join(WORK, 'sites', slug);
if (!(await exists(path.join(site, 'index.html')))) { console.error(`No built site at ${site}. Run build.mjs first.`); process.exit(1); }
const MIME = { '.css': 'text/css', '.js': 'text/javascript', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.gif': 'image/gif' };
const local = (u) => {
  const clean = u.split(/[?#]/)[0];
  if (clean.startsWith(`/${slug}/`)) return path.join(site, clean.slice(slug.length + 2));
  if (clean.startsWith('/preview-kit/')) return path.join(SKILL_DIR, 'hosting', 'preview-kit', clean.slice('/preview-kit/'.length));
  return null;
};
const cache = new Map();
const dataUri = async (u) => {
  const f = local(u); if (!f) return u;
  if (!cache.has(f)) cache.set(f, fs.readFile(f).then((b) => `data:${MIME[path.extname(f).toLowerCase()] || 'application/octet-stream'};base64,${b.toString('base64')}`, () => null));
  return (await cache.get(f)) || u;
};
const text = async (u) => { const f = local(u); return f ? fs.readFile(f, 'utf8').catch(() => '') : ''; };
const replaceAsync = async (s, re, fn) => { const jobs = []; s.replace(re, (...m) => { jobs.push(fn(...m)); return ''; }); const out = await Promise.all(jobs); return s.replace(re, () => out.shift()); };
const REF = new RegExp(`(?:/${slug}/assets|/preview-kit)/[^"'\\s)<>,]+`, 'g');

let html = await fs.readFile(path.join(site, 'index.html'), 'utf8');
html = html.replace(/<link[^>]+rel=["']preload["'][^>]*>\s*/gi, '').replace(/\s(?:srcset|imagesrcset|sizes)=("[^"]*"|'[^']*')/gi, '');
html = await replaceAsync(html, /<link[^>]+rel=["']stylesheet["'][^>]*href=["']([^"']+)["'][^>]*>/gi, async (m, href) => {
  const css = await text(href); if (!css) return m;
  return `<style>${await replaceAsync(css, REF, (u) => dataUri(u))}</style>`;
});
html = await replaceAsync(html, /<script([^>]*)\ssrc=["']([^"']+)["']([^>]*)><\/script>/gi, async (m, a, src, b) => {
  const js = await text(src); if (!js) return m;
  return `<script${a}${b}>${js.replace(/<\/script/gi, '<\\/script')}</script>`.replace(/\sdefer(?=[\s>])/g, '');
});
// Scripts were deferred: with the code inline they must still run after the page is read.
html = html.replace(/<script(?![^>]*type=["']application\/(?:json|ld\+json))([^>]*)>([\s\S]*?)<\/script>/gi, (m, a, code) => (code.trim() && !/DOMContentLoaded/.test(code.slice(0, 80)) ? `<script${a}>document.addEventListener('DOMContentLoaded',function(){${code}\n});</script>` : m));
html = await replaceAsync(html, REF, (u) => dataUri(u));
const out = args.out ? path.resolve(String(args.out)) : path.join(WORK, 'bundles', `${slug}.html`);
await fs.mkdir(path.dirname(out), { recursive: true });
await fs.writeFile(out, html);
const left = (html.match(new RegExp(`["'(]/(?:${slug}|preview-kit)/[^"')]+`, 'g')) || []).slice(0, 5);
console.log(JSON.stringify({ out, kb: Math.round(Buffer.byteLength(html) / 1024), unresolved: left }));
