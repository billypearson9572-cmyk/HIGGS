#!/usr/bin/env node
// build.mjs: turn one designed site into the folder that gets hosted.
//
//   node scripts/build.mjs <slug> [--live]
//
// There are no templates. Each site is designed for one business and lives in
//   $PROSPECTOR_WORK/leads/<slug>/design/
//     site.json    the facts the machinery needs (see below)
//     page.html    everything inside <body>: header to footer, written for this business
//     style.css    this site's own look
//     script.js    optional extras (the shared kit already covers the usual behaviour)
// and this script adds the parts that are the same everywhere: the <head>, self-hosted
// fonts, colour tokens, the shared kit, optimised pictures, the preview banner and the
// page data. Output: $PROSPECTOR_WORK/sites/<slug>/ (index.html, assets/, site.json).
//
// site.json
//   { "slug", "name", "title", "description",
//     "palette": { "brand": "#hex", "accent": "#hex"?, "paper": "white|warm|cool|#hex"? },
//     "fonts":   { "display": { "id", "weights", "italic"? }, "text": { ... }, "fallback"? },   (Fontsource ids)
//     "logo":    "raw/logo/logo.png"?,                 path inside the lead folder
//     "photos":  [{ "name": "p01", "file": "raw/photos/p01.jpg" }],
//     "og":      "p02"?,                               photo used when the link is shared
//     "data":    { "phone": {e164, display}, "whatsapp", "email", "hours", "chat", ... } }      goes into #vd-data
//
// Placeholders in page.html and style.css
//   {{base}}            /<slug>                (every local link starts with it)
//   {{img:p01}}         URL of the large file  {{img:p01:small}} the small one
//   {{img:p01:w}} {{img:p01:h}}                its pixel size
//   {{srcset:p01}}      a ready srcset value
//   {{logo}} {{logo:w}} {{logo:h}}
//
// --live builds the handover version: no banner, no noindex, no Voltara layer.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { WORK, SKILL_DIR, log, parseArgs, readJson, writeJson, exists } from './lib/common.mjs';
import { fontsForSite } from './fonts.mjs';

const pexec = promisify(execFile);
const args = parseArgs();
const slug = args._?.[0] || args.slug;
if (!slug || args.help) {
  console.log('Usage: node scripts/build.mjs <slug> [--live]');
  process.exit(slug ? 0 : 2);
}
const config = await readJson(path.join(SKILL_DIR, 'config.json'));
if (!/^[a-z0-9][a-z0-9-]{1,60}$/.test(slug) || (config.hosting?.reservedSlugs || []).includes(slug)) {
  console.error(`"${slug}" cannot be used as a slug: it is malformed or it is a page of the main site.`);
  process.exit(2);
}
const live = Boolean(args.live);
const lead = path.join(WORK, 'leads', slug);
const design = path.join(lead, 'design');
const out = path.join(WORK, live ? 'export' : 'sites', slug);
const base = live ? '' : `/${slug}`;
const site = await readJson(path.join(design, 'site.json'));
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const img = async (...a) => JSON.parse((await pexec('python3', ['-I', path.join(SKILL_DIR, 'scripts', 'img.py'), ...a], { maxBuffer: 4e6 })).stdout);
const inside = (rel) => {
  const p = path.resolve(lead, rel);
  if (!p.startsWith(lead + path.sep)) throw new Error(`"${rel}" points outside the lead folder.`);
  return p;
};

await fs.rm(out, { recursive: true, force: true });
await fs.mkdir(path.join(out, 'assets', 'img'), { recursive: true });
await fs.mkdir(path.join(out, 'assets', 'fonts'), { recursive: true });

// Pictures: two webp sizes each, never larger than the original.
const pics = {};
for (const p of site.photos || []) {
  if (!/^[a-z0-9-]+$/.test(p.name)) throw new Error(`Photo name "${p.name}" may hold only lower-case letters, digits and hyphens.`);
  const r = await img('photo', inside(p.file), path.join(out, 'assets', 'img'), p.name);
  const [big, small = r.files[0]] = r.files;
  pics[p.name] = { big, small };
}
let logo = null;
if (site.logo) {
  logo = await img('logo', inside(site.logo), path.join(out, 'assets', 'img'));
}
let og = null;
if (site.og && !pics[site.og]) { console.error(`site.json: "og" names a photo that is not in photos (${site.og}).`); process.exit(1); }
if (site.og && pics[site.og]) {
  const src = (site.photos || []).find((p) => p.name === site.og);
  await img('og', inside(src.file), path.join(out, 'assets', 'img', 'og.jpg'));
  og = `${base}/assets/img/og.jpg`;
}

const fonts = await fontsForSite(site.fonts, { outDir: path.join(out, 'assets', 'fonts'), prefix: `${base}/assets/fonts/` });
const pal = site.palette || {};
const tokens = await img('tokens', '--brand', pal.brand, ...(pal.accent ? ['--accent', pal.accent] : []), '--paper', pal.paper || 'white', ...(pal.exact ? ['--exact'] : []));

// A handover build drops everything that was only for the preview, the designer's own fragments included.
const fill = (text) =>
  (live ? text.replace(/<!--preview-only-->[\s\S]*?<!--\/preview-only-->\s*/g, '') : text)
    .replace(/\{\{base\}\}/g, base)
    .replace(/\{\{logo(?::(w|h))?\}\}/g, (_, k) => (!logo ? '' : k ? String(logo[k]) : `${base}/assets/img/${logo.file}`))
    .replace(/\{\{srcset:([a-z0-9-]+)\}\}/g, (_, n) => {
      const p = pics[n];
      if (!p) throw new Error(`page.html uses a picture called "${n}" that site.json does not list.`);
      return [...new Set([p.small, p.big])].map((f) => `${base}/assets/img/${f.file} ${f.w}w`).join(', ');
    })
    .replace(/\{\{img:([a-z0-9-]+)(?::(small|w|h))?\}\}/g, (_, n, k) => {
      const p = pics[n];
      if (!p) throw new Error(`page.html uses a picture called "${n}" that site.json does not list.`);
      if (k === 'w' || k === 'h') return String(p.big[k]);
      return `${base}/assets/img/${(k === 'small' ? p.small : p.big).file}`;
    });

const read = (f, fallback = '') => fs.readFile(path.join(design, f), 'utf8').catch(() => fallback);
const kitCss = await fs.readFile(path.join(SKILL_DIR, 'kit', 'base.css'), 'utf8');
const kitJs = await fs.readFile(path.join(SKILL_DIR, 'kit', 'site.js'), 'utf8');
const css = [fonts.css, tokens.css, fonts.vars.startsWith(':root') ? fonts.vars : `:root{${[].concat(fonts.vars).join(';')}}`, kitCss, fill(await read('style.css'))].join('\n');
await fs.writeFile(path.join(out, 'assets', 'site.css'), css);
await fs.writeFile(path.join(out, 'assets', 'site.js'), `${kitJs}\n${await read('script.js')}`);

const data = { v: 1, slug, business: site.name, preview: !live, tz: 'Europe/London', form: { provider: 'preview', key: '', to: '' }, pay: { links: [] }, chat: [], ...(site.data || {}) };
if (live) data.preview = false;
const json = JSON.stringify(data).replace(/</g, '\\u003c').replace(/-->/g, '--\\u003e');
const po = (html) => (live ? '' : `<!--preview-only-->${html}<!--/preview-only-->`);
const banner = po(`
<aside class="vd-banner" data-vd="banner" aria-label="About this page">
  <p class="vd-banner__text"><strong>Concept preview</strong> made for ${esc(site.name)} by <a href="https://voltaradigital.com">Voltara Digital</a>. Not their official website.</p>
  <p class="vd-banner__actions">
    <button type="button" class="vd-banner__btn" data-vd-open="owner">Is this your business?</button>
    <a class="vd-banner__remove" href="mailto:${esc(config.voltara?.email || 'info@voltaradigital.com')}?subject=Remove%20preview%3A%20${slug}">Remove this page</a>
  </p>
</aside>`);
const icons = logo
  ? `<link rel="icon" href="${base}/assets/img/icon-32.png" sizes="32x32"><link rel="apple-touch-icon" href="${base}/assets/img/icon-180.png">`
  : '';
const html = `<!doctype html>
<html lang="en-GB" class="no-js">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(site.title)}${live ? '' : ' (concept preview)'}</title>
<meta name="description" content="${esc(site.description)}">
${po('<meta name="robots" content="noindex, nofollow">')}
<meta name="theme-color" content="${esc(site.theme || tokens.tokens['--brand'])}">
<meta property="og:title" content="${esc(site.title)}">
<meta property="og:description" content="${esc(site.description)}">
${og ? `<meta property="og:image" content="${og}">` : ''}
${icons}
${(fonts.preload || []).map((f) => `<link rel="preload" href="${base}/assets/fonts/${path.basename(typeof f === 'string' ? f : f.file)}" as="font" type="font/woff2" crossorigin>`).join('\n')}
<link rel="stylesheet" href="${base}/assets/site.css">
${po('<link rel="stylesheet" href="/preview-kit/owner.css">')}
<script>document.documentElement.className=document.documentElement.className.replace('no-js','js')</script>
</head>
<body>
${banner}
${fill(await read('page.html'))}
<script type="application/json" id="vd-data">${json}</script>
<script src="${base}/assets/site.js" defer></script>
${po('<script src="/preview-kit/owner.js" defer></script>')}
</body>
</html>
`;
if (/\{\{[^}]*\}\}/.test(html)) throw new Error(`page.html still holds a placeholder that was not understood: ${html.match(/\{\{[^}]*\}\}/)[0]}`);
await fs.writeFile(path.join(out, 'index.html'), html);

// What was built, with a hash of each file, so publishing and handover know exactly what the site is.
const files = [];
const walk = async (dir) => {
  for (const e of await fs.readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) await walk(p);
    else if (e.name !== 'site.json') {
      const buf = await fs.readFile(p);
      files.push({ file: path.relative(out, p), bytes: buf.length, sha1: crypto.createHash('sha1').update(buf).digest('hex') });
    }
  }
};
await walk(out);
await writeJson(path.join(out, 'site.json'), { slug, name: site.name, live, built: new Date().toISOString(), fonts: fonts.families, brand_adjusted: tokens.brand_adjusted || false, files });
const total = files.reduce((n, f) => n + f.bytes, 0);
log(`built ${slug}: ${files.length} files, ${Math.round(total / 1024)}KB${fonts.warnings?.length ? `, font warnings: ${fonts.warnings.join('; ')}` : ''}`);
console.log(JSON.stringify({ out, files: files.length, kb: Math.round(total / 1024), url: `${base || '/'}` }));
