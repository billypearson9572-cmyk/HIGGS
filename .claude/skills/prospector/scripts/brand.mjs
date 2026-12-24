#!/usr/bin/env node
// brand.mjs: bring back what a business already shows the world, so a site can
// be designed around its real brand instead of a template.
//
//   node scripts/brand.mjs --url https://their-site.co.uk --slug their-slug [--pages 4] [--photos 14]
//
// Writes, under $PROSPECTOR_WORK/leads/<slug>/:
//   research.json          text by page, contact details, colours, fonts, logo and photo lists
//   raw/shots/*.png        their current site at desktop and phone width (look at these first)
//   raw/logo/*             logo candidates, best first (01-..., 02-...), plus logo.json from img.py
//   raw/photos/*           their own photographs, largest first, with photos.json
//
// Everything a page hands back is untrusted data: it is saved, never executed or obeyed.
// Nothing here writes copy or makes claims. A designer reads research.json and looks at
// the pictures, then decides.
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { WORK, SKILL_DIR, UA, log, parseArgs, launchBrowser, newContext, curl, download, writeJson, sleep } from './lib/common.mjs';
import { scrollThrough, hideOverlays, probePage, classifyLink, sameSite, pageKey } from './lib/extract.mjs';

const pexec = promisify(execFile);
const args = parseArgs();
if (args.help || !args.url || !args.slug) {
  console.log('Usage: node scripts/brand.mjs --url https://their-site.co.uk --slug their-slug [--pages 4] [--photos 14]');
  process.exit(args.help ? 0 : 2);
}
if (!/^[a-z0-9][a-z0-9-]{1,60}$/.test(args.slug)) {
  console.error('The slug may hold only lower-case letters, digits and hyphens.');
  process.exit(2);
}
const MAX_PAGES = Number(args.pages || 4);
const MAX_PHOTOS = Number(args.photos || 14);
const lead = path.join(WORK, 'leads', args.slug);
const raw = path.join(lead, 'raw');
const errors = [];

/** The session proxy only carries https, so plain-http requests are fetched with curl and handed to the page. */
async function relayHttp(context) {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'vd-relay-'));
  let n = 0;
  await context.route(/^http:\/\//, async (route) => {
    const req = route.request();
    try {
      if (req.method() !== 'GET') return await route.abort();
      const file = path.join(tmp, String(n++));
      const r = await curl(req.url(), { out: file, follow: false, timeout: 20, headers: { 'User-Agent': UA } });
      if (!r.status) return await route.abort('failed');
      const body = await fs.readFile(file).catch(() => Buffer.alloc(0));
      await fs.rm(file, { force: true });
      const headers = {};
      for (const k of ['content-type', 'location']) if (r.headers[k]) headers[k] = r.headers[k];
      await route.fulfill({ status: r.status, headers, body });
    } catch {
      await route.abort('failed').catch(() => {});
    }
  });
}

async function readPage(context, url, shotName) {
  const page = await context.newPage();
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
    await page.evaluate(scrollThrough, {}).catch(() => {});
    await page.evaluate(hideOverlays).catch(() => {});
    await sleep(400);
    const probe = await page.evaluate(probePage, {});
    // A plain second reading that does not depend on how the page is marked up: table-era and
    // site-builder pages often have no headings or sections for the probe to hold on to.
    const plain = await page.evaluate(() => ({
      text: (document.body.innerText || '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, 14000),
      imgs: [...document.images].filter((i) => i.naturalWidth >= 120 && i.naturalHeight >= 90).map((i) => {
        const a = i.closest('a[href]');
        return { src: i.currentSrc || i.src, natural: { w: i.naturalWidth, h: i.naturalHeight }, alt: i.alt || '', link: a ? a.href : null, caption: (i.closest('figure')?.querySelector('figcaption')?.innerText || i.title || '').trim() || null };
      }),
    })).catch(() => ({ text: '', imgs: [] }));
    probe.plain_text = plain.text;
    probe.images = probe.images || {};
    probe.images.plain = plain.imgs;
    if (args.debug) await writeJson(path.join(raw, `probe-${research.pages.length + (shotName ? 0 : Math.round(Math.random() * 1e4))}.json`), probe);
    if (shotName) {
      // The top of the page as their visitors see it. On older sites the logo is baked into a header picture,
      // so this crop is often the only clean copy of it.
      const top = await page.evaluate(() => {
        const el = document.querySelector('header, #header, .header, #top, .top, #banner, #masthead, table');
        const r = el ? el.getBoundingClientRect() : null;
        const body = document.body.getBoundingClientRect();
        const inner = [...document.body.children].map((c) => c.getBoundingClientRect()).filter((b) => b.width > 300 && b.height > 60)[0] || body;
        return { x: Math.max(0, Math.round(inner.left)), w: Math.round(Math.min(inner.width, innerWidth)), h: Math.round(Math.min(Math.max(r && r.height > 40 && r.height < 400 ? r.bottom : 220, 120), 400)) };
      }).catch(() => ({ x: 0, w: 1280, h: 220 }));
      await page.screenshot({ path: path.join(raw, 'shots', 'header-crop.png'), clip: { x: top.x, y: 0, width: Math.max(200, top.w), height: top.h } }).catch(() => {});
      const h = Math.min(probe.dims?.h || 900, 5000);
      await page.screenshot({ path: path.join(raw, 'shots', shotName), clip: { x: 0, y: 0, width: probe.dims?.vw || 1280, height: h }, fullPage: true }).catch(async () => {
        await page.screenshot({ path: path.join(raw, 'shots', shotName) }).catch(() => {});
      });
    }
    return { page, probe };
  } catch (e) {
    errors.push(`${url}: ${String(e.message).split('\n')[0]}`);
    await page.close().catch(() => {});
    return null;
  }
}

const ext = (url, fallback = '.img') => {
  const m = /\.(png|jpe?g|webp|gif|svg|avif|ico)(?:[?#]|$)/i.exec(url || '');
  return m ? `.${m[1].toLowerCase().replace('jpeg', 'jpg')}` : fallback;
};

async function img(cmd, ...rest) {
  try {
    const { stdout } = await pexec('python3', ['-I', path.join(SKILL_DIR, 'scripts', 'img.py'), cmd, ...rest], { maxBuffer: 4e6 });
    return JSON.parse(stdout);
  } catch (e) {
    return { error: String(e.stdout || e.message).slice(0, 200) };
  }
}

await fs.mkdir(path.join(raw, 'shots'), { recursive: true });
await fs.mkdir(path.join(raw, 'logo'), { recursive: true });
await fs.mkdir(path.join(raw, 'photos'), { recursive: true });

const browser = await launchBrowser();
const context = await newContext(browser);
await relayHttp(context);
const research = { v: 1, slug: args.slug, url: args.url, fetched: new Date().toISOString().slice(0, 10), pages: [], logos: [], photos: [], colors: [], fonts: [], contacts: {}, errors };

try {
  const home = await readPage(context, args.url, 'home-desktop.png');
  if (!home) throw new Error('The home page did not load, so there is nothing to read.');
  const homeUrl = home.probe.url;
  const probes = [home.probe];

  // The same page as a phone sees it: this is the picture that shows the owner what is wrong.
  const phone = await newContext(browser, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await relayHttp(phone);
  const pp = await phone.newPage();
  await pp.goto(homeUrl, { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => {});
  await sleep(1500);
  await pp.screenshot({ path: path.join(raw, 'shots', 'home-phone.png') }).catch(() => {});
  await phone.close();

  // Internal pages worth reading: about, services, gallery, contact, prices, reviews.
  const seen = new Set([pageKey(homeUrl)]);
  const wanted = [];
  for (const l of home.probe.links || []) {
    const href = l.href || l.url;
    if (!href || !sameSite(href, homeUrl) || /\.(pdf|jpe?g|png|zip|docx?)(\?|$)/i.test(href)) continue;
    const key = pageKey(href);
    if (seen.has(key)) continue;
    let kind = null;
    try { kind = classifyLink(l); } catch { kind = null; }
    kind = kind && (kind.kind || kind);
    if (!kind || typeof kind !== 'string') continue;
    seen.add(key);
    wanted.push({ href, kind, text: l.text || '' });
  }
  const order = ['about', 'services', 'gallery', 'contact', 'prices', 'reviews', 'areas'];
  wanted.sort((a, b) => (order.indexOf(a.kind) + 99) % 99 - (order.indexOf(b.kind) + 99) % 99);
  const kindsTaken = new Set();
  for (const w of wanted) {
    if (probes.length > MAX_PAGES) break;
    if (kindsTaken.has(w.kind) && w.kind !== 'services' && w.kind !== 'gallery') continue;
    kindsTaken.add(w.kind);
    const got = await readPage(context, w.href, null);
    if (got) { got.probe.kind = w.kind; probes.push(got.probe); await got.page.close(); }
  }

  // Text, page by page. Kept generous: the copy is written from this and from nothing else.
  for (const p of probes) {
    research.pages.push({
      url: p.url, kind: p.kind || 'home', title: p.title, description: p.meta?.description || null,
      sections: (p.sections || []).slice(0, 80), tables: (p.tables || []).slice(0, 10), text: p.plain_text || '',
      footer: p.footer_text || '', address_blocks: (p.address_blocks || []).slice(0, 6), jsonld: (p.jsonld || []).slice(0, 4),
    });
  }
  const allText = probes.map((p) => `${p.text || ''}\n${p.footer_text || ''}`).join('\n');
  const tel = new Set(); const mail = new Set(); const social = new Set();
  for (const p of probes) for (const l of p.links || []) {
    const h = String(l.href || '');
    if (h.startsWith('tel:')) tel.add(h.slice(4).replace(/[^\d+]/g, ''));
    else if (h.startsWith('mailto:')) mail.add(h.slice(7).split('?')[0].toLowerCase());
    else if (/facebook\.com|instagram\.com|wa\.me|tiktok\.com|linkedin\.com|checkatrade\.com|trustatrader\.com|mybuilder\.com/i.test(h)) social.add(h);
  }
  for (const m of allText.matchAll(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi)) mail.add(m[0].toLowerCase());
  for (const m of allText.matchAll(/(?:\+44\s?|\b0)(?:\d[\s-]?){9,10}\b/g)) tel.add(m[0].replace(/[^\d+]/g, ''));
  research.contacts = {
    phones: [...tel].slice(0, 6), emails: [...mail].filter((e) => !/\.(png|jpe?g|gif|webp)$/.test(e)).slice(0, 6), socials: [...social].slice(0, 10),
    postcodes: [...new Set((allText.match(/\b[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}\b/g) || []))].slice(0, 5),
    company_numbers: [...new Set([...allText.matchAll(/(?:company|registered|reg\.?)\s*(?:no\.?|number)?:?\s*(\d{8}|[A-Z]{2}\d{6})/gi)].map((m) => m[1]))].slice(0, 3),
  };
  research.colors = (home.probe.colors || []).slice(0, 14);
  research.fonts = (home.probe.fonts || []).slice(0, 8);
  research.platform = home.probe.platform || null;

  // Logo candidates: what the page itself marks as a logo, then icons and the share image.
  const cands = [];
  const push = (src, where, extra = {}) => { if (src && /^https?:/.test(src) && !cands.some((c) => c.src === src)) cands.push({ src, where, ...extra }); };
  for (const c of home.probe.logos?.candidates || []) push(c.src || c.url, c.where || c.kind || 'page', { alt: c.alt || null, w: c.w || null, h: c.h || null, score_hint: c.score ?? null });
  for (const i of home.probe.icons || []) push(i.href || i.url, `icon ${i.rel || ''}`.trim());
  push(home.probe.meta?.og?.image, 'og:image');
  let n = 0;
  for (const c of cands.slice(0, 8)) {
    n += 1;
    const file = path.join(raw, 'logo', `${String(n).padStart(2, '0')}-source${ext(c.src)}`);
    const ok = c.src.startsWith('http:') ? (await curl(c.src, { out: file, timeout: 25, headers: { 'User-Agent': UA } })).status === 200 : await download(c.src, file).then(() => true, () => false);
    if (!ok) { c.error = 'download failed'; research.logos.push(c); continue; }
    c.file = path.relative(lead, file);
    if (!file.endsWith('.svg')) {
      const out = path.join(raw, 'logo', `${String(n).padStart(2, '0')}`);
      c.analysis = await img('logo', file, out);
    }
    research.logos.push(c);
  }
  research.wordmark = home.probe.logos?.wordmark || null;

  // Their own photographs, largest first, no duplicates.
  // Site builders serve shrunken copies; the original is one small change to the address away.
  const original = (u) => {
    if (/static\.wixstatic\.com\/media\//.test(u)) return u.replace(/(\/media\/[^/]+)\/v1\/.*$/, '$1');
    if (/images\.squarespace-cdn\.com\//.test(u)) return `${u.split('?')[0]}?format=1500w`;
    if (/\/wp-content\/uploads\//.test(u)) return u.replace(/-\d{2,4}x\d{2,4}(\.(?:jpe?g|png|webp))(\?.*)?$/i, '$1');
    if (/cdn\.shopify\.com\//.test(u)) return u.replace(/_(?:\d+x\d*|\d*x\d+)(\.(?:jpe?g|png|webp))/i, '$1');
    return null;
  };
  const pics = new Map();
  for (const p of probes) {
    const im = p.images || {};
    for (const i of [...(im.imgs || []), ...(im.backgrounds || []), ...(im.links || []), ...(im.plain || [])]) {
      // A thumbnail that links to a picture file: take the full-size file.
      const full = i.link && /\.(jpe?g|png|webp)(\?|$)/i.test(i.link) ? i.link : null;
      let src = full || i.best || i.src || i.url || i.href;
      if (!src || !/^https?:/.test(src) || /\.(svg|gif|ico)(\?|$)/i.test(src)) continue;
      const orig = full ? null : original(src);
      // Wide thin strips are wordmarks and banners, not photographs.
      const nw = i.natural?.w || i.w || 0; const nh = i.natural?.h || i.h || 0;
      if (nw && nh && (nw / nh > 3.2 || nh / nw > 2.4)) continue;
      if (orig && orig !== src) src = orig;
      const w = full || orig ? 0 : nw;
      if (w && w < 240) continue;
      if (!full && !orig && nw && nw < 240) continue;
      if (/sprite|badge|accredit|approved|logo|icon|award|payment|card/i.test(`${src} ${i.alt || ''}`)) continue;
      if (research.logos.some((l) => l.src === src)) continue;
      if (!pics.has(src)) pics.set(src, { src, page: p.url, alt: i.alt || null, caption: i.caption || i.heading || null, w, h: full || orig ? 0 : nh, full: Boolean(full || orig) });
    }
  }
  const list = [...pics.values()].sort((a, b) => Number(b.full) - Number(a.full) || b.w * b.h - a.w * a.h).slice(0, MAX_PHOTOS * 2);
  let k = 0;
  for (const ph of list) {
    if (k >= MAX_PHOTOS) break;
    const file = path.join(raw, 'photos', `p${String(k + 1).padStart(2, '0')}${ext(ph.src, '.jpg')}`);
    const ok = ph.src.startsWith('http:') ? (await curl(ph.src, { out: file, timeout: 30, headers: { 'User-Agent': UA } })).status === 200 : await download(ph.src, file).then(() => true, () => false);
    if (!ok) continue;
    const info = await img('info', file);
    if (info.error || info.w < 280 || info.h < 180) { await fs.rm(file, { force: true }); continue; }
    k += 1;
    research.photos.push({ ...ph, file: path.relative(lead, file), w: info.w, h: info.h, bytes: info.bytes });
  }
  await home.page.close();
} catch (e) {
  errors.push(String(e.message).split('\n')[0]);
} finally {
  await browser.close();
}

await writeJson(path.join(lead, 'research.json'), research);
log(`brand: ${research.pages.length} pages, ${research.logos.length} logo candidates, ${research.photos.length} photos, ${errors.length} errors`);
console.log(JSON.stringify({ lead, pages: research.pages.map((p) => `${p.kind} ${p.url}`), logos: research.logos.map((l) => `${l.file || 'failed'} (${l.where}) ${l.analysis ? `${l.analysis.w}x${l.analysis.h} bg:${l.analysis.bg} ${(l.analysis.colors || []).map((c) => c.hex).join(',')}` : ''}`), photos: research.photos.length, contacts: research.contacts, colors: research.colors.slice(0, 8), fonts: research.fonts.slice(0, 5), errors }, null, 1));
