#!/usr/bin/env node
// audit.mjs: judge the website a business already has (contracts.md 4.3).
//
// For each candidate it decides what kind of web presence the listing points
// at, and for a real site it loads the page the way a customer's phone would,
// measures what is wrong with it, and writes the faults down in words the
// owner would recognise. The scoring lives in lib/audit-rules.mjs; this file
// is the fetching, the browser and the bookkeeping.
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SKILL_DIR, WORK, UA, sleep, log, readJson, writeJson, exists, parseArgs, launchBrowser, newContext, curl } from './lib/common.mjs';
import {
  classifyUrl, normaliseUrl, hostOf, siteDomain, detectDeadPage, detectBotWall, classifyFetchError, findCopyrightYear,
  extractEmails, cleanEmails, extractPhones, pickSocials, scoreWorn, kindReason, viewportAdapts, longDate,
} from './lib/audit-rules.mjs';

const HELP = `audit.mjs: judge the website a business already has.

Usage
  node scripts/audit.mjs --in candidates.json [--keys k1,k2] [--out DIR] [--concurrency 3]
  node scripts/audit.mjs --url https://example.co.uk [more URLs ...] [--out DIR]

What it does
  Sorts each listed website into one kind:
    none          no website on the listing (nothing is fetched)
    social        only a Facebook, Instagram, Linktree or similar page (nothing is fetched)
    directory     only a Yell, Checkatrade, MyBuilder or similar listing (nothing is fetched)
    free-builder  a free address such as name.wixsite.com
    dead          does not resolve, times out, answers 404 or 5xx, is parked, for sale,
                  a holding page or the host's default page
    site          a real website
  A real site is loaded in Chromium at 390x844 as a phone and at 1280x900, measured,
  given a worn score from 0 (fine) to 100 (unusable), and screenshotted at both sizes.
  The rubric is written out in scripts/lib/audit-rules.mjs.

Output
  One JSON document on stdout: { "audits": [Audit] }. Progress goes to stderr.
  Each audit is also saved as DIR/<hash>.json with <hash>-mobile.png and
  <hash>-desktop.png beside it. <hash> is the first 12 hex characters of the
  SHA-1 of the candidate key. DIR defaults to $PROSPECTOR_WORK/runs/<today>/audits.

  An audit with "unsure" set could not reach a verdict (the site refused an
  automated visit, or the check itself failed). Its worn is null. Look by hand
  or run it again: never treat it as dead.

Options
  --in FILE         candidates from find.mjs: { "candidates": [...] } or a bare array
  --keys k1,k2      only these candidate keys
  --url URL         audit one address; extra addresses can follow as plain arguments
  --out DIR         where audits and screenshots go (never inside the repository)
  --concurrency N   sites loaded at the same time (default 3, at most 6)
  --budget SECONDS  time allowed per site (default 30)
  --force           audit again even when today's result is already in DIR
  --http-via MODE   how plain http pages reach the browser: auto (default), curl or browser.
                    auto uses curl when a session proxy is set, because that proxy only
                    carries https and curl is already set up for the rest
  --help            this text
`;

const MOBILE = { width: 390, height: 844 };
const DESKTOP = { width: 1280, height: 900 };
// Chromium is the engine, so the phone we claim to be is an Android one running Chrome.
const PHONE_UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const MAX_REDIRECTS = 8;

/** Today in the UK, as YYYY-MM-DD. */
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }).format(new Date());

/** The contract's <hash>: first 12 hex characters of the SHA-1 of the candidate key. */
export const keyHash = (key) => crypto.createHash('sha1').update(String(key)).digest('hex').slice(0, 12);

/** Resolve after `ms` with `fallback` if the promise has not settled by then. */
function within(promise, ms, fallback = null) {
  let timer;
  const late = new Promise((resolve) => {
    timer = setTimeout(() => resolve(fallback), Math.max(0, ms));
  });
  return Promise.race([promise.catch(() => fallback), late]).finally(() => clearTimeout(timer));
}

// ---------------------------------------------------------------------------
// The audit record
// ---------------------------------------------------------------------------

/** An audit with every contract field present and nothing claimed yet. */
function blankAudit(job, date) {
  return {
    key: job.key, url: job.url || null, final_url: null,
    site_kind: 'none', reachable: null, http_status: null, https: null, load_ms: null, bytes: null, requests: null,
    mobile: { viewport_meta: null, overflow_px: null, min_font_px: null, small_tap_targets: null },
    tech: { generator: null, builder: null, jquery: null, table_layout: null, flash: null },
    copyright_year: null, last_modified: null, broken_images: null, mixed_content: null,
    has_form: null, emails: [], phones: [], socials: {},
    worn: null, reasons: [],
    shots: { mobile: null, desktop: null },
    audited_on: date,
    // Beyond the contract: what the rubric needed, and why a verdict is missing.
    unsure: null, signals: {}, worn_parts: {},
  };
}

// ---------------------------------------------------------------------------
// Step 1: ask the server, without a browser
// ---------------------------------------------------------------------------

const PROBE_HEADERS = { Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8', 'Accept-Language': 'en-GB,en;q=0.9' };

/**
 * Follow the redirects from `start` one hop at a time, so we know the address
 * the browser should open and can report a failure precisely. curl is used
 * because it tells a missing domain from an expired certificate from a
 * time-out, which a browser behind the session proxy cannot.
 */
async function followRedirects(start, secondsLeft) {
  const chain = [];
  let url = start;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const timeout = Math.max(3, Math.min(10, Math.floor(secondsLeft())));
    const r = await curl(url, { follow: false, timeout, headers: PROBE_HEADERS });
    chain.push({ url, status: r.status });
    if (!r.status) return { ok: false, chain, url, failure: classifyFetchError(r.error) };
    const next = r.status >= 300 && r.status < 400 && r.headers.location;
    if (!next) return { ok: true, chain, url, status: r.status, headers: r.headers, body: r.body.slice(0, 2_000_000) };
    try {
      url = new URL(next, url).href;
    } catch {
      return { ok: false, chain, url, failure: { kind: 'other', detail: 'the address redirects to something that is not a web address' } };
    }
  }
  return { ok: false, chain, url, failure: { kind: 'loop', detail: 'the address redirects in a circle' } };
}

/** The same address on the other scheme, or with or without "www.". */
function variant(url, { scheme, toggleWww } = {}) {
  const u = new URL(url);
  if (scheme) {
    u.protocol = scheme;
    u.port = '';
  }
  if (toggleWww) u.hostname = u.hostname.startsWith('www.') ? u.hostname.slice(4) : 'www.' + u.hostname;
  return u.href;
}

/**
 * Find out whether the listed address answers, and if not, whether the site is
 * really gone or only the listed form of its address is broken. Returns the
 * last response plus notes for the rubric:
 *   certError    the listed https address fails on its certificate, http works
 *   listedBroken the listed address fails, the www (or non-www) form works
 */
async function probe(listed, secondsLeft) {
  let first = await followRedirects(listed, secondsLeft);
  // A blip on our side should not write a business off: ask once more.
  if (!first.ok && ['timeout', 'reset', 'unreachable'].includes(first.failure.kind) && secondsLeft() > 14) {
    await sleep(1200);
    first = await followRedirects(listed, secondsLeft);
  }
  if (first.ok || first.failure.kind === 'proxy-denied') return first;

  const failedAt = first.chain[first.chain.length - 1].url;
  const isHttps = failedAt.startsWith('https:');
  const notes = {};

  // Through the session proxy a missing domain and a dead server look alike over
  // https. Plain http tells them apart, and may also be the only thing that works.
  if (isHttps && secondsLeft() > 6) {
    const plain = await followRedirects(variant(failedAt, { scheme: 'http:' }), secondsLeft);
    if (plain.ok && plain.url.startsWith('http:')) {
      if (first.failure.kind === 'cert') notes.certError = first.failure.detail;
      return { ...plain, chain: [...first.chain, ...plain.chain], notes };
    }
    if (!plain.ok && plain.failure.kind === 'dns') first.failure = plain.failure;
  }
  if (!isHttps && secondsLeft() > 6) {
    const secure = await followRedirects(variant(failedAt, { scheme: 'https:' }), secondsLeft);
    if (secure.ok) return { ...secure, chain: [...first.chain, ...secure.chain], notes };
  }
  if (['dns', 'unreachable', 'refused'].includes(first.failure.kind) && secondsLeft() > 6) {
    const other = await followRedirects(variant(failedAt, { toggleWww: true }), secondsLeft);
    if (other.ok) {
      notes.listedBroken = `${new URL(failedAt).hostname} does not load, only ${new URL(other.chain[0].url).hostname} does`;
      return { ...other, chain: [...first.chain, ...other.chain], notes };
    }
  }
  return first;
}

/** Is there a working https version of an http page? Decides how heavily "no padlock" counts. */
async function httpsWorks(url) {
  const r = await curl(variant(url, { scheme: 'https:' }), { follow: false, timeout: 6, headers: PROBE_HEADERS });
  return r.status >= 200 && r.status < 400;
}

// ---------------------------------------------------------------------------
// Step 2: load it the way a visitor would
// ---------------------------------------------------------------------------

/**
 * Runs inside the page (Playwright sends this function's source to the
 * browser, so it must not use anything from this file). It only reads: it
 * never clicks, types or submits.
 */
function collectFacts() {
  const doc = document;
  const de = doc.documentElement;
  const body = doc.body;
  const attr = (el, n) => (el && el.getAttribute(n)) || '';
  const visible = (el) => {
    if (!el || !el.getClientRects().length) return false;
    if (el.checkVisibility) return el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
    const cs = getComputedStyle(el);
    return cs.visibility !== 'hidden' && cs.display !== 'none';
  };
  const out = {};

  // How wide the page lays itself out, and how much of it spills past that.
  const vm = doc.querySelector('meta[name="viewport" i]');
  out.viewport_content = vm ? attr(vm, 'content') : null;
  const ovx = (el) => (el ? getComputedStyle(el).overflowX : 'visible');
  // overflow-x hidden on the page means the spill is cut off, not scrollable.
  const clipped = /hidden|clip/.test(ovx(de)) || (ovx(de) === 'visible' && /hidden|clip/.test(ovx(body)));
  out.layout_width = de.clientWidth || window.innerWidth;
  out.page_width = clipped ? out.layout_width : Math.max(de.scrollWidth, body ? body.scrollWidth : 0, out.layout_width);

  // Text: how much there is, how big it is, and how much of it sits in table cells.
  const sizes = {};
  const seen = new Map();
  let chars = 0;
  let cellChars = 0;
  let nodes = 0;
  const walker = doc.createTreeWalker(body || de, NodeFilter.SHOW_TEXT);
  while (walker.nextNode() && nodes < 8000) {
    const el = walker.currentNode.parentElement;
    if (!el || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|OPTION|TEXTAREA|TITLE)$/.test(el.tagName)) continue;
    const len = walker.currentNode.nodeValue.replace(/\s+/g, ' ').trim().length;
    if (len < 2) continue;
    nodes++;
    let info = seen.get(el);
    if (!info) {
      const cell = el.closest('td');
      const table = cell && cell.closest('table');
      info = { vis: visible(el), px: parseFloat(getComputedStyle(el).fontSize) || 0, cell: Boolean(table && !table.querySelector('th')) };
      seen.set(el, info);
    }
    if (!info.vis || !info.px) continue;
    const key = String(Math.round(info.px * 2) / 2);
    sizes[key] = (sizes[key] || 0) + len;
    chars += len;
    if (info.cell) cellChars += len;
  }
  out.font_sizes = sizes;
  out.text_chars = chars;
  out.cell_chars = cellChars;
  let widestTable = 0;
  for (const t of doc.querySelectorAll('table')) {
    if (!t.querySelector('th')) widestTable = Math.max(widestTable, t.getBoundingClientRect().width);
  }
  out.table_width = widestTable;

  // Things to tap. A link inside a sentence is as tall as the text, which is fine, so skip those.
  const taps = [];
  for (const el of doc.querySelectorAll('a[href], button, input[type="submit"], input[type="button"], [role="button"]')) {
    if (taps.length >= 500) break;
    if (!visible(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    const p = el.parentElement;
    if (el.tagName === 'A' && p && (p.textContent || '').trim().length > (el.textContent || '').trim().length + 25) continue;
    taps.push([Math.round(r.width), Math.round(r.height)]);
  }
  out.taps = taps;

  // Links: contact routes, profiles, and where the contact page is.
  const mailtos = [];
  const tels = [];
  const hrefs = [];
  const contactLinks = [];
  for (const a of doc.querySelectorAll('a[href]')) {
    const raw = attr(a, 'href').trim();
    if (/^mailto:/i.test(raw)) mailtos.push(raw);
    else if (/^tel:/i.test(raw)) tels.push(raw);
    else if (/^(https?:)?\/\//i.test(raw) || raw.startsWith('/') || /^[\w.-]+\.(html?|php|aspx?)/i.test(raw) || /^[\w-]+\/?$/.test(raw)) {
      let abs = '';
      try {
        abs = a.href;
      } catch {}
      if (!abs) continue;
      if (hrefs.length < 1500) hrefs.push(abs);
      const label = (a.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40);
      if (/contact|enquir|get[- ]in[- ]touch|find[- ]us|quote/i.test(raw + ' ' + label) && contactLinks.length < 10) contactLinks.push(abs);
    }
  }
  // Cloudflare hides addresses as hex until its script runs. Decode them ourselves in case it has not.
  for (const el of doc.querySelectorAll('[data-cfemail]')) {
    const hex = attr(el, 'data-cfemail');
    const k = parseInt(hex.slice(0, 2), 16);
    let s = '';
    for (let i = 2; i < hex.length; i += 2) s += String.fromCharCode(parseInt(hex.slice(i, i + 2), 16) ^ k);
    if (s.includes('@')) mailtos.push(s);
  }
  out.mailtos = mailtos.slice(0, 50);
  out.tels = tels.slice(0, 50);
  out.hrefs = hrefs;
  out.contact_links = contactLinks;

  // A form someone could send an enquiry with (not a search box, a login or a newsletter sign-up).
  const isEnquiryForm = (f) => {
    if (attr(f, 'role') === 'search') return false;
    const fields = [...f.querySelectorAll('input, textarea, select')].filter(
      (i) => !/^(hidden|submit|button|image|reset|search|checkbox|radio)$/i.test(i.type || '')
    );
    const words = fields.map((i) => `${i.name} ${i.id} ${i.type} ${attr(i, 'placeholder')}`).join(' ').toLowerCase();
    if (/password|username|log-?in/.test(words)) return false;
    if (fields.length <= 1 && !f.querySelector('textarea')) return false;
    return true;
  };
  const embeddedForm = doc.querySelector(
    'iframe[src*="jotform" i], iframe[src*="typeform" i], iframe[src*="google.com/forms" i], iframe[src*="wufoo" i], iframe[src*="123formbuilder" i], iframe[src*="cognitoforms" i], iframe[src*="hsforms" i], iframe[src*="tally.so" i], iframe[src*="paperform" i]'
  );
  out.has_form = [...doc.forms].some(isEnquiryForm) || Boolean(embeddedForm);

  // Pictures, and anything a secure page pulls in over an insecure connection.
  out.images = [...doc.images]
    .slice(0, 400)
    .map((i) => ({ src: i.currentSrc || i.src || '', complete: i.complete, nw: i.naturalWidth }))
    .filter((i) => i.src && !i.src.startsWith('data:'));
  out.insecure_refs =
    location.protocol === 'https:'
      ? doc.querySelectorAll(
          'img[src^="http:" i], script[src^="http:" i], iframe[src^="http:" i], link[rel="stylesheet" i][href^="http:" i], video[src^="http:" i], audio[src^="http:" i], source[src^="http:" i], embed[src^="http:" i], object[data^="http:" i], form[action^="http:" i]'
        ).length
      : 0;

  // How it was made.
  const html = de.outerHTML.slice(0, 1_500_000);
  const scripts = [...doc.scripts].map((s) => s.src).filter(Boolean).slice(0, 200);
  out.generators = [...doc.querySelectorAll('meta[name="generator" i]')].map((m) => attr(m, 'content').trim()).filter(Boolean).slice(0, 6);
  try {
    out.jquery = (window.jQuery && window.jQuery.fn && window.jQuery.fn.jquery) || null;
  } catch {
    out.jquery = null;
  }
  if (!out.jquery) {
    const m = scripts.join(' ').match(/jquery[-.\/](\d+\.\d+(?:\.\d+)?)(?:\.min)?\.js/i);
    out.jquery = m ? m[1] : null;
  }
  out.flash =
    Boolean(doc.querySelector('object[type*="shockwave" i], embed[type*="shockwave" i], embed[src*=".swf" i], object[data*=".swf" i], param[value*=".swf" i]')) ||
    scripts.some((s) => /swfobject/i.test(s));
  out.frames = Boolean(doc.querySelector('frameset, frame'));
  out.old_tags = {
    font: doc.querySelectorAll('font').length,
    center: doc.querySelectorAll('center').length,
    marquee: doc.querySelectorAll('marquee').length,
    blink: doc.querySelectorAll('blink').length,
  };
  out.doctype = doc.doctype ? (doc.doctype.publicId ? doc.doctype.publicId : 'html5') : null;
  const has = (re) => re.test(html);
  out.markers = {
    wordpress: has(/\/wp-(?:content|includes)\//),
    wix: has(/static\.wixstatic\.com|static\.parastorage\.com/),
    squarespace: has(/static1\.squarespace\.com|<!-- This is Squarespace\. -->/),
    weebly: has(/editmysite\.com/),
    godaddy: has(/img1\.wsimg\.com|Go ?Daddy Website Builder/i),
    shopify: has(/cdn\.shopify\.com/),
    webflow: has(/data-wf-site=/),
    jimdo: has(/jimstatic\.com|jimdo\.com/i),
    duda: has(/cdn-website\.com|multiscreensite\.com/),
    ionos: has(/website-editor\.net|mywebsite-editor\.com|1and1-editor\.com/),
    webnode: has(/webnode\.(?:com|page)/i),
    site123: has(/site123\.(?:com|me)/i),
    strikingly: has(/strikinglycdn\.com/i),
    'google sites': has(/sites\.google\.com/),
    joomla: has(/\/media\/jui\/|\/components\/com_/),
    drupal: has(/Drupal\.settings|\/sites\/default\/files\//),
    dreamweaver: has(/MM_preloadImages|MM_swapImage|MM_findObj|InstanceBegin template/),
  };

  // What it says.
  out.title = (doc.title || '').trim().slice(0, 200);
  const text = ((body && body.innerText) || '').slice(0, 80_000);
  out.text = text;
  out.lorem = /lorem ipsum|dolor sit amet/i.test(text);
  const uc = text.match(/under construction|(?:web ?site|site|page|gallery|section|content) (?:is )?coming soon|more (?:info|information|details|photos|pictures|content) coming soon|currently being (?:re)?(?:built|designed|updated)/i);
  out.under_construction = uc ? uc[0].replace(/\s+/g, ' ').toLowerCase() : null;

  const nav = performance.getEntriesByType('navigation')[0];
  out.load_event_ms = nav && nav.loadEventEnd > 0 ? Math.round(nav.loadEventEnd) : null;
  out.url = location.href;
  return out;
}

/** The parts of a child frame worth adding to the main page: old framed sites keep all their words there. */
function mergeFrameFacts(main, child) {
  main.text = `${main.text}\n${child.text}`.slice(0, 120_000);
  main.text_chars += child.text_chars;
  main.cell_chars += child.cell_chars;
  for (const k of ['mailtos', 'tels', 'hrefs', 'contact_links', 'images']) main[k] = [...main[k], ...child[k]];
  for (const k of Object.keys(main.old_tags)) main.old_tags[k] += child.old_tags[k];
  for (const [size, n] of Object.entries(child.font_sizes)) main.font_sizes[size] = (main.font_sizes[size] || 0) + n;
  main.has_form = main.has_form || child.has_form;
  main.lorem = main.lorem || child.lorem;
  main.under_construction = main.under_construction || child.under_construction;
  main.table_width = Math.max(main.table_width, child.table_width);
  main.flash = main.flash || child.flash;
  for (const k of Object.keys(main.markers)) main.markers[k] = main.markers[k] || child.markers[k];
  if (!main.generators.length) main.generators = child.generators;
  main.jquery = main.jquery || child.jquery;
}

/** "name=value; Path=/; Max-Age=60" -> a cookie Playwright can store for `url`, or null. */
function parseSetCookie(header, url) {
  const [pair, ...attrs] = String(header || '').split(';');
  const eq = pair.indexOf('=');
  if (eq < 1) return null;
  const cookie = { name: pair.slice(0, eq).trim(), value: pair.slice(eq + 1).trim(), url };
  for (const a of attrs) {
    const [k, v = ''] = a.split('=').map((x) => x.trim());
    if (/^max-age$/i.test(k) && Number(v) > 0) cookie.expires = Math.floor(Date.now() / 1000) + Number(v);
    if (/^expires$/i.test(k) && !cookie.expires && !Number.isNaN(Date.parse(v))) cookie.expires = Math.floor(Date.parse(v) / 1000);
  }
  return cookie;
}

// Headers curl must work out for itself, or that would make the answer unusable here:
// a compressed body curl was not asked to unpack, or a "304 not modified" with no body.
const NOT_RELAYED = /^(?::|host$|connection$|content-length$|accept-encoding$|if-|range$|proxy-)/i;

/** The page's own request headers, as curl() wants them: a relay should change as little as it can. */
function relayHeaders(sent) {
  const headers = { 'User-Agent': sent['user-agent'] || UA };
  for (const [k, v] of Object.entries(sent)) if (k !== 'user-agent' && !NOT_RELAYED.test(k)) headers[k] = v;
  return headers;
}

/**
 * Serve one plain-http request to the page through curl. The session proxy
 * only carries https, so a browser behind it cannot load an http page at all,
 * and the http-only sites are exactly the ones this audit exists to find.
 * Redirects are handed back to the browser so it always knows where it is, and
 * cookies pass both ways so the page behaves as it would for any visitor.
 */
async function fulfilFromCurl(route, env, view) {
  const req = route.request();
  const { net } = view;
  try {
    if (req.method() !== 'GET') return await route.abort('blockedbyclient');
    const file = path.join(env.tmpDir, `${process.pid}-${env.seq++}`);
    const r = await curl(req.url(), { out: file, follow: false, timeout: 15, headers: relayHeaders(await req.allHeaders()) });
    const bodyBytes = r.status ? await fs.readFile(file).catch(() => Buffer.alloc(0)) : null;
    await fs.rm(file, { force: true });
    if (!r.status) return await route.abort('failed');
    net.curlBytes += bodyBytes.length;
    net.viaCurl.add(req.url());
    // common.mjs keeps one value per header name, so only the last Set-Cookie of a response survives.
    const cookie = parseSetCookie(r.headers['set-cookie'], req.url());
    if (cookie) await view.context.addCookies([cookie]).catch(() => {});
    const pass = {};
    for (const k of ['content-type', 'location', 'last-modified', 'cache-control', 'expires', 'etag']) if (r.headers[k]) pass[k] = r.headers[k];
    await route.fulfill({ status: r.status, headers: pass, body: bodyBytes });
  } catch {
    // The page went away while we were fetching for it. Nothing to do.
    await route.abort('failed').catch(() => {});
  }
}

/** One browser context shaped like a phone or a desktop, wired to count what the page loads. */
async function openView(browser, mobile, env) {
  const shape = mobile
    ? { viewport: MOBILE, userAgent: PHONE_UA, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }
    : { viewport: DESKTOP };
  const context = await newContext(browser, { ...shape, serviceWorkers: 'block', acceptDownloads: false });
  const net = { requests: 0, bytes: 0, curlBytes: 0, viaCurl: new Set(), images: new Map(), mixed: false };
  const view = { context, page: null, net, mobile, opening: true };
  if (env.httpViaCurl) await context.route((url) => url.protocol === 'http:', (route) => fulfilFromCurl(route, env, view));
  // A page must never be able to stall the run with an alert or wander off into a new tab.
  context.on('page', (p) => {
    if (!view.opening) p.close().catch(() => {});
  });
  const page = (view.page = await context.newPage());
  view.opening = false;
  page.on('dialog', (d) => d.dismiss().catch(() => {}));
  page.on('request', () => net.requests++);
  page.on('response', (resp) => {
    if (resp.request().resourceType() === 'image') net.images.set(resp.url(), resp.status());
  });
  page.on('requestfailed', (req) => {
    if (req.resourceType() === 'image' && !/ERR_ABORTED/.test(req.failure()?.errorText || '')) net.images.set(req.url(), 0);
  });
  page.on('requestfinished', (req) => {
    if (net.viaCurl.has(req.url())) return;
    req.sizes().then((s) => (net.bytes += (s.responseBodySize || 0) + (s.responseHeadersSize || 0))).catch(() => {});
  });
  page.on('console', (msg) => {
    if (/Mixed Content/i.test(msg.text())) net.mixed = true;
  });
  return view;
}

/** The title and first words of the page, for a quick look at what came up. */
const glance = (page) =>
  within(page.evaluate(() => ({ title: document.title || '', text: ((document.body && document.body.innerText) || '').slice(0, 600) })), 2000);

/**
 * Some hosts show every new visitor a few seconds of "checking your browser"
 * and then reload into the real page. Give it the time a person would give it
 * and nothing else: we never try to answer a check. Returns true when the
 * check went away by itself.
 */
async function waitOutBrowserCheck(page, msLeft) {
  const isCheck = async () => {
    const g = await glance(page);
    return Boolean(g && g.text.length < 600 && detectBotWall({ title: g.title, text: g.text }) === 'browser check');
  };
  if (!(await isCheck())) return false;
  const until = Date.now() + Math.min(9000, msLeft() - 11000);
  while (Date.now() < until) {
    await sleep(600);
    if (!(await isCheck())) {
      await page.waitForLoadState('load', { timeout: Math.max(1000, Math.min(8000, msLeft() - 8000)) }).catch(() => {});
      return true;
    }
  }
  return false;
}

/**
 * Open `url` in a view, wait for it to finish (or for the time to run out),
 * read the facts and take the screenshot. Never throws: a failure comes back
 * as { error }.
 */
async function loadView(view, url, shotFile, msLeft) {
  const { page, net } = view;
  const result = { status: null, headers: {}, facts: null, shot: null, loadTimeout: false, wallMs: null, error: null, finalUrl: null };
  const started = Date.now();
  try {
    const resp = await page.goto(url, { waitUntil: 'commit', timeout: Math.max(2000, Math.min(14000, msLeft() - 9000)) });
    result.status = resp ? resp.status() : null;
    result.headers = resp ? resp.headers() : {};
  } catch (e) {
    result.error = String(e.message || e).split('\n')[0];
    return result;
  }
  try {
    await page.waitForLoadState('load', { timeout: Math.max(1000, Math.min(16000, msLeft() - 8000)) });
  } catch {
    result.loadTimeout = true;
  }
  result.wallMs = Date.now() - started;
  if (await waitOutBrowserCheck(page, msLeft)) result.status = 200;
  // Late layout, web fonts and sliders settle in the first moments after load.
  await sleep(Math.max(0, Math.min(900, msLeft() - 7000)));

  const frames = page.frames();
  const facts = await within(frames[0].evaluate(collectFacts), Math.min(5000, msLeft() - 3000));
  if (facts) {
    const home = siteDomain(hostOf(facts.url));
    for (const f of frames.slice(1, 8)) {
      if (siteDomain(hostOf(f.url())) !== home) continue;
      const child = await within(f.evaluate(collectFacts), 1500);
      if (child) mergeFrameFacts(facts, child);
    }
  }
  result.facts = facts;
  result.finalUrl = page.url();
  if (shotFile && msLeft() > 2500) {
    const ok = await within(page.screenshot({ path: shotFile, animations: 'disabled', caret: 'hide', timeout: 6000 }).then(() => true), Math.min(6500, msLeft() - 1500), false);
    if (ok) result.shot = shotFile;
  }
  result.net = net;
  return result;
}

/** Read the contact page for the things a home page often leaves out: the email address and the form. */
async function readContactPage(view, url, msLeft) {
  view.opening = true;
  const page = await view.context.newPage().finally(() => (view.opening = false));
  page.on('dialog', (d) => d.dismiss().catch(() => {}));
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: Math.max(1500, Math.min(6000, msLeft() - 2500)) });
    await sleep(Math.max(0, Math.min(500, msLeft() - 2500)));
    return await within(page.evaluate(collectFacts), Math.min(2500, msLeft() - 800));
  } catch {
    return null;
  } finally {
    await page.close().catch(() => {});
  }
}

// ---------------------------------------------------------------------------
// Step 3: turn what was seen into the audit
// ---------------------------------------------------------------------------

/** The smallest text size that a real share of the words use, and the commonest one. */
function fontStats(sizes) {
  const rows = Object.entries(sizes || {}).map(([px, n]) => [Number(px), n]).sort((a, b) => a[0] - b[0]);
  const total = rows.reduce((n, r) => n + r[1], 0);
  if (!total) return { min: null, body: null };
  let run = 0;
  let min = rows[0][0];
  for (const [px, n] of rows) {
    run += n;
    min = px;
    // One line of small print is not "the text is tiny": a tenth of the words is.
    if (run >= total * 0.1) break;
  }
  const body = rows.reduce((best, r) => (r[1] > best[1] ? r : best))[0];
  return { min, body };
}

/** Pictures the page shows as broken: finished loading, nothing to draw, and the fetch failed. */
function countBrokenImages(images, fetched) {
  const bad = new Set();
  for (const img of images || []) {
    if (!img.complete || img.nw > 0) continue;
    const status = fetched.get(img.src);
    if (status === undefined ? !/\.svg(\?|$)/i.test(img.src) : status === 0 || status >= 400) bad.add(img.src);
  }
  return bad.size;
}

/** Which builder or system the page came from: [builder, generator]. */
function describeTech(facts) {
  const gens = facts.generators || [];
  const m = facts.markers || {};
  const hosted = ['wix', 'squarespace', 'weebly', 'godaddy', 'shopify', 'webflow', 'jimdo', 'duda', 'ionos', 'webnode', 'site123', 'strikingly', 'google sites'];
  const names = { wix: 'Wix', squarespace: 'Squarespace', weebly: 'Weebly', godaddy: 'GoDaddy', shopify: 'Shopify', webflow: 'Webflow', jimdo: 'Jimdo', duda: 'Duda', ionos: 'IONOS MyWebsite', webnode: 'Webnode', site123: 'SITE123', strikingly: 'Strikingly', 'google sites': 'Google Sites' };
  const builder = hosted.find((k) => m[k]);
  // Page-builder plugins announce themselves too. The system underneath is the useful answer.
  let generator = gens.find((g) => !/elementor|wpbakery|slider revolution|site kit|woocommerce|powered by/i.test(g)) || gens[0] || null;
  if (!generator && m.wordpress) generator = 'WordPress';
  if (!generator && m.joomla) generator = 'Joomla';
  if (!generator && m.drupal) generator = 'Drupal';
  if (!generator && m.dreamweaver) generator = 'Dreamweaver';
  return { builder: builder ? names[builder] : null, generator: generator ? generator.slice(0, 80) : null };
}

/** Fill the audit from a measured page. `m` is the phone view, `d` the desktop view (either may be missing). */
function applyMeasurements(audit, m, d, contact) {
  const mf = m?.facts;
  const df = d?.facts;
  const any = df || mf;
  const siteHost = hostOf(audit.final_url || audit.url);

  if (mf) {
    const adapts = viewportAdapts(mf.viewport_content);
    const scale = Math.min(1, MOBILE.width / Math.max(mf.layout_width, MOBILE.width));
    const fonts = fontStats(mf.font_sizes);
    audit.mobile = {
      viewport_meta: adapts,
      overflow_px: Math.max(0, Math.round(mf.page_width - MOBILE.width)),
      min_font_px: fonts.min === null ? null : Math.round(fonts.min * scale * 10) / 10,
      small_tap_targets: mf.taps.filter(([w, h]) => Math.min(w, h) * scale < 15).length,
      // Beyond the contract: the numbers behind the sentence the owner reads.
      viewport_content: mf.viewport_content, layout_width: mf.layout_width,
      body_font_px: fonts.body === null ? null : Math.round(fonts.body * scale * 10) / 10,
    };
    audit.load_ms = mf.load_event_ms ?? m.wallMs;
    audit.requests = m.net.requests;
    audit.bytes = m.net.bytes + m.net.curlBytes;
    audit.signals.load_timeout = m.loadTimeout;
    audit.broken_images = countBrokenImages(mf.images, m.net.images);
  }
  if (any) {
    const t = describeTech(any);
    const layoutW = Math.max(any.layout_width, 1);
    audit.tech = {
      generator: t.generator, builder: t.builder, jquery: any.jquery,
      // "Laid out with tables" means most of the words sit in cells of a table that spans the page.
      table_layout: any.text_chars > 200 && any.cell_chars / any.text_chars >= 0.6 && any.table_width / layoutW >= 0.5,
      flash: any.flash,
      frames: any.frames, old_tags: any.old_tags, doctype: any.doctype,
    };
    if (audit.broken_images === null) audit.broken_images = countBrokenImages(any.images, (d || m).net.images);
    audit.mixed_content = Boolean(audit.https && ((mf?.insecure_refs || 0) + (df?.insecure_refs || 0) > 0 || m?.net.mixed || d?.net.mixed));
    audit.signals.under_construction = any.under_construction || mf?.under_construction || null;
    audit.signals.lorem_ipsum = Boolean(any.lorem || mf?.lorem);
  }

  const pages = [df, mf, contact].filter(Boolean);
  const text = pages.map((p) => p.text).join('\n');
  const mailtos = pages.flatMap((p) => p.mailtos);
  const tels = pages.flatMap((p) => p.tels);
  audit.copyright_year = findCopyrightYear([df, mf].filter(Boolean).map((p) => p.text).join('\n'));
  audit.emails = cleanEmails([...mailtos, ...extractEmails(text)], siteHost);
  audit.phones = extractPhones(text, tels);
  audit.socials = pickSocials(pages.flatMap((p) => p.hrefs));
  audit.has_form = pages.some((p) => p.has_form);
  // Judged on the home page as a phone shows it: that is where a customer decides to ring.
  audit.signals.tel_link = (mf || any) ? (mf || any).tels.length > 0 : null;
  audit.signals.mailto = mailtos.length > 0;
}

// ---------------------------------------------------------------------------
// One site, start to finish
// ---------------------------------------------------------------------------

const DEAD_WORDS = {
  dns: 'The web address on the listing does not lead anywhere: the domain could not be found',
  cert: "Visitors get a full-page security warning instead of the site: its certificate",
  tls: 'Browsers cannot make a secure connection to the site',
  timeout: 'The site did not answer',
  refused: 'The site did not answer: its server turned the connection away',
  reset: 'The site did not answer: its server dropped the connection',
  unreachable: 'The site did not answer: its server could not be reached',
  loop: 'The address redirects in a circle and never shows a page',
  other: 'The site could not be loaded',
};

/** Mark the audit dead with one dated, factual sentence. */
function markDead(audit, reason, date) {
  audit.site_kind = 'dead';
  audit.worn = 100;
  audit.reasons = [`${reason} (checked ${longDate(date)})`];
}

/**
 * Audit one listed website. Everything here watches the clock: `msLeft()` is
 * what remains of the site's budget and every wait is cut to fit it.
 */
async function auditSite(job, env, audit, views) {
  const deadline = Date.now() + env.budgetMs;
  const msLeft = () => deadline - Date.now();
  const cls = classifyUrl(job.url);
  audit.site_kind = cls.kind;

  if (cls.kind === 'none' || cls.kind === 'social' || cls.kind === 'directory') {
    audit.reasons = [kindReason(cls.kind, cls)];
    if (cls.kind === 'social') audit.socials = pickSocials([cls.url]);
    return;
  }

  // 1. Does it answer at all?
  const p = await probe(cls.url, () => (msLeft() - 3000) / 1000);
  audit.signals.redirects = p.chain.length - 1;
  if (!p.ok) {
    if (p.failure.kind === 'proxy-denied') {
      audit.unsure = `The network policy of this session refused ${cls.host}, so the site was not checked. This is not retried: allow the host or look by hand.`;
      audit.site_kind = cls.kind;
      return;
    }
    audit.reachable = false;
    const words = DEAD_WORDS[p.failure.kind] || DEAD_WORDS.other;
    return markDead(audit, p.failure.kind === 'cert' ? `${words} ${p.failure.detail}` : words, env.date);
  }
  audit.final_url = p.url;
  audit.http_status = p.status;
  audit.reachable = p.status < 400;
  audit.https = p.url.startsWith('https:');
  if (p.notes?.certError) audit.signals.cert_error = p.notes.certError;
  if (p.notes?.listedBroken) audit.signals.listed_broken = p.notes.listedBroken;
  const lm = p.headers['last-modified'] && new Date(p.headers['last-modified']);
  if (lm && !Number.isNaN(lm.getTime())) audit.last_modified = lm.toISOString().slice(0, 10);

  // The address may only be a forwarder to a page on someone else's platform.
  const landed = classifyUrl(p.url);
  if (landed.kind === 'social' || landed.kind === 'directory') {
    audit.site_kind = landed.kind;
    audit.reasons = [`Their web address only forwards to a ${landed.label}`];
    if (landed.kind === 'social') audit.socials = pickSocials([p.url]);
    return;
  }
  if (landed.kind === 'free-builder') audit.site_kind = 'free-builder';
  if (p.status === 404 || p.status === 410) return markDead(audit, `The address answers with a "not found" page (HTTP ${p.status})`, env.date);

  // 2. Load it as a phone and as a desktop, side by side so both fit in the time allowed.
  const secure = audit.https ? null : within(httpsWorks(p.url), 7000, false);
  const browser = await env.browser();
  const [mv, dv] = await Promise.all([openView(browser, true, env), openView(browser, false, env)]);
  views.push(mv, dv);
  const base = path.join(env.outDir, keyHash(job.key));
  const [m, d] = await Promise.all([
    loadView(mv, p.url, `${base}-mobile.png`, msLeft),
    loadView(dv, p.url, `${base}-desktop.png`, msLeft),
  ]);
  if (secure) audit.signals.https_available = await secure;
  audit.shots = { mobile: m.shot, desktop: d.shot };
  const seen = d.facts ? d : m.facts ? m : null;

  if (!seen) {
    const err = classifyFetchError(m.error || d.error || '');
    if (detectBotWall({ status: p.status, headers: p.headers, text: p.body.slice(0, 4000) })) {
      audit.unsure = `The site refused an automated visit (HTTP ${p.status}), which says nothing about what a customer sees. Look by hand.`;
    } else if (p.status >= 400) {
      markDead(audit, `The address answers with an error page (HTTP ${p.status})`, env.date);
    } else {
      audit.unsure = `The server answered (HTTP ${p.status}) but the page would not open in the browser (${err.detail}). Run it again or look by hand.`;
    }
    return;
  }

  // 3. What did the browser end up looking at?
  audit.final_url = seen.finalUrl || p.url;
  audit.https = audit.final_url.startsWith('https:');
  audit.http_status = seen.status ?? p.status;
  audit.reachable = audit.http_status < 400;
  const facts = seen.facts;
  const wall = detectBotWall({ status: audit.http_status, headers: seen.headers, title: facts.title, text: facts.text });
  if (wall && (audit.http_status >= 400 || facts.text_chars < 1500)) {
    audit.unsure = `The site answered an automated visit with a ${wall}, which says nothing about what a customer sees. Look by hand.`;
    return;
  }

  let contact = null;
  audit.signals.contact_page = 'none';
  const contactUrl = (facts.contact_links || []).find((u) => siteDomain(hostOf(u)) === siteDomain(hostOf(audit.final_url)) && u.split('#')[0] !== audit.final_url.split('#')[0]);
  if (contactUrl && audit.http_status < 400) {
    if (msLeft() > 5000) contact = await readContactPage(dv, contactUrl, msLeft);
    audit.signals.contact_page = contact ? contactUrl : null;
  }
  applyMeasurements(audit, m.facts ? m : null, d.facts ? d : null, contact);

  if (audit.http_status >= 400) return markDead(audit, `The address answers with an error page (HTTP ${audit.http_status})`, env.date);
  const deadPage = detectDeadPage({ title: facts.title, text: facts.text, html: p.body, finalUrl: audit.final_url });
  if (deadPage) return markDead(audit, deadPage.reason, env.date);
  if (facts.text_chars === 0 && !facts.images.length) {
    if (p.body.replace(/<[^>]+>/g, '').trim().length < 200) return markDead(audit, 'The address loads a blank page', env.date);
    audit.unsure = 'The page came up blank in the browser although the server sent content. Run it again or look by hand.';
    return;
  }

  const final = classifyUrl(audit.final_url);
  if (final.kind === 'social' || final.kind === 'directory') {
    audit.site_kind = final.kind;
    audit.reasons = [`Their web address only forwards to a ${final.label}`];
    return;
  }
  const scored = scoreWorn(audit, { today: env.date });
  audit.worn = scored.worn;
  audit.worn_parts = scored.parts;
  audit.reasons = scored.reasons;
  if (audit.signals.listed_broken) audit.reasons.unshift(`The address on the listing does not work as written: ${audit.signals.listed_broken}`);
  if (final.kind === 'free-builder' || audit.site_kind === 'free-builder') {
    audit.site_kind = 'free-builder';
    audit.reasons.unshift(kindReason('free-builder', final.kind === 'free-builder' ? final : cls));
  } else {
    audit.site_kind = 'site';
  }
}

/**
 * Audit one job and always come back with an audit. A site that hangs, crashes
 * the page or throws something unexpected costs its own result and nothing else.
 */
async function auditOne(job, env) {
  const live = blankAudit(job, env.date);
  const views = [];
  const work = auditSite(job, env, live, views).then(
    () => 'done',
    (e) => {
      live.unsure = `The check itself failed (${String(e.message || e).split('\n')[0].slice(0, 160)}). Run it again.`;
      return 'failed';
    }
  );
  const outcome = await within(work, env.budgetMs + 2000, 'late');
  // Work that overran is still running: take a copy so it cannot change the result behind our back.
  const audit = outcome === 'late' ? structuredClone(live) : live;
  if (outcome === 'late' && audit.worn === null && !audit.unsure && audit.site_kind !== 'dead') {
    audit.unsure = `Ran out of time (${Math.round(env.budgetMs / 1000)} seconds) before the page could be measured. Run it again.`;
  }
  await Promise.all(views.map((v) => within(v.context.close(), 4000)));
  if (audit.unsure) {
    // No verdict means no score: rank.mjs must not mistake this for a fine site or a dead one.
    audit.worn = null;
    audit.reasons = [];
    if (audit.site_kind === 'dead' || audit.site_kind === 'none') audit.site_kind = 'site';
  }
  return audit;
}

// ---------------------------------------------------------------------------
// The run
// ---------------------------------------------------------------------------

/** Read the jobs from --in (candidates) or --url (plain addresses). */
async function readJobs(args) {
  if (args.url && args.url !== true) {
    return [args.url, ...args._].map((u) => ({ key: `url:${normaliseUrl(u) || u}`, url: u, name: hostOf(normaliseUrl(u) || '') || u }));
  }
  if (!args.in || args.in === true) throw new Error('Give --in candidates.json or --url URL. Run with --help for the options.');
  const data = await readJson(args.in).catch((e) => {
    throw new Error(`Cannot read ${args.in} (${e.code || e.message}). Run find.mjs first, or check the path.`);
  });
  const list = Array.isArray(data) ? data : data.candidates;
  if (!Array.isArray(list)) throw new Error(`${args.in} has no "candidates" array. It should be the output of find.mjs.`);
  const wanted = typeof args.keys === 'string' ? new Set(args.keys.split(',').map((k) => k.trim())) : null;
  const jobs = list.filter((c) => c && c.key && (!wanted || wanted.has(c.key))).map((c) => ({ key: c.key, url: c.website || null, name: c.name || c.key }));
  if (wanted && jobs.length < wanted.size) log(`warning: ${wanted.size - jobs.length} of the --keys are not in ${args.in}`);
  return jobs;
}

/** The repository is public: refuse to put anything about a real business inside it. */
async function assertOutsideRepo(dir) {
  let root = SKILL_DIR;
  for (let i = 0; i < 6 && !(await exists(path.join(root, '.git'))); i++) root = path.dirname(root);
  const rel = path.relative(root, path.resolve(dir));
  if (!rel.startsWith('..') && !path.isAbsolute(rel)) {
    throw new Error(`Refusing to write audits to ${dir}: it is inside the repository, which is public. Set PROSPECTOR_WORK or pass --out a folder outside it.`);
  }
}

/** Run the jobs `concurrency` at a time. Two candidates with the same website share one audit. */
async function runAll(jobs, env, { concurrency, force }) {
  const results = new Array(jobs.length);
  const byUrl = new Map();
  let next = 0;
  let done = 0;
  async function worker() {
    for (;;) {
      const i = next++;
      if (i >= jobs.length) return;
      const job = jobs[i];
      const file = path.join(env.outDir, `${keyHash(job.key)}.json`);
      const cached = force ? null : await readJson(file, null);
      let audit;
      if (cached && cached.audited_on === env.date && cached.url === (job.url || null) && !cached.unsure) {
        audit = cached;
      } else {
        const same = job.url && byUrl.get(normaliseUrl(job.url));
        audit = same ? { ...(await same), key: job.key, url: job.url } : null;
        if (!audit) {
          const pending = auditOne(job, env);
          if (job.url) byUrl.set(normaliseUrl(job.url), pending);
          audit = await pending;
        }
        await writeJson(file, audit);
      }
      results[i] = audit;
      done++;
      const verdict = audit.unsure ? 'unsure' : audit.site_kind === 'site' || audit.site_kind === 'free-builder' ? `${audit.site_kind} worn ${audit.worn}` : audit.site_kind;
      log(`[${done}/${jobs.length}] ${job.name}: ${verdict}`);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, jobs.length) }, worker));
  return results;
}

async function main() {
  const args = parseArgs();
  if (args.help) {
    process.stdout.write(HELP);
    return;
  }
  const jobs = await readJobs(args);
  const date = today();
  const outDir = path.resolve(typeof args.out === 'string' ? args.out : path.join(WORK, 'runs', date, 'audits'));
  await assertOutsideRepo(outDir);
  await fs.mkdir(outDir, { recursive: true });
  const tmpDir = path.join(WORK, 'tmp', `audit-${process.pid}`);
  await fs.mkdir(tmpDir, { recursive: true });

  const via = typeof args['http-via'] === 'string' ? args['http-via'] : 'auto';
  if (!['auto', 'curl', 'browser'].includes(via)) throw new Error(`--http-via must be auto, curl or browser, not "${via}".`);
  const proxied = Boolean(process.env.HTTPS_PROXY || process.env.https_proxy);

  // One browser for the run, started on first need and restarted if a page takes it down.
  let browser = null;
  const env = {
    date, outDir, tmpDir, seq: 0,
    budgetMs: Math.max(10, Math.min(120, Number(args.budget) || 30)) * 1000,
    httpViaCurl: via === 'curl' || (via === 'auto' && proxied),
    async browser() {
      if (!browser || !browser.isConnected()) {
        browser = await launchBrowser().catch((e) => {
          throw new Error(`Could not start Chromium (${String(e.message).split('\n')[0]}). Playwright must already be installed; do not run "playwright install".`);
        });
      }
      return browser;
    },
  };
  const concurrency = Math.max(1, Math.min(6, Number(args.concurrency) || 3));
  log(`auditing ${jobs.length} candidate(s), ${concurrency} at a time, into ${outDir}`);
  try {
    const audits = await runAll(jobs, env, { concurrency, force: Boolean(args.force) });
    await new Promise((done) => process.stdout.write(JSON.stringify({ audits }, null, 2) + '\n', done));
  } finally {
    if (browser) await within(browser.close(), 5000);
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  // A page torn down mid-request can reject a promise nobody is waiting on. That must not end the run.
  process.on('unhandledRejection', (e) => log('ignored:', String(e?.message || e).split('\n')[0]));
  // Exit by hand: a page that never stops loading can keep the browser, and so this process, alive.
  main().then(
    () => process.exit(0),
    (e) => process.stdout.write(JSON.stringify({ error: String(e.message || e) }) + '\n', () => process.exit(1))
  );
}
