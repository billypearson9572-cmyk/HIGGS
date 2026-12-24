// What brand.mjs knows about reading a website: the functions that run inside
// the page, and the plain functions that turn what they return into research.
//
// Two halves:
//   1. In-page functions (scrollThrough, hideOverlays, probePage, isolate).
//      Playwright sends their source text to the browser, so each one is
//      self-contained: it must not use anything defined outside itself.
//   2. Pure helpers (everything else). No browser, no network, no disk, so
//      they can be tested on their own.
//
// Everything a page hands back is untrusted data. Nothing here evaluates it,
// and every list and string is capped so a hostile page cannot flood a run.
import { ukPhone } from './common.mjs';

// ---------------------------------------------------------------------------
// 1. In-page functions
// ---------------------------------------------------------------------------

/**
 * Scroll the whole page once so lazy images and scroll-triggered sections
 * load, then return to the top. Runs in the page.
 */
export async function scrollThrough(opts) {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const height = () =>
    Math.max(document.documentElement ? document.documentElement.scrollHeight : 0, document.body ? document.body.scrollHeight : 0);
  const step = Math.max(300, Math.round(window.innerHeight * 0.85));
  let y = 0;
  let steps = 0;
  while (y < height() && steps < opts.maxSteps) {
    window.scrollTo({ top: y, behavior: 'instant' });
    await sleep(opts.pause);
    y += step;
    steps++;
  }
  window.scrollTo({ top: height(), behavior: 'instant' });
  await sleep(opts.pause);
  // Native lazy loading only fires near the viewport, so ask for the rest outright.
  const pending = [];
  for (const img of document.images) {
    if (img.loading === 'lazy') img.loading = 'eager';
    if (!img.complete)
      pending.push(
        new Promise((r) => {
          img.addEventListener('load', r, { once: true });
          img.addEventListener('error', r, { once: true });
        }),
      );
  }
  await Promise.race([Promise.all(pending), sleep(opts.imageWait)]);
  window.scrollTo({ top: 0, behavior: 'instant' });
  await sleep(150);
  return { height: height(), steps };
}

/**
 * Hide cookie banners and modal pop-ups so they do not cover the screenshots
 * or leak their colours into the brand palette. Nothing is clicked: consent is
 * neither given nor refused, the banner is just taken out of the picture.
 * Runs in the page. Returns what it hid.
 */
export function hideOverlays() {
  const hidden = [];
  const hide = (el, why) => {
    if (!el || el === document.body || el === document.documentElement || el.hasAttribute('data-vd-hidden')) return;
    el.setAttribute('data-vd-hidden', why);
    el.style.setProperty('display', 'none', 'important');
    hidden.push(why);
  };
  const idClass = (el) => `${el.id || ''} ${typeof el.className === 'string' ? el.className : el.getAttribute('class') || ''}`;
  const KNOWN = [
    '#onetrust-consent-sdk', '#onetrust-banner-sdk', '#CybotCookiebotDialog', '#CybotCookiebotDialogBodyUnderlay',
    '#cookie-law-info-bar', '.cky-consent-container', '.cky-overlay', '#cookie-notice', '#cookieConsent', '.cc-window',
    '.cc-banner', '#cmplz-cookiebanner-container', '.cmplz-cookiebanner', '#moove_gdpr_cookie_info_bar', '.cookie-banner',
    '.cookie-notice', '.cookie-consent', '.cookie-bar', '#cookie-bar', '#cookiescript_injected', '#usercentrics-root',
    '.sqs-cookie-banner-v2', '[data-hook="consent-banner-root"]', '#iubenda-cs-banner', '.osano-cm-window',
    '#gdpr-cookie-message', '#tarteaucitronRoot', '.eu-cookie-compliance-banner', '#sliding-popup', '#catapult-cookie-bar',
    '.wpgdprc-consent-bar', '#hs-eu-cookie-confirmation', '.termly-styles-root', '.pum-overlay', '.pum',
  ];
  for (const sel of KNOWN) {
    let found = [];
    try {
      found = document.querySelectorAll(sel);
    } catch {
      found = [];
    }
    for (const el of found) hide(el, `known ${sel}`);
  }
  // A short block that talks about cookies and offers an "OK" is a consent bar,
  // wherever it sits. Climb from the button to the smallest block that says so.
  const AGREE = /^(accept( all)?( cookies)?|ok(ay)?|i? ?agree|got it!?|allow( all)?( cookies)?|dismiss|understood|that'?s (fine|ok)|no problem|close)$/i;
  for (const btn of document.querySelectorAll('button, a, input[type="button"], input[type="submit"]')) {
    const label = (btn.value || btn.textContent || '').replace(/\s+/g, ' ').trim();
    if (!label || label.length > 24 || !AGREE.test(label)) continue;
    let box = btn.parentElement;
    for (let i = 0; i < 6 && box && box !== document.body; i++, box = box.parentElement) {
      const text = (box.textContent || '').replace(/\s+/g, ' ');
      if (text.length > 900) break;
      if (/\bcookies?\b|\bGDPR\b/i.test(text)) {
        hide(box, 'cookie bar');
        break;
      }
    }
  }
  // Anything pinned over the page like a modal.
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  for (const el of document.querySelectorAll('body *')) {
    if (el.hasAttribute('data-vd-hidden')) continue;
    const cs = getComputedStyle(el);
    if (cs.position !== 'fixed' || cs.display === 'none' || cs.visibility === 'hidden') continue;
    const r = el.getBoundingClientRect();
    if (r.width < 120 || r.height < 30) continue;
    const text = (el.textContent || '').replace(/\s+/g, ' ').slice(0, 700);
    const talksCookies = /\bcookies?\b|\bGDPR\b/i.test(text) && text.length < 700;
    const z = parseInt(cs.zIndex, 10) || 0;
    const modalish =
      el.localName === 'dialog' ||
      el.getAttribute('role') === 'dialog' ||
      el.getAttribute('aria-modal') === 'true' ||
      /modal|pop-?up|overlay|lightbox|newsletter|subscribe|backdrop/i.test(idClass(el));
    const covers = r.width >= vw * 0.3 && r.height >= vh * 0.3;
    if (talksCookies) hide(el, 'cookie bar');
    else if (modalish && covers && z >= 10) hide(el, 'pop-up');
  }
  for (const d of document.querySelectorAll('dialog[open]')) hide(d, 'pop-up');
  // Pop-ups lock scrolling; give it back, or the full-page screenshot is one screen tall.
  if (hidden.length) {
    for (const el of [document.documentElement, document.body]) {
      if (el && getComputedStyle(el).overflowY === 'hidden') el.style.setProperty('overflow', 'visible', 'important');
    }
  }
  return hidden;
}

/**
 * Show one marked element on a transparent page (or put the page back).
 * Used to photograph an inline SVG logo with the site's own CSS applied but
 * without the header behind it. Runs in the page.
 */
export function isolate(arg) {
  const STYLE_ID = 'vd-isolate-style';
  const root = document.documentElement;
  if (!arg.on) {
    root.classList.remove('vd-isolate');
    for (const el of document.querySelectorAll('.vd-keep')) el.classList.remove('vd-keep');
    return true;
  }
  const target = document.querySelector(`[data-vd-logo="${arg.mark}"]`);
  if (!target) return false;
  if (!document.getElementById(STYLE_ID)) {
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent =
      'html.vd-isolate, html.vd-isolate body, html.vd-isolate body * { background: transparent !important; box-shadow: none !important; ' +
      'border-color: transparent !important; visibility: hidden !important; text-shadow: none !important; }' +
      'html.vd-isolate .vd-keep, html.vd-isolate .vd-keep * { visibility: visible !important; }';
    (document.head || root).appendChild(style);
  }
  target.classList.add('vd-keep');
  root.classList.add('vd-isolate');
  return true;
}

/**
 * Read everything brand.mjs wants from one document in a single pass: text by
 * section, tables, links, meta, JSON-LD, logo candidates, painted colours,
 * fonts and pictures. Runs in the page (and in each same-site frame).
 *
 * Each part is wrapped so one odd page structure costs that part only.
 */
export function probePage(opts) {
  const MAX = { links: 700, images: 400, blocks: 1500, elements: 9000, ...(opts || {}) };
  const out = { url: location.href, base: document.baseURI, errors: [] };
  const attempt = (name, fn, fallback) => {
    try {
      return fn();
    } catch (e) {
      out.errors.push(`${name}: ${String((e && e.message) || e).slice(0, 160)}`);
      return fallback;
    }
  };
  const clip = (s, n) => {
    const t = String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
    return t.length > n ? `${t.slice(0, n - 1)}…` : t;
  };
  // Like clip, but keeps line breaks: addresses and footers read line by line.
  const lines = (s, n) => {
    const t = String(s == null ? '' : s)
      .replace(/[ \t\u00a0]+/g, ' ')
      .replace(/ ?\n ?/g, '\n')
      .replace(/\n{2,}/g, '\n')
      .trim();
    return t.length > n ? `${t.slice(0, n - 1)}…` : t;
  };
  const abs = (u) => {
    if (!u) return null;
    try {
      return new URL(String(u).trim(), document.baseURI).href;
    } catch {
      return null;
    }
  };
  const idClass = (el) => `${el.id || ''} ${typeof el.className === 'string' ? el.className : (el.getAttribute && el.getAttribute('class')) || ''}`.trim();
  const styleOf = (el) => getComputedStyle(el);
  const docW = () => Math.max(document.documentElement.scrollWidth, window.innerWidth);
  const pageRect = (el) => {
    const r = el.getBoundingClientRect();
    return { x: Math.round(r.left + window.scrollX), y: Math.round(r.top + window.scrollY), w: Math.round(r.width), h: Math.round(r.height) };
  };
  const hiddenByStyle = (cs) => cs.display === 'none' || cs.visibility === 'hidden' || cs.visibility === 'collapse';
  // Rendered with some size, somewhere on the page (not parked off-canvas).
  const shown = (el) => {
    if (hiddenByStyle(styleOf(el))) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    if (r.right + window.scrollX < 0 || r.left + window.scrollX > docW() + 50) return false;
    return true;
  };
  // The element that actually carries the text (builders wrap headings in styled spans).
  const textHolder = (el) => {
    let cur = el;
    for (let i = 0; i < 6; i++) {
      const kids = [...cur.children].filter((k) => (k.textContent || '').trim());
      if (kids.length !== 1) break;
      const all = (cur.textContent || '').trim().length;
      if (!all || (kids[0].textContent || '').trim().length / all < 0.9) break;
      cur = kids[0];
    }
    return cur;
  };

  // ----- which part of the page an element belongs to -----
  const RE_FOOT = /(^|[\s_-])(footer|colophon|site-?info)([\s_-]|$)/i;
  const RE_NAV = /(^|[\s_-])(nav|navbar|navigation|main-?menu|menu|menubar)([\s_-]|$)/i;
  const RE_HEAD = /(^|[\s_-])(header|masthead|top-?bar|branding)([\s_-]|$)/i;
  const linkHeavy = (el) => {
    const all = (el.textContent || '').replace(/\s+/g, '').length;
    if (!all) return false;
    let inLinks = 0;
    let n = 0;
    for (const a of el.querySelectorAll('a')) {
      inLinks += (a.textContent || '').replace(/\s+/g, '').length;
      n++;
    }
    return n >= 2 && inLinks / all >= 0.6;
  };
  const ownRegion = (el) => {
    const tag = el.localName;
    const role = (el.getAttribute('role') || '').toLowerCase();
    if (tag === 'footer' || role === 'contentinfo') return el.closest('article') ? null : 'footer';
    if (tag === 'nav' || role === 'navigation') return 'nav';
    if (tag === 'header' || role === 'banner') return el.closest('article, main') ? null : 'header';
    const ic = idClass(el);
    if (!ic) return null;
    if (RE_FOOT.test(ic)) return 'footer';
    // A class called "menu" is a navigation bar on a roofer's site and the food list on a cafe's.
    if (RE_NAV.test(ic)) return linkHeavy(el) ? 'nav' : null;
    if (RE_HEAD.test(ic)) return el.getBoundingClientRect().top + window.scrollY < 300 ? 'header' : null;
    return null;
  };
  const regionCache = new WeakMap();
  const ownCache = new WeakMap();
  const ownRegionCached = (el) => {
    if (!ownCache.has(el)) ownCache.set(el, ownRegion(el));
    return ownCache.get(el);
  };
  const regionOf = (el) => {
    const chain = [];
    let cur = el;
    let found = 'main';
    while (cur && cur.nodeType === 1) {
      if (regionCache.has(cur)) {
        found = regionCache.get(cur);
        break;
      }
      const own = ownRegionCached(cur);
      chain.push(cur);
      if (own) {
        found = own;
        break;
      }
      cur = cur.parentElement;
    }
    for (const c of chain) regionCache.set(c, found);
    return found;
  };

  // ----- colours -----
  const colourCache = new Map();
  let cctx = null;
  const rgba = (str) => {
    if (!str) return null;
    if (colourCache.has(str)) return colourCache.get(str);
    let v = null;
    const m = str.match(/^rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/);
    if (m) {
      const a = m[4] === undefined ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
      v = [Math.round(+m[1]), Math.round(+m[2]), Math.round(+m[3]), a];
    } else {
      // oklch(), color-mix() and friends: let the browser resolve them.
      try {
        if (!cctx) {
          const c = document.createElement('canvas');
          c.width = c.height = 1;
          cctx = c.getContext('2d', { willReadFrequently: true });
        }
        cctx.clearRect(0, 0, 1, 1);
        cctx.fillStyle = '#000';
        cctx.fillStyle = str;
        cctx.fillRect(0, 0, 1, 1);
        const d = cctx.getImageData(0, 0, 1, 1).data;
        v = [d[0], d[1], d[2], d[3] / 255];
      } catch {
        v = null;
      }
    }
    colourCache.set(str, v);
    return v;
  };
  const hex = (c) => `#${[c[0], c[1], c[2]].map((n) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0')).join('')}`;

  // What is painted behind an element: the header colour, or a photograph.
  const backdrop = (el) => {
    const r = el.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    if (x >= 0 && y >= 0 && x <= window.innerWidth && y <= window.innerHeight) {
      let reached = false;
      for (const e of document.elementsFromPoint(x, y)) {
        if (e === el || el.contains(e)) {
          reached = true;
          continue;
        }
        if (!reached && !e.contains(el)) continue; // drawn above the element, not behind it
        const cs = styleOf(e);
        if (e.localName === 'img' || e.localName === 'video' || e.localName === 'canvas' || (cs.backgroundImage || '').includes('url('))
          return { hex: null, image: true };
        const c = rgba(cs.backgroundColor);
        if (c && c[3] >= 0.5) return { hex: hex(c), image: false };
      }
      return { hex: '#ffffff', image: false };
    }
    for (let p = el.parentElement; p; p = p.parentElement) {
      const cs = styleOf(p);
      if ((cs.backgroundImage || '').includes('url(')) return { hex: null, image: true };
      const c = rgba(cs.backgroundColor);
      if (c && c[3] >= 0.5) return { hex: hex(c), image: false };
    }
    return { hex: '#ffffff', image: false };
  };

  // ----- head -----
  out.title = clip(document.title, 300);
  out.lang = document.documentElement.getAttribute('lang') || null;
  const metaContent = (sel, attr = 'content') => {
    const el = document.querySelector(sel);
    return el ? clip(el.getAttribute(attr) || '', 600) || null : null;
  };
  out.meta = attempt(
    'meta',
    () => ({
      description: metaContent('meta[name="description" i]'),
      generator: metaContent('meta[name="generator" i]'),
      viewport: metaContent('meta[name="viewport" i]'),
      theme_color: metaContent('meta[name="theme-color" i]'),
      canonical: abs(metaContent('link[rel="canonical" i]', 'href')),
      og: {
        title: metaContent('meta[property="og:title" i]'),
        description: metaContent('meta[property="og:description" i]'),
        site_name: metaContent('meta[property="og:site_name" i]'),
        image: abs(metaContent('meta[property="og:image" i]')),
      },
      twitter_image: abs(metaContent('meta[name="twitter:image" i]')),
    }),
    {},
  );
  out.icons = attempt(
    'icons',
    () =>
      [...document.querySelectorAll('link[rel~="icon" i], link[rel^="apple-touch-icon" i], link[rel="mask-icon" i]')]
        .slice(0, 20)
        .map((l) => ({ rel: (l.getAttribute('rel') || '').toLowerCase(), href: abs(l.getAttribute('href')), sizes: l.getAttribute('sizes') || null }))
        .filter((i) => i.href),
    [],
  );
  out.jsonld = attempt(
    'jsonld',
    () => [...document.querySelectorAll('script[type="application/ld+json" i]')].slice(0, 20).map((s) => (s.textContent || '').slice(0, 60000)),
    [],
  );
  out.platform = attempt(
    'platform',
    () => {
      const hosts = new Set();
      for (const el of [...document.querySelectorAll('script[src], link[rel~="stylesheet"][href], img[src]')].slice(0, 400)) {
        try {
          hosts.add(new URL(el.getAttribute('src') || el.getAttribute('href'), document.baseURI).hostname);
        } catch {
          /* not a URL */
        }
      }
      const has = (sel) => !!document.querySelector(sel);
      return {
        hosts: [...hosts].slice(0, 80),
        wp: has('link[href*="/wp-content/"], script[src*="/wp-content/"], script[src*="/wp-includes/"], img[src*="/wp-content/"]'),
        wix: has('#SITE_CONTAINER, [data-mesh-id], wix-image, wow-image'),
        squarespace: has('[class*="sqs-"], [data-controller*="Squarespace"]'),
        webflow: document.documentElement.hasAttribute('data-wf-site'),
        frameset: has('frameset'),
        tables: document.querySelectorAll('table').length,
        font_tags: document.querySelectorAll('font').length,
        body_class: clip(document.body ? idClass(document.body) : '', 200),
      };
    },
    {},
  );

  // ----- links -----
  out.links = attempt(
    'links',
    () => {
      const list = [];
      const seen = new Set();
      for (const a of document.querySelectorAll('a[href], area[href]')) {
        if (list.length >= MAX.links) break;
        const raw = (a.getAttribute('href') || '').trim();
        if (!raw || raw.startsWith('#') || /^javascript:/i.test(raw)) continue;
        const href = abs(raw);
        if (!href) continue;
        const img = a.querySelector('img[alt]');
        const text =
          clip(a.textContent, 100) ||
          clip(a.getAttribute('aria-label') || a.getAttribute('title') || a.getAttribute('alt') || (img && img.getAttribute('alt')) || '', 100);
        const key = `${href}|${text}`;
        if (seen.has(key)) continue;
        seen.add(key);
        list.push({ href, text, region: regionOf(a), y: Math.round(a.getBoundingClientRect().top + window.scrollY) });
      }
      return list;
    },
    [],
  );

  // ----- text: headings with what sits under them, and real tables -----
  const text = attempt(
    'text',
    () => {
      const blocks = [];
      const tables = [];
      const listMeta = {};
      const SKIP = new Set([
        'script', 'style', 'noscript', 'template', 'svg', 'canvas', 'iframe', 'frame', 'frameset', 'object', 'embed', 'video',
        'audio', 'select', 'option', 'textarea', 'input', 'button', 'head', 'map', 'area', 'link', 'meta', 'datalist', 'img',
        'hr', 'source', 'track', 'title',
      ]);
      // Collapsed answers, tab panels and slides are content a visitor can reach, so they are read even while hidden.
      const REVEAL = /accordion|collaps|tab-?pane|tab-?panel|tab-?content|tabpanel|faq|toggle|expand|slide|carousel|swiper|slick|read-?more/i;
      const BLOCKY = /^(block|flex|grid|list-item|table|table-row|table-cell|table-caption|table-row-group|table-header-group|table-footer-group|flow-root)$/;
      const MENUISH = /(^|[\s_-])(menu|nav|breadcrumbs?|pagination|social|share|tags?|sub-?menu)([\s_-]|$)/i;
      let buf = '';
      let linkChars = 0;
      let links = 0;
      let maxSize = 0;
      let chars = 0;
      let boldChars = 0;
      let inLink = 0;
      let listId = 0;
      let itemDepth = 0;
      const listStack = [];
      const take = () => {
        const t = buf
          .replace(/[ \t\u00a0]+/g, ' ')
          .replace(/ ?\n ?/g, '\n')
          .replace(/\n{3,}/g, '\n\n')
          .trim();
        const stats = { links, linkChars, size: maxSize, bold: chars > 0 && boldChars / chars > 0.9 };
        buf = '';
        linkChars = 0;
        links = 0;
        maxSize = 0;
        chars = 0;
        boldChars = 0;
        return { t, stats };
      };
      const flush = () => {
        const { t, stats } = take();
        if (t.length < 2 || blocks.length >= MAX.blocks) return;
        if (itemDepth > 0 && listStack.length) {
          blocks.push({ k: 'li', list: listStack[listStack.length - 1], text: clip(t, 400), ...stats });
          return;
        }
        for (const part of t.split(/\n{2,}/)) {
          const p = clip(part, 1500);
          if (p.length >= 2) blocks.push({ k: 'p', text: p, ...stats });
        }
      };
      const addText = (node) => {
        const raw = node.nodeValue;
        if (!raw) return;
        const t = raw.replace(/\s+/g, ' ');
        if (t === ' ') {
          if (buf && !/\s$/.test(buf)) buf += ' ';
          return;
        }
        buf += t;
        const n = t.trim().length;
        chars += n;
        if (inLink) linkChars += n;
        const pe = node.parentElement;
        if (pe && n) {
          const cs = styleOf(pe);
          const fs = parseFloat(cs.fontSize) || 0;
          if (fs > maxSize) maxSize = fs;
          if ((parseInt(cs.fontWeight, 10) || 400) >= 600) boldChars += n;
        }
      };
      const isDataTable = (t) => {
        if (t.querySelector('table')) return false;
        const rows = [...(t.rows || [])];
        if (rows.length < 2 || rows.length > 120) return false;
        let cells = 0;
        let cols = 0;
        let total = 0;
        let long = 0;
        for (const r of rows) {
          cols = Math.max(cols, r.cells.length);
          for (const c of r.cells) {
            cells++;
            const len = (c.textContent || '').replace(/\s+/g, ' ').trim().length;
            total += len;
            if (len > 240) long++;
          }
        }
        if (cols < 2 || cols > 10 || !cells) return false;
        if (long / cells > 0.08 || total / cells > 90) return false;
        if (t.querySelector('form, input, select, textarea, iframe, object, embed')) return false;
        if (t.querySelectorAll('img').length > rows.length) return false; // a grid of pictures is layout
        return !!t.querySelector('th') || /£\s?\d/.test(t.textContent || '') || rows.length >= 3;
      };
      const readTable = (t) => ({
        heading: null,
        caption: t.caption ? clip(t.caption.textContent, 160) : null,
        rows: [...t.rows].slice(0, 80).map((r) => [...r.cells].slice(0, 10).map((c) => clip(c.textContent, 200))),
      });
      const walk = (el, reveal) => {
        for (let n = el.firstChild; n; n = n.nextSibling) {
          if (blocks.length >= MAX.blocks) return;
          if (n.nodeType === 3) {
            addText(n);
            continue;
          }
          if (n.nodeType !== 1) continue;
          const tag = n.localName;
          if (SKIP.has(tag)) continue;
          if (tag === 'br') {
            buf += '\n';
            continue;
          }
          const cs = styleOf(n);
          let rev = reveal;
          if (hiddenByStyle(cs)) {
            if (!rev && tag !== 'details' && n.getAttribute('role') !== 'tabpanel' && !REVEAL.test(idClass(n))) continue;
            rev = true;
          } else if (!rev && REVEAL.test(idClass(n))) rev = true;
          const region = ownRegionCached(n);
          if (region === 'nav' || region === 'footer') {
            flush();
            continue;
          }
          if (/^h[1-6]$/.test(tag)) {
            flush();
            walk(n, rev);
            const { t } = take();
            if (t) blocks.push({ k: 'h', level: +tag[1], text: clip(t, 200) });
            continue;
          }
          if (tag === 'table' && isDataTable(n)) {
            flush();
            tables.push(readTable(n));
            blocks.push({ k: 't', table: tables.length - 1 });
            continue;
          }
          if (tag === 'ul' || tag === 'ol' || tag === 'dl') {
            flush();
            const id = ++listId;
            listMeta[id] = { menu: MENUISH.test(idClass(n)), items: 0, linkish: 0 };
            listStack.push(id);
            const saved = itemDepth;
            itemDepth = 0;
            walk(n, rev);
            flush();
            listStack.pop();
            itemDepth = saved;
            continue;
          }
          if (tag === 'li' || tag === 'dt' || tag === 'dd') {
            flush();
            itemDepth++;
            walk(n, rev);
            flush();
            itemDepth--;
            continue;
          }
          const isLink = tag === 'a';
          if (isLink) {
            inLink++;
            links++;
          }
          if (BLOCKY.test(cs.display)) {
            flush();
            walk(n, rev);
            flush();
          } else {
            // inline-block chips and buttons would otherwise run their words together
            if (cs.display !== 'inline' && buf && !/\s$/.test(buf)) buf += ' ';
            walk(n, rev);
            if (cs.display !== 'inline' && buf && !/\s$/.test(buf)) buf += ' ';
          }
          if (isLink) inLink--;
        }
      };
      if (document.body) {
        walk(document.body, false);
        flush();
      }

      // The size that carries most of the running text is the body size; bigger short lines are headings in all but tag.
      const tally = {};
      for (const b of blocks) if (b.k === 'p' && b.text.length > 50 && b.size) tally[Math.round(b.size)] = (tally[Math.round(b.size)] || 0) + b.text.length;
      let base = (document.body && parseFloat(styleOf(document.body).fontSize)) || 16;
      let best = 0;
      for (const [k, v] of Object.entries(tally))
        if (v > best) {
          best = v;
          base = +k;
        }
      const sections = [];
      let cur = { heading: null, level: 0, paragraphs: [], lists: [] };
      let listsById = {};
      const push = () => {
        if (cur.heading || cur.paragraphs.length || cur.lists.length) sections.push(cur);
      };
      const start = (heading, level, pseudo) => {
        push();
        cur = { heading, level, paragraphs: [], lists: [] };
        if (pseudo) cur.pseudo = true;
        listsById = {};
      };
      blocks.forEach((b, i) => {
        if (b.k === 'h') return start(b.text, b.level, false);
        if (b.k === 't') {
          tables[b.table].heading = cur.heading;
          return undefined;
        }
        if (b.k === 'li') {
          const meta = listMeta[b.list];
          meta.items++;
          if (b.links && b.linkChars / b.text.length > 0.9) meta.linkish++;
          if (!listsById[b.list]) {
            listsById[b.list] = { id: b.list, items: [] };
            cur.lists.push(listsById[b.list]);
          }
          if (listsById[b.list].items.length < 80) listsById[b.list].items.push(b.text);
          return undefined;
        }
        if (b.links >= 3 && b.linkChars / b.text.length > 0.8) return undefined; // a row of links is navigation
        const short = b.text.length <= 90 && !/\n/.test(b.text) && !/[.!?,;]$/.test(b.text) && !/^[\d\s()+.-]+$/.test(b.text);
        const linkOnly = b.links >= 1 && b.linkChars / b.text.length > 0.8;
        const next = blocks[i + 1];
        const headsSomething = next && (next.k === 'li' || (next.k === 'p' && next.text.length > 60));
        if (short && !linkOnly && b.size && (b.size >= base * 1.3 || (b.bold && b.text.length <= 60 && b.size >= base && headsSomething))) {
          return start(b.text, b.size >= base * 1.8 ? 2 : 3, true);
        }
        if (cur.paragraphs.length < 80) cur.paragraphs.push(b.text);
        return undefined;
      });
      push();
      for (const s of sections) {
        s.lists = s.lists
          .filter((l) => {
            const m = listMeta[l.id];
            return !(m.menu && m.linkish / Math.max(1, m.items) > 0.7);
          })
          .map((l) => l.items);
      }
      return {
        sections: sections.filter((s) => s.heading || s.paragraphs.length || s.lists.length).slice(0, 150),
        tables: tables.slice(0, 15),
      };
    },
    { sections: [], tables: [] },
  );
  out.sections = text.sections;
  out.tables = text.tables;
  out.text = attempt('innerText', () => (document.body ? lines(document.body.innerText, 150000) : ''), '');
  out.footer_text = attempt(
    'footer',
    () => {
      const el = [...document.querySelectorAll('footer, [role="contentinfo"], #footer, .footer, .site-footer, #colophon')].filter(shown).pop();
      return el ? lines(el.innerText, 2500) : '';
    },
    '',
  );
  out.address_blocks = attempt(
    'addresses',
    () =>
      [...document.querySelectorAll('address, [itemprop="address"], [class~="address"], [class*="address" i]')]
        .filter(shown)
        .slice(0, 8)
        .map((el) => lines(el.innerText, 400))
        .filter((t) => t.length >= 8),
    [],
  );
  out.embeds = attempt(
    'embeds',
    () =>
      [...document.querySelectorAll('iframe[src]')]
        .slice(0, 20)
        .map((f) => abs(f.getAttribute('src')))
        .filter(Boolean),
    [],
  );
  out.forms = document.forms ? document.forms.length : 0;
  out.dims = { w: docW(), h: Math.max(document.documentElement.scrollHeight, document.body ? document.body.scrollHeight : 0), vw: window.innerWidth, vh: window.innerHeight };

  // ----- painted colours, weighted by the area they cover -----
  out.colors = attempt(
    'colors',
    () => {
      const tally = new Map();
      const add = (role, c, area) => {
        if (!c || c[3] < 0.5 || !(area > 0)) return;
        const k = `${role}|${hex(c)}`;
        tally.set(k, (tally.get(k) || 0) + area);
      };
      const W = docW();
      // Capped in height so one endless section cannot outweigh the header and the buttons.
      const areaOf = (r) =>
        Math.max(0, Math.min(r.right + window.scrollX, W) - Math.max(r.left + window.scrollX, 0)) * Math.min(Math.max(0, r.height), 1400);
      const BTN = /(^|[\s_-])(btn|button|cta)([\s_-]|$)/i;
      const isButton = (el) => {
        const t = el.localName;
        if (t === 'button') return true;
        if (t === 'input') return /^(submit|button)$/i.test(el.getAttribute('type') || '');
        if (el.getAttribute('role') === 'button') return true;
        return (t === 'a' || t === 'span' || t === 'div') && BTN.test(idClass(el));
      };
      let count = 0;
      let paras = 0;
      let anchors = 0;
      const visit = (el, painted) => {
        if (++count > MAX.elements) return;
        const tag = el.localName;
        if (tag === 'script' || tag === 'style' || tag === 'head' || tag === 'svg' || tag === 'noscript' || tag === 'template') return;
        const cs = styleOf(el);
        if (cs.display === 'none' || el.hasAttribute('data-vd-hidden')) return;
        let mine = painted;
        if (cs.visibility !== 'hidden' && parseFloat(cs.opacity) > 0.15) {
          const r = el.getBoundingClientRect();
          if (r.width >= 2 && r.height >= 2) {
            const area = areaOf(r);
            const reg = regionOf(el);
            const where = reg === 'header' ? 'header' : reg === 'nav' ? 'nav' : reg === 'footer' ? 'footer' : null;
            const bg = rgba(cs.backgroundColor);
            const image = cs.backgroundImage || 'none';
            const hasUrl = image.includes('url(');
            const button = isButton(el);
            if (bg && bg[3] >= 0.5) {
              const h = hex(bg);
              if (button) add('button', bg, Math.max(area, 600));
              else if (!hasUrl && h !== painted && area >= 1500) {
                add(tag === 'body' || tag === 'html' ? 'page' : where || (area >= 40000 ? 'section' : 'block'), bg, area);
              }
              if (!hasUrl) mine = h;
            }
            if (hasUrl && r.width > 200) mine = 'image';
            if (image.includes('gradient(') && !hasUrl && area >= 1500) {
              const stops = image.match(/rgba?\([^)]+\)/g) || [];
              for (const s of stops.slice(0, 2)) add(button ? 'button' : where || 'section', rgba(s), area * 0.5);
            }
            if (button && !(bg && bg[3] >= 0.5) && parseFloat(cs.borderTopWidth) >= 1) add('button-outline', rgba(cs.borderTopColor), Math.max(600, area * 0.3));
            for (const side of ['Top', 'Bottom']) {
              const bw = parseFloat(cs[`border${side}Width`]) || 0;
              if (bw >= 3 && r.width >= 300 && cs[`border${side}Style`] !== 'none') add('rule', rgba(cs[`border${side}Color`]), r.width * bw * 4);
            }
            if (/^h[1-3]$/.test(tag)) add('heading', rgba(cs.color), area * 0.3);
            else if (tag === 'a' && (el.textContent || '').trim() && !button) {
              if (where === 'header' || where === 'nav') add('nav-link', rgba(cs.color), area * 0.3);
              else if (!where && anchors++ < 150) add('link', rgba(cs.color), area * 0.3);
            } else if (tag === 'p' && paras++ < 80) add('text', rgba(cs.color), area * 0.1);
          }
        }
        for (const child of el.children) visit(child, mine);
      };
      visit(document.documentElement, null);
      return [...tally]
        .map(([k, area]) => {
          const [role, h] = k.split('|');
          return { role, hex: h, area: Math.round(area) };
        })
        .sort((a, b) => b.area - a.area)
        .slice(0, 140);
    },
    [],
  );

  // ----- fonts actually asked for, by the job they do -----
  out.fonts = attempt(
    'fonts',
    () => {
      const tally = new Map();
      const marked = {};
      const add = (role, el, mul = 1) => {
        const holder = textHolder(el);
        const txt = (el.localName === 'input' ? el.value || '' : holder.textContent || '').replace(/\s+/g, ' ').trim();
        if (!txt) return;
        const cs = styleOf(holder);
        const k = [role, cs.fontFamily, cs.fontWeight, cs.fontStyle].join('|');
        const cur = tally.get(k) || { role, stack: clip(cs.fontFamily, 300), weight: cs.fontWeight, style: cs.fontStyle, chars: 0, size: 0, transform: cs.textTransform };
        cur.chars += txt.length * mul;
        cur.size = Math.max(cur.size, Math.round(parseFloat(cs.fontSize) || 0));
        tally.set(k, cur);
        if (!marked[role]) {
          marked[role] = true;
          holder.setAttribute('data-vd-font', role);
        }
      };
      const pick = (sel, max) => [...document.querySelectorAll(sel)].filter(shown).slice(0, max);
      pick('h1', 6).forEach((e) => add('heading', e, 3));
      pick('h2', 20).forEach((e) => add('heading', e, 2));
      pick('h3', 20).forEach((e) => add('heading', e, 1));
      pick('p, li, td, dd, blockquote', 500)
        .filter((e) => {
          const r = regionOf(e);
          return r !== 'nav' && r !== 'footer' && (e.textContent || '').trim().length >= 40 && !e.querySelector('p, table, ul, ol, div');
        })
        .slice(0, 200)
        .forEach((e) => add('body', e));
      if (![...tally.values()].some((t) => t.role === 'body') && document.body) {
        const cs = styleOf(document.body);
        tally.set('body|fallback', { role: 'body', stack: clip(cs.fontFamily, 300), weight: cs.fontWeight, style: cs.fontStyle, chars: 1, size: Math.round(parseFloat(cs.fontSize) || 0), transform: cs.textTransform });
      }
      [...document.querySelectorAll('a[href]')]
        .filter((a) => {
          const r = regionOf(a);
          return (r === 'nav' || r === 'header') && shown(a);
        })
        .slice(0, 40)
        .forEach((e) => add('nav', e));
      pick('button, input[type="submit"], a[class*="btn" i], a[class*="button" i], [role="button"]', 30).forEach((e) => add('button', e));
      return [...tally.values()].sort((a, b) => b.chars - a.chars).slice(0, 40);
    },
    [],
  );

  // ----- logo candidates -----
  out.logos = attempt(
    'logos',
    () => {
      const list = [];
      let n = 0;
      const mark = (el) => {
        const id = `L${++n}`;
        el.setAttribute('data-vd-logo', id);
        return id;
      };
      const host = (h) => h.replace(/^www\./, '');
      const homePath = (opts && opts.homePath) || '/';
      const isHome = (a) => {
        try {
          const u = new URL(a.getAttribute('href'), document.baseURI);
          if (host(u.hostname) !== host(location.hostname)) return false;
          const p = u.pathname.replace(/\/+$/, '') || '/';
          return p === (homePath.replace(/\/+$/, '') || '/') || /^\/(?:(?:index|home|default)\.\w{2,5}|home)?$/i.test(p);
        } catch {
          return false;
        }
      };
      const pathOf = (u) => {
        try {
          return new URL(u, document.baseURI).pathname;
        } catch {
          return '';
        }
      };
      const hintsOf = (el, src, alt) => {
        const h = [];
        if (/logo/i.test(src || '')) h.push('src');
        if (/logo/i.test(alt || '')) h.push('alt');
        if (/logo|brand(?!s)|site-?title/i.test(idClass(el))) h.push('class');
        let p = el.parentElement;
        for (let i = 0; i < 3 && p; i++, p = p.parentElement) {
          if (/logo|brand(?!s)|site-?title/i.test(idClass(p))) {
            h.push('parent');
            break;
          }
        }
        return h;
      };
      const where = (el) => {
        const reg = regionOf(el);
        return { in_header: reg === 'header' || reg === 'nav', in_footer: reg === 'footer' };
      };
      const THIRD = /^(tel:|mailto:|sms:)|\/\/(www\.)?(facebook|instagram|twitter|x|linkedin|youtube|tiktok|wa|pinterest)\./i;

      for (const img of document.images) {
        if (list.length >= 40) break;
        const src = img.currentSrc || img.getAttribute('src') || img.getAttribute('data-src') || img.getAttribute('data-lazy-src') || '';
        if (!src) continue;
        const pr = pageRect(img);
        const a = img.closest('a[href]');
        const home = !!a && isHome(a);
        const alt = img.getAttribute('alt') || '';
        const hints = hintsOf(img, src.startsWith('data:') ? '' : pathOf(src), alt);
        const w = where(img);
        const visible = shown(img);
        const top = visible && pr.y < 260 && pr.w >= 50 && pr.h >= 18;
        if (!(w.in_header || hints.length || home || top)) continue;
        if (!visible && !hints.length) continue;
        if (visible && (pr.w < 24 || pr.h < 12)) continue; // a 16px icon is not a logo
        if (a && !home && THIRD.test(a.getAttribute('href') || '')) continue;
        list.push({
          kind: 'img',
          mark: mark(img),
          src: src.startsWith('data:') ? src.slice(0, 400000) : abs(src),
          srcset: img.getAttribute('srcset') || img.getAttribute('data-srcset') || '',
          alt: clip(alt, 160),
          hints,
          ...w,
          home_link: home,
          top,
          visible,
          rect: pr,
          natural: { w: img.naturalWidth || 0, h: img.naturalHeight || 0 },
          on: visible ? backdrop(img) : null,
        });
      }

      // An inline SVG has no file to download, so its markup is taken with the page's own styling written into it.
      const PROPS = ['fill', 'fill-opacity', 'fill-rule', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-linecap', 'stroke-linejoin', 'stroke-dasharray', 'stroke-miterlimit', 'opacity', 'stop-color', 'stop-opacity', 'clip-rule', 'display', 'visibility'];
      const serialise = (svg, pr) => {
        const src = [svg, ...svg.querySelectorAll('*')];
        if (src.length > 1500) return null;
        const clone = svg.cloneNode(true);
        const dst = [clone, ...clone.querySelectorAll('*')];
        for (let i = 0; i < src.length; i++) {
          const cs = styleOf(src[i]);
          let style = '';
          for (const p of PROPS) {
            const v = cs.getPropertyValue(p);
            if (v) style += `${p}:${v};`;
          }
          if (i === 0) style += `color:${cs.color};`;
          dst[i].setAttribute('style', style);
          dst[i].removeAttribute('class');
          for (const attr of [...dst[i].attributes]) if (/^on/i.test(attr.name)) dst[i].removeAttribute(attr.name);
        }
        for (const bad of clone.querySelectorAll('script, foreignObject')) bad.remove();
        clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
        if (!clone.getAttribute('viewBox')) clone.setAttribute('viewBox', `0 0 ${parseFloat(svg.getAttribute('width')) || pr.w} ${parseFloat(svg.getAttribute('height')) || pr.h}`);
        clone.setAttribute('width', String(pr.w));
        clone.setAttribute('height', String(pr.h));
        clone.removeAttribute('data-vd-logo');
        // A sprite reference points outside this element: bring the symbol along, or admit the file cannot stand alone.
        let standalone = true;
        for (const use of clone.querySelectorAll('use')) {
          const ref = use.getAttribute('href') || use.getAttribute('xlink:href') || '';
          if (!ref.startsWith('#')) {
            standalone = false;
            continue;
          }
          if (clone.querySelector(`[id="${ref.slice(1).replace(/"/g, '')}"]`)) continue;
          const target = document.getElementById(ref.slice(1));
          if (!target) {
            standalone = false;
            continue;
          }
          let defs = clone.querySelector('defs');
          if (!defs) {
            defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
            clone.insertBefore(defs, clone.firstChild);
          }
          defs.appendChild(target.cloneNode(true));
        }
        const markup = new XMLSerializer().serializeToString(clone);
        if (markup.length > 300000) return null;
        for (const m of markup.matchAll(/url\(\s*["']?#([^"')\s]+)/g)) if (!clone.querySelector(`[id="${m[1].replace(/"/g, '')}"]`)) standalone = false;
        const hasText = !!clone.querySelector('text');
        if (clone.querySelector('image')) standalone = false;
        return { markup, standalone: standalone && !hasText, has_text: hasText };
      };
      for (const svg of document.querySelectorAll('svg')) {
        if (list.length >= 40) break;
        if (svg.parentElement && svg.parentElement.closest('svg')) continue;
        if (!shown(svg)) continue;
        const pr = pageRect(svg);
        if (pr.w < 48 || pr.h < 14 || pr.w > 800 || pr.h > 500) continue;
        const a = svg.closest('a[href]');
        const home = !!a && isHome(a);
        const titleEl = svg.querySelector('title');
        const label = svg.getAttribute('aria-label') || (titleEl ? titleEl.textContent : '') || '';
        const hints = hintsOf(svg, '', label);
        const w = where(svg);
        if (!(hints.length || home || (w.in_header && pr.y < 260 && pr.w >= 80))) continue;
        if (svg.closest('button, [role="button"]')) continue;
        if (a && !home && THIRD.test(a.getAttribute('href') || '')) continue;
        const ser = serialise(svg, pr);
        if (!ser) continue;
        list.push({ kind: 'inline-svg', mark: mark(svg), ...ser, alt: clip(label, 160), hints, ...w, home_link: home, top: pr.y < 260, visible: true, rect: pr, on: backdrop(svg) });
      }

      for (const el of document.querySelectorAll('[class*="logo" i], [id*="logo" i], [class*="brand" i], header a, .site-title a')) {
        if (list.length >= 40) break;
        if (el.localName === 'img' || el.localName === 'svg' || el.querySelector('img, svg')) continue;
        const m = (styleOf(el).backgroundImage || '').match(/url\(["']?([^"')]+)["']?\)/);
        if (!m || m[1].startsWith('data:')) continue;
        if (!shown(el)) continue;
        const pr = pageRect(el);
        if (pr.w < 40 || pr.h < 14 || pr.w > 700 || pr.h > 320) continue;
        const a = el.closest('a[href]');
        list.push({ kind: 'css-background', mark: mark(el), src: abs(m[1]), alt: clip(el.getAttribute('aria-label') || el.getAttribute('title') || el.textContent, 160), hints: hintsOf(el, pathOf(m[1]), ''), ...where(el), home_link: !!a && isHome(a), top: pr.y < 260, visible: true, rect: pr, natural: null, on: backdrop(el) });
      }

      // No picture at all: many small firms set their name in type. Record it so nobody invents a logo.
      let wordmark = null;
      const wm = [...document.querySelectorAll('.site-title, .site-name, .navbar-brand, .logo, #logo, .brand, .branding, [class*="site-title" i], [class*="logo" i], header h1, header h2, header .title')].find((el) => {
        if (!shown(el) || el.querySelector('img, svg') || (styleOf(el).backgroundImage || '').includes('url(')) return false;
        const t = clip(el.textContent, 100);
        return t.length >= 2 && t.length <= 70 && pageRect(el).y < 400;
      });
      if (wm) {
        const holder = textHolder(wm);
        const cs = styleOf(holder);
        const c = rgba(cs.color);
        wordmark = { text: clip(wm.textContent, 100), stack: clip(cs.fontFamily, 300), weight: cs.fontWeight, style: cs.fontStyle, size: Math.round(parseFloat(cs.fontSize) || 0), transform: cs.textTransform, color: c ? hex(c) : null, on: backdrop(wm) };
      }
      return { candidates: list, wordmark };
    },
    { candidates: [], wordmark: null },
  );

  // ----- pictures: every image, large painted background and link to a full-size file -----
  out.images = attempt(
    'images',
    () => {
      const res = { imgs: [], backgrounds: [], links: [], posters: [] };
      const PIC = /\.(jpe?g|png|webp|avif)(\?[^#]*)?(#.*)?$/i;
      const captionOf = (img, a) => {
        const fig = img.closest('figure');
        const cap = fig ? fig.querySelector('figcaption') : null;
        let t = cap ? cap.textContent : '';
        if (!t && a) t = a.getAttribute('data-caption') || a.getAttribute('data-title') || a.getAttribute('title') || '';
        if (!t) {
          let p = img.parentElement;
          for (let i = 0; i < 3 && p && !t; i++, p = p.parentElement) {
            if (p.querySelectorAll('img').length !== 1) break; // a caption shared by a whole grid belongs to no one picture
            const c = p.querySelector('[class*="caption" i], [class*="item-title" i]');
            if (c && !c.contains(img) && (c.textContent || '').trim().length < 300) t = c.textContent;
          }
        }
        return clip(String(t || '').replace(/<[^>]+>/g, ' '), 240) || null;
      };
      const DATA = ['data-src', 'data-lazy-src', 'data-original', 'data-lazy', 'data-image', 'data-full', 'data-full-url', 'data-large-file', 'data-orig-file', 'data-large_image', 'data-zoom-image', 'data-high-res-src'];
      const BG_DATA = ['data-bg', 'data-background', 'data-background-image', 'data-bg-src', 'data-image-src', 'data-parallax-bg', 'data-lazy-background'];
      const urlsIn = (value) => [...String(value || '').matchAll(/url\(["']?([^"')]+)["']?\)/g)].map((m) => m[1]).filter((u) => !u.startsWith('data:'));
      let heading = '';
      let count = 0;
      const tw = document.createTreeWalker(document.body || document.documentElement, NodeFilter.SHOW_ELEMENT);
      for (let el = tw.currentNode; el; el = tw.nextNode()) {
        if (++count > MAX.elements) break;
        const tag = el.localName;
        if (/^h[1-6]$/.test(tag)) {
          const t = clip(el.textContent, 140);
          if (t) heading = t;
          continue;
        }
        if (tag === 'img') {
          if (res.imgs.length >= MAX.images) continue;
          const src = el.currentSrc || el.getAttribute('src') || '';
          const data = {};
          for (const k of DATA) {
            const v = el.getAttribute(k);
            if (v && !v.startsWith('data:')) data[k] = abs(v);
          }
          const srcsets = [el.getAttribute('srcset'), el.getAttribute('data-srcset'), el.getAttribute('data-lazy-srcset')].filter(Boolean);
          const pic = el.parentElement && el.parentElement.localName === 'picture' ? el.parentElement : null;
          if (pic)
            for (const s of pic.querySelectorAll('source')) {
              const v = s.getAttribute('srcset') || s.getAttribute('data-srcset');
              if (v) srcsets.push(v);
            }
          const real = src && !src.startsWith('data:');
          if (!real && !Object.keys(data).length && !srcsets.length) continue;
          const nat = { w: el.naturalWidth || 0, h: el.naturalHeight || 0 };
          const a = el.closest('a[href]');
          const href = a ? abs(a.getAttribute('href')) : null;
          const linked = href && PIC.test(href) ? href : null;
          // Small, and nothing points at a bigger file: an icon or a thumbnail of nothing.
          if (nat.w && nat.w < 120 && !srcsets.length && !Object.keys(data).length && !linked) continue;
          const r = el.getBoundingClientRect();
          res.imgs.push({
            src: real ? abs(src) : null,
            srcsets: srcsets.map((s) => s.slice(0, 6000)),
            data,
            dims: el.getAttribute('data-image-dimensions') || null,
            alt: clip(el.getAttribute('alt') || '', 240),
            title: clip(el.getAttribute('title') || '', 160) || null,
            natural: nat,
            rect: { w: Math.round(r.width), h: Math.round(r.height), y: Math.round(r.top + window.scrollY) },
            attr: { w: parseInt(el.getAttribute('width'), 10) || 0, h: parseInt(el.getAttribute('height'), 10) || 0 },
            region: regionOf(el),
            link: linked,
            caption: captionOf(el, a),
            heading: heading || null,
            hint: clip(`${idClass(el)} ${el.parentElement ? idClass(el.parentElement) : ''}`, 160),
          });
          continue;
        }
        if (tag === 'video') {
          const p = el.getAttribute('poster');
          if (p && res.posters.length < 20) res.posters.push({ url: abs(p), heading: heading || null });
          continue;
        }
        if (tag === 'a') {
          const href = el.getAttribute('href') || '';
          if (PIC.test(href) && !el.querySelector('img') && res.links.length < 200)
            res.links.push({ url: abs(href), caption: clip(el.getAttribute('data-caption') || el.getAttribute('title') || el.textContent, 240) || null, heading: heading || null });
        }
        if (tag === 'script' || tag === 'style' || tag === 'svg') continue;
        const r = el.getBoundingClientRect();
        if (r.width < 480 || r.height < 200 || res.backgrounds.length >= 60) continue;
        const urls = [];
        for (const pseudo of [null, '::before', '::after']) urls.push(...urlsIn(getComputedStyle(el, pseudo).backgroundImage));
        for (const k of BG_DATA) {
          const v = el.getAttribute(k);
          if (v && !v.startsWith('data:')) urls.push(v.replace(/^url\(["']?|["']?\)$/g, ''));
        }
        if (!urls.length) continue;
        const own = el.querySelector('h1, h2, h3');
        res.backgrounds.push({
          urls: [...new Set(urls.map(abs).filter(Boolean))].slice(0, 4),
          rect: { w: Math.round(r.width), h: Math.round(r.height), y: Math.round(r.top + window.scrollY) },
          region: regionOf(el),
          heading: (own && clip(own.textContent, 140)) || heading || null,
          hint: clip(idClass(el), 160),
        });
      }
      return res;
    },
    { imgs: [], backgrounds: [], links: [], posters: [] },
  );

  return out;
}

// ---------------------------------------------------------------------------
// 2. Pure helpers
// ---------------------------------------------------------------------------

// ----- URLs -----

export function absUrl(href, base) {
  try {
    return new URL(String(href).trim(), base).href;
  } catch {
    return null;
  }
}

export const hostKey = (host) => String(host || '').toLowerCase().replace(/^www\./, '');

/** Same business website, whether or not either address says "www". */
export function sameSite(a, b) {
  try {
    return hostKey(new URL(a).hostname) === hostKey(new URL(b).hostname);
  } catch {
    return false;
  }
}

/** One spelling per page, so the same page is not read twice. */
export function pageKey(url) {
  try {
    const u = new URL(url);
    for (const k of [...u.searchParams.keys()]) if (/^(utm_|fbclid$|gclid$|ref$)/i.test(k)) u.searchParams.delete(k);
    const p = u.pathname.replace(/\/(index|default|home)\.(html?|php|aspx?)$/i, '/').replace(/\/+$/, '') || '/';
    return `${hostKey(u.hostname)}${p.toLowerCase()}${u.search}`;
  } catch {
    return String(url);
  }
}

/**
 * True for a host on the public internet. Addresses found in a page are
 * untrusted, and a fetch must never be steered at this machine or its network.
 */
export function isPublicHost(host) {
  const h = String(host || '').toLowerCase().replace(/^\[|\]$/g, '');
  if (!h || h === 'localhost' || /\.(localhost|local|internal|lan|home\.arpa)$/.test(h)) return false;
  if (h.includes(':')) return false; // IPv6 literal
  const ip = h.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  if (ip) {
    const [a, b] = [Number(ip[1]), Number(ip[2])];
    if (a === 0 || a === 10 || a === 127 || a >= 224) return false;
    if (a === 169 && b === 254) return false;
    if (a === 172 && b >= 16 && b <= 31) return false;
    if (a === 192 && b === 168) return false;
    if (a === 100 && b >= 64 && b <= 127) return false;
    return true;
  }
  return h.includes('.'); // a bare name only resolves inside a private network
}

// ----- which pages to read -----

const KIND_DELIMS = (words) => new RegExp(`(^|[/_-])(${words})([/_.-]|$)`, 'i');
export const PAGE_KINDS = [
  { kind: 'about', label: /\b(about|who we are|our story|our history|meet the team|our team|the team|company profile)\b/i, path: KIND_DELIMS('about|about-?us|who-we-are|our-story|the-team|our-team|team|history|company') },
  { kind: 'services', label: /\b(services?|what we do|treatments?|menus?|products?)\b/i, path: KIND_DELIMS('services?|what-we-do|treatments?|menu|products?') },
  { kind: 'gallery', label: /\b(gallery|galleries|portfolio|our work|recent work|projects?|case studies|photos?|pictures|before (and|&) after)\b/i, path: KIND_DELIMS('gallery|galleries|portfolio|our-?work|recent-work|projects?|case-studies|photos?|pictures|before-and-after') },
  { kind: 'contact', label: /\b(contact|get in touch|find us|enquir(y|e|ies)|get a quote|free quote|request a quote|book(ing)?s?)\b/i, path: KIND_DELIMS('contact|contact-?us|get-in-touch|find-us|enquir(y|e|ies)|quote|book(ing)?') },
  { kind: 'areas', label: /\b(areas?( we)? cover(ed)?|areas|coverage|locations?|where we work|service areas?)\b/i, path: KIND_DELIMS('areas?|areas-covered|areas-we-cover|coverage|locations?|where-we-work') },
  { kind: 'prices', label: /\b(prices?|pricing|price list|rates|costs?|fees|tariff)\b/i, path: KIND_DELIMS('prices?|pricing|price-?list|rates|costs?|fees|tariff') },
  { kind: 'reviews', label: /\b(reviews?|testimonials?|feedback|what (our )?(customers|clients) say|recommendations?|customer comments)\b/i, path: KIND_DELIMS('reviews?|testimonials?|feedback|recommendations?') },
  { kind: 'faq', label: /\b(faqs?|questions)\b/i, path: KIND_DELIMS('faqs?|questions') },
];
const SKIP_PATH = KIND_DELIMS('privacy|privacy-policy|cookies?|cookie-policy|terms|conditions|legal|disclaimer|sitemap|login|log-in|signin|sign-in|register|account|basket|cart|checkout|wp-admin|wp-login\\.php|feed|rss|tag|category|author|search|cdn-cgi|unsubscribe');
const SKIP_LABEL = /\b(privacy|cookies?|terms|sitemap|log ?in|sign ?in|register|basket|cart|checkout|search)\b/i;
const FILE_EXT = /\.(pdf|docx?|xlsx?|pptx?|zip|rar|7z|jpe?g|png|gif|webp|avif|svg|bmp|ico|mp4|mp3|mov|avi|wmv|ics|vcf|xml|json|txt|csv|css|js|exe|dmg|apk)$/i;

/** What kind of page a link leads to, from its words and its address. */
export function classifyLink(link) {
  let path = '';
  try {
    path = new URL(link.href).pathname.toLowerCase();
  } catch {
    return { kind: 'other', score: 0 };
  }
  const label = String(link.text || '').toLowerCase();
  let best = null;
  for (const k of PAGE_KINDS) {
    let score = 0;
    if (label && k.label.test(label)) score += label.split(/\s+/).length <= 3 ? 4 : 3;
    if (k.path.test(path)) score += path.split('/').filter(Boolean).length <= 2 ? 2 : 1;
    if (score && (!best || score > best.score)) best = { kind: k.kind, score };
  }
  if (!best) return { kind: 'other', score: 0 };
  if (link.region === 'nav' || link.region === 'header') best.score += 1;
  return best;
}

/**
 * Pick the internal pages worth reading after the home page, best first:
 * one of each kind, then further service and gallery pages, then (for a site
 * whose menu uses none of the usual words) its first few menu entries.
 */
export function choosePages(links, homeUrl, max) {
  const pool = new Map();
  const homeKey = pageKey(homeUrl);
  links.forEach((l, order) => {
    let u;
    try {
      u = new URL(l.href);
    } catch {
      return;
    }
    if (!/^https?:$/.test(u.protocol) || !sameSite(l.href, homeUrl) || FILE_EXT.test(u.pathname)) return;
    const key = pageKey(l.href);
    if (key === homeKey || SKIP_PATH.test(u.pathname) || SKIP_LABEL.test(l.text || '')) return;
    const c = classifyLink(l);
    u.hash = '';
    const entry = { url: u.href, label: String(l.text || '').slice(0, 80), kind: c.kind, score: c.score, region: l.region, y: l.y || 0, order };
    const had = pool.get(key);
    if (!had || entry.score > had.score) pool.set(key, entry);
  });
  const all = [...pool.values()];
  const best = (kind) => all.filter((e) => e.kind === kind && e.score >= 2).sort((a, b) => b.score - a.score || a.order - b.order);
  const chosen = [];
  const take = (e) => {
    if (e && chosen.length < max && !chosen.includes(e)) chosen.push(e);
  };
  for (const kind of ['about', 'services', 'gallery', 'contact', 'areas', 'prices', 'reviews']) take(best(kind)[0]);
  // Room left: each trade page usually has its own wording and photographs.
  for (const kind of ['services', 'gallery', 'faq', 'areas', 'reviews']) for (const e of best(kind).slice(0, 3)) take(e);
  const floor = Math.min(3, max);
  if (chosen.length < floor) {
    const hasMenu = all.some((e) => e.region === 'nav' || e.region === 'header');
    const menu = all
      .filter((e) => e.kind === 'other' && e.label && e.label.length <= 40 && (hasMenu ? e.region === 'nav' || e.region === 'header' : e.y < 900))
      .sort((a, b) => a.order - b.order);
    for (const e of menu) {
      if (chosen.length >= floor) break;
      take(e);
    }
  }
  return chosen.map(({ url, label, kind, score }) => ({ url, label, kind, score }));
}

// ----- pictures -----

/** Parse a srcset. URLs may contain commas (Wix puts them in every image address), so splitting on "," is wrong. */
export function parseSrcset(str, base) {
  const out = [];
  const s = String(str || '');
  let i = 0;
  while (i < s.length) {
    while (i < s.length && /[\s,]/.test(s[i])) i++;
    let j = i;
    while (j < s.length && !/\s/.test(s[j])) j++;
    let url = s.slice(i, j);
    i = j;
    let desc = '';
    if (url.endsWith(',')) url = url.replace(/,+$/, '');
    else {
      let k = i;
      while (k < s.length && s[k] !== ',') k++;
      desc = s.slice(i, k).trim();
      i = k + 1;
    }
    if (!url) continue;
    const m = desc.match(/^(\d+(?:\.\d+)?)([wx])$/);
    const href = absUrl(url, base);
    if (href && !href.startsWith('data:')) out.push({ url: href, w: m && m[2] === 'w' ? Number(m[1]) : 0, x: m && m[2] === 'x' ? Number(m[1]) : 0 });
  }
  return out;
}

/** The same picture at different sizes has one identity, so it is only kept once. */
export function imageIdentity(url) {
  try {
    const u = new URL(url);
    let host = hostKey(u.hostname);
    let p = u.pathname;
    const wix = p.match(/^\/media\/([^/]+)/);
    if (host === 'static.wixstatic.com' && wix) return `wix:${wix[1].toLowerCase()}`;
    if (/^i\d\.wp\.com$/.test(host)) {
      const parts = p.split('/').filter(Boolean);
      host = hostKey(parts.shift() || '');
      p = `/${parts.join('/')}`;
    }
    p = p
      .replace(/-\d{2,4}x\d{2,4}(?=\.\w{3,4}$)/, '')
      .replace(/-scaled(?=\.\w{3,4}$)/, '')
      .replace(/@[23]x(?=\.\w{3,4}$)/, '');
    return `${host}${p.toLowerCase()}`;
  } catch {
    return String(url);
  }
}

/**
 * Site builders serve a small rendition and keep the original one step away.
 * Returns the better address, and the one to fall back to if it is not there.
 */
export function upgradeImageUrl(url) {
  let u;
  try {
    u = new URL(url);
  } catch {
    return { url, fallback: null, why: null };
  }
  const host = u.hostname.toLowerCase();
  if (host === 'static.wixstatic.com') {
    const m = u.pathname.match(/^(\/media\/[^/]+)\/v1\//);
    if (m) return { url: `https://static.wixstatic.com${m[1]}`, fallback: url, why: 'Wix original' };
  }
  if (/(^|\.)squarespace-cdn\.com$/.test(host) || host === 'static1.squarespace.com') {
    if (u.searchParams.get('format') !== '2500w') {
      const v = new URL(url);
      v.searchParams.set('format', '2500w');
      return { url: v.href, fallback: url, why: 'Squarespace largest rendition' };
    }
  }
  const wp = u.pathname.match(/^(.*)-\d{2,4}x\d{2,4}(\.(?:jpe?g|png|webp))$/i);
  if (wp) {
    const v = new URL(url);
    v.pathname = wp[1] + wp[2];
    v.search = '';
    return { url: v.href, fallback: url, why: 'WordPress original upload' };
  }
  if (/^i\d\.wp\.com$/.test(host) && u.search) {
    const v = new URL(url);
    v.search = '';
    return { url: v.href, fallback: url, why: 'Jetpack original' };
  }
  return { url, fallback: null, why: null };
}

/** A Google listing photo at a useful size (the listing links to thumbnails). */
export function googlePhotoUrl(url, size = 1600) {
  if (!/(googleusercontent|ggpht)\.com\//i.test(url)) return url;
  return /=[swh]\d+[^/]*$/.test(url) ? url.replace(/=[swh]\d+[^/]*$/, `=s${size}`) : `${url}=s${size}`;
}

const JUNK_TOKENS = new Set(
  ('logo logos icon icons ico favicon sprite sprites badge badges spacer pixel blank placeholder loading loader spinner avatar gravatar ' +
    'emoji button btn arrow arrows bullet divider separator pattern texture payment payments visa mastercard maestro amex paypal stripe ' +
    'worldpay facebook fb twitter instagram insta linkedin youtube whatsapp pinterest tiktok social share marker stars star rating flag ' +
    'qr qrcode captcha advert accreditation accreditations accredited membership approved certified award awards trustpilot google yell ' +
    'guarantee').split(' '),
);
const JUNK_HOSTS = /(^|\.)(maps\.googleapis\.com|maps\.gstatic\.com|gstatic\.com|gravatar\.com|fbcdn\.net|ytimg\.com|doubleclick\.net|google-analytics\.com|googletagmanager\.com|facebook\.com|elfsight\.com|trustpilot\.com|checkatrade\.com|yell\.com|tripadvisor\.[a-z.]+|parastorage\.com|s\.w\.org|wp\.com\/latex)$/i;
const fileTokens = (url) => {
  try {
    const name = decodeURIComponent(new URL(url).pathname.split('/').filter(Boolean).pop() || '').replace(/\.\w{2,5}$/, '');
    return name
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter(Boolean);
  } catch {
    return [];
  }
};

/** Why a picture is not a photograph of theirs (icon, badge, logo, tracker), or null when it may be. */
export function imageJunkReason(c) {
  let u;
  try {
    u = new URL(c.url);
  } catch {
    return 'not a web address';
  }
  if (!/^https?:$/.test(u.protocol)) return 'not a web address';
  if (/\.(svg|gif|ico|bmp)$/i.test(u.pathname)) return 'not a photograph format';
  if (JUNK_HOSTS.test(u.hostname)) return `served by ${hostKey(u.hostname)}, not their own picture`;
  const tokens = fileTokens(c.url);
  const bad = tokens.find((t) => JUNK_TOKENS.has(t));
  if (bad) return `file name says "${bad}"`;
  const named = accreditationsIn(`${tokens.join(' ')} ${c.alt || ''}`);
  if (named.length) return `shows a scheme badge (${named[0].name})`;
  if (/\b(logo|icon)\b/i.test(c.alt || '')) return 'alt text says it is a logo or an icon';
  if (/(^|[\s_-])(logo|icon|avatar|badge|emoji|sprite)([\s_-]|$)/i.test(c.hint || '')) return 'marked up as a logo, icon or badge';
  return null;
}

/** A hint that a picture came from a stock library rather than from the business. Never proof. */
export function stockHint(url, alt = '') {
  const s = `${url} ${alt}`;
  const named = s.match(/shutterstock|adobe ?stock|istock(photo)?|getty ?images|depositphotos|dreamstime|123rf|bigstock|freepik|envato|unsplash|pexels|pixabay|stock[-_ ]?photo/i);
  if (named) return `the address or alt text mentions ${named[0].toLowerCase()}`;
  if (/\/media\/(11062b|nsplsh)_/i.test(url)) return 'the file id is one Wix gives to its free stock library';
  // Pixabay downloads are named word-word-1234567_1920.jpg; Pexels ones word-word-123456.jpg.
  if (/[a-z]+-\d{6,8}_(640|1280|1920)\.jpe?g/i.test(s)) return 'named like a Pixabay download';
  if (/(?:^|[\s/])(?:[a-z]+-){2,}\d{5,8}\.jpe?g/i.test(s)) return 'named like a stock library download';
  return null;
}

/**
 * Turn what probePage saw into download candidates: one per picture, at the
 * largest size the page offers, with the words around it.
 */
export function photoCandidates(images, page) {
  const out = [];
  const push = (c) => out.push({ page_url: page.url, page_kind: page.kind, ...c });
  for (const im of images.imgs || []) {
    const shown = im.rect.w || im.attr.w || 0;
    const options = [];
    if (im.link) options.push({ url: im.link, est: 1800, how: 'gallery-link' });
    for (const [k, v] of Object.entries(im.data || {})) if (v) options.push({ url: v, est: /full|large|orig|zoom|high/.test(k) ? 1700 : Math.max(shown, 600), how: 'img' });
    for (const s of im.srcsets || []) for (const c of parseSrcset(s, page.base || page.url)) options.push({ url: c.url, est: c.w || Math.round((c.x || 1) * shown), how: 'srcset' });
    if (im.src) options.push({ url: im.src, est: im.natural.w || shown, how: 'img' });
    options.sort((a, b) => b.est - a.est);
    const top = options[0];
    if (!top || !top.url) continue;
    const up = upgradeImageUrl(top.url);
    const dims = String(im.dims || '').match(/^(\d+)x(\d+)$/);
    let est = top.est;
    // The original behind a builder's rendition is bigger than what the page shows; how much bigger is only known for Squarespace.
    if (up.why) est = dims ? Math.min(Number(dims[1]), 2500) : Math.max(est, 1200);
    const alternates = [...new Set([up.fallback, ...options.slice(1, 3).map((o) => o.url)].filter((x) => x && x !== up.url))];
    push({ url: up.url, alternates, est, found_as: top.how, alt: im.alt || null, title: im.title || null, caption: im.caption || null, heading: im.heading || null, region: im.region, rendered: { w: im.rect.w, h: im.rect.h }, hint: im.hint || '', upgrade: up.why });
  }
  for (const bg of images.backgrounds || []) {
    for (const raw of bg.urls || []) {
      const up = upgradeImageUrl(raw);
      push({ url: up.url, alternates: up.fallback ? [up.fallback] : [], est: Math.max(bg.rect.w, up.why ? 1200 : 0), found_as: 'background', alt: null, title: null, caption: null, heading: bg.heading || null, region: bg.region, rendered: { w: bg.rect.w, h: bg.rect.h }, hint: bg.hint || '', upgrade: up.why });
    }
  }
  for (const l of images.links || []) push({ url: l.url, alternates: [], est: 1800, found_as: 'gallery-link', alt: null, title: null, caption: l.caption || null, heading: l.heading || null, region: 'main', rendered: null, hint: '', upgrade: null });
  for (const p of images.posters || []) push({ url: p.url, alternates: [], est: 1000, found_as: 'video-poster', alt: null, title: null, caption: null, heading: p.heading || null, region: 'main', rendered: null, hint: '', upgrade: null });
  return out.filter((c) => c.url);
}

/**
 * Decide the download order: drop junk and anything known to be under 500px,
 * keep each picture once (its largest form), then largest first, except that
 * every page is promised its two best so a big gallery cannot crowd out the
 * one team photograph on the about page.
 */
export function planPhotos(candidates, { minWidth = 500, exclude = [] } = {}) {
  const skipped = [];
  const byId = new Map();
  const excluded = new Set(exclude.map(imageIdentity));
  for (const c of candidates) {
    const id = imageIdentity(c.url);
    const reason = excluded.has(id) ? 'is the logo' : imageJunkReason(c) || (c.est < minWidth ? `smaller than ${minWidth}px wide` : null);
    if (reason) {
      skipped.push({ source_url: c.url, page_url: c.page_url, reason });
      continue;
    }
    const had = byId.get(id);
    if (!had) {
      byId.set(id, { ...c, id_key: id, pages: [c.page_url] });
      continue;
    }
    if (!had.pages.includes(c.page_url)) had.pages.push(c.page_url);
    const keep = c.est > had.est ? { ...c, id_key: id, pages: had.pages } : had;
    const other = keep === had ? c : had;
    for (const k of ['alt', 'title', 'caption', 'heading']) if (!keep[k] && other[k]) keep[k] = other[k];
    keep.alternates = [...new Set([...(keep.alternates || []), other.url, ...(other.alternates || [])].filter((x) => x !== keep.url))].slice(0, 4);
    byId.set(id, keep);
  }
  const all = [...byId.values()].sort((a, b) => b.est - a.est);
  const promised = [];
  const perPage = new Map();
  for (const c of all) {
    const n = perPage.get(c.page_url) || 0;
    if (n < 2) {
      promised.push(c);
      perPage.set(c.page_url, n + 1);
    }
  }
  const rest = all.filter((c) => !promised.includes(c));
  return { queue: [...promised, ...rest], skipped };
}

// ----- colour -----

export const hexToRgb = (h) => {
  const s = String(h).replace('#', '');
  return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16));
};
export const rgbToHex = (c) => `#${c.map((n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0')).join('')}`;
export function hls([r, g, b]) {
  const [x, y, z] = [r / 255, g / 255, b / 255];
  const max = Math.max(x, y, z);
  const min = Math.min(x, y, z);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, l, s: 0 };
  const d = max - min;
  const s = l <= 0.5 ? d / (max + min) : d / (2 - max - min);
  let h;
  if (max === x) h = ((y - z) / d + (y < z ? 6 : 0)) / 6;
  else if (max === y) h = ((z - x) / d + 2) / 6;
  else h = ((x - y) / d + 4) / 6;
  return { h, l, s };
}
/** The same test img.py applies, so "neutral" means one thing across the system. */
export function isNeutral(rgb) {
  const { l, s } = hls(rgb);
  return Math.max(...rgb) - Math.min(...rgb) < 26 || l > 0.94 || l < 0.07 || s < 0.12;
}
export const colourDistance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

// A button is small but deliberate; body text and the page itself are large but say little about the brand.
const ROLE_WEIGHT = { header: 1, nav: 1, footer: 0.6, section: 0.7, block: 0.5, button: 2, 'button-outline': 1, rule: 0.8, heading: 0.9, link: 0.9, 'nav-link': 0.7, text: 0.2, page: 0.15 };
const ROLE_LABEL = { header: 'header background', nav: 'navigation background', footer: 'footer background', section: 'section background', block: 'panel background', button: 'buttons', 'button-outline': 'button outlines', rule: 'rules and borders', heading: 'headings', link: 'links', 'nav-link': 'navigation links', text: 'body text', page: 'page background' };
const BROWSER_DEFAULTS = new Set(['#0000ee', '#551a8b', '#0000ff']); // unstyled links: the browser's colour, not theirs

/**
 * Colours painted on the site, clustered and weighted by area and by the job
 * they do. `pages` is [{ url, samples: [{ role, hex, area }] }]. Each page
 * counts the same, so a long gallery does not drown the home page.
 */
export function summariseSiteColours(pages) {
  const clusters = [];
  for (const page of pages) {
    const weighted = (page.samples || []).map((s) => ({ ...s, wt: s.area * (ROLE_WEIGHT[s.role] ?? 0.4) })).filter((s) => s.wt > 0);
    const total = weighted.reduce((a, s) => a + s.wt, 0) || 1;
    for (const s of weighted.sort((a, b) => b.wt - a.wt)) {
      const rgb = hexToRgb(s.hex);
      let c = clusters.find((k) => colourDistance(k.rgb, rgb) < 32);
      if (!c) {
        c = { hex: s.hex, rgb, weight: 0, roles: {}, pages: new Set() };
        clusters.push(c);
      }
      const share = s.wt / total / pages.length;
      c.weight += share;
      c.roles[s.role] = (c.roles[s.role] || 0) + share;
      c.pages.add(page.url);
    }
  }
  return clusters
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 16)
    .map((c) => ({
      hex: c.hex,
      share: Number(c.weight.toFixed(4)),
      roles: Object.entries(c.roles).sort((a, b) => b[1] - a[1]).map(([r]) => ROLE_LABEL[r] || r),
      pages: c.pages.size,
      neutral: isNeutral(c.rgb),
      browser_default: BROWSER_DEFAULTS.has(c.hex),
    }));
}

/**
 * Ranked brand colour candidates from the logo and the site together.
 * A colour that is in the logo and also painted across the site is the
 * strongest signal there is; a colour in a doubtful logo is worth less.
 */
export function rankBrandColours(site, logoColours = [], logoTrust = 0) {
  const brandish = site.filter((c) => !c.neutral && !c.browser_default);
  const total = brandish.reduce((a, c) => a + c.share, 0) || 1;
  const used = new Set();
  const out = [];
  for (const lc of logoColours) {
    const rgb = hexToRgb(lc.hex);
    const match = brandish.find((c) => !used.has(c) && colourDistance(hexToRgb(c.hex), rgb) < 44);
    if (match) used.add(match);
    const siteShare = match ? match.share / total : 0;
    out.push({
      hex: lc.hex,
      from: 'logo',
      score: Number((0.6 * lc.weight * logoTrust + 0.4 * siteShare + (match ? 0.15 : 0)).toFixed(3)),
      logo_weight: lc.weight,
      site_share: Number(siteShare.toFixed(3)),
      where: ['logo', ...(match ? match.roles : [])],
      site_hex: match ? match.hex : null,
    });
  }
  for (const c of brandish) {
    if (used.has(c)) continue;
    out.push({ hex: c.hex, from: 'site', score: Number((0.4 * (c.share / total)).toFixed(3)), logo_weight: 0, site_share: Number((c.share / total).toFixed(3)), where: c.roles, site_hex: c.hex });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, 8);
}

// ----- fonts -----

const SYSTEM_FONTS = new Set(
  ('arial|helvetica|helvetica neue|times|times new roman|georgia|verdana|tahoma|trebuchet ms|courier|courier new|impact|comic sans ms|' +
    'palatino|palatino linotype|book antiqua|garamond|lucida sans|lucida grande|lucida sans unicode|lucida console|segoe ui|calibri|' +
    'cambria|candara|century gothic|gill sans|gill sans mt|optima|baskerville|didot|geneva|monaco|consolas|menlo|arial black|arial narrow|' +
    'franklin gothic medium|ms sans serif|ms serif|liberation sans|liberation serif|dejavu sans|sans-serif|serif|monospace|cursive|' +
    'fantasy|system-ui|-apple-system|blinkmacsystemfont|ui-sans-serif|ui-serif|ui-monospace|ui-rounded|emoji|math|inherit|initial|' +
    'apple color emoji|segoe ui emoji|segoe ui symbol|noto color emoji').split('|'),
);
export const isSystemFont = (name) => SYSTEM_FONTS.has(String(name).toLowerCase());

/** "Open Sans", 'Brandon Grotesque', sans-serif -> ["Open Sans", "Brandon Grotesque", "sans-serif"] */
export function parseFontStack(stack) {
  return (String(stack || '').match(/"[^"]*"|'[^']*'|[^,]+/g) || []).map((f) => f.trim().replace(/^["']|["']$/g, '').trim()).filter(Boolean);
}

/** The ids Fontsource might file a family under: the plain slug, then the slug with a trailing weight word removed. */
export function fontsourceIds(family) {
  const slug = String(family)
    .toLowerCase()
    .replace(/[_\s]+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/^-+|-+$/g, '');
  if (!slug) return [];
  const ids = [slug];
  const bare = slug.replace(/-(thin|hairline|extra-?light|ultra-?light|light|regular|normal|book|medium|semi-?bold|demi-?bold|bold|extra-?bold|ultra-?bold|black|heavy|italic)$/, '');
  if (bare && bare !== slug) ids.push(bare);
  return ids;
}

/**
 * The families the site asks for, by the job they do. `pages` is
 * [{ url, fonts: [{ role, stack, weight, style, chars, size }] }].
 * The first family in a stack is the face they chose, whether or not it loaded here.
 */
export function summariseFonts(pages) {
  const byRole = new Map();
  for (const page of pages) {
    for (const f of page.fonts || []) {
      const family = parseFontStack(f.stack)[0];
      if (!family) continue;
      const key = `${f.role}|${family.toLowerCase()}`;
      const cur = byRole.get(key) || { role: f.role, family, chars: 0, weights: new Set(), styles: new Set(), stack: f.stack, source: page.url, size: 0 };
      cur.chars += f.chars;
      cur.weights.add(Number(f.weight) || 400);
      cur.styles.add(f.style || 'normal');
      cur.size = Math.max(cur.size, f.size || 0);
      byRole.set(key, cur);
    }
  }
  const families = new Map();
  for (const role of ['heading', 'body', 'nav', 'button']) {
    const ranked = [...byRole.values()].filter((f) => f.role === role).sort((a, b) => b.chars - a.chars);
    // The runner-up only counts when it carries a real share of the text.
    for (const f of ranked.filter((x, i) => i === 0 || (i === 1 && x.chars >= ranked[0].chars * 0.25))) {
      const key = f.family.toLowerCase();
      const cur = families.get(key) || { family: f.family, roles: [], weights: new Set(), styles: new Set(), stack: f.stack, system: isSystemFont(f.family), source: f.source };
      if (!cur.roles.includes(role)) cur.roles.push(role);
      for (const w of f.weights) cur.weights.add(w);
      for (const s of f.styles) cur.styles.add(s);
      families.set(key, cur);
    }
  }
  return [...families.values()].map((f) => ({ ...f, weights: [...f.weights].sort((a, b) => a - b), styles: [...f.styles] }));
}

// ----- facts in the text -----

/** The sentence around a match, so a claim always comes with the words it was found in. */
export function sentenceAt(text, index, length) {
  const hard = (ch) => ch === '\n' || ch === '•' || ch === '|';
  const stop = (i) => hard(text[i]) || (/[.!?]/.test(text[i]) && (i + 1 >= text.length || /\s/.test(text[i + 1])));
  let start = index;
  while (start > 0 && !stop(start - 1) && index - start < 240) start--;
  let end = index + length;
  while (end < text.length && !stop(end) && end - index < 280) end++;
  if (end < text.length && /[.!?]/.test(text[end])) end++;
  return text.slice(start, end).replace(/\s+/g, ' ').trim();
}

// Schemes, registers, trade bodies and review sites a UK local business might name.
// Acronyms that are also ordinary words are matched in capitals only.
const SCHEMES = [
  ['Gas Safe', /\bgas\s?safe(?:\s+regist(?:er|ered|ration))?\b/i],
  ['OFTEC', /\bOFTEC\b/i],
  ['NICEIC', /\bNICEIC\b/i],
  ['NAPIT', /\bNAPIT\b/i],
  ['ELECSA', /\bELECSA\b/i],
  ['ECA', /\bElectrical Contractors'? Association\b|\bECA\s+(?:member|registered|approved)/],
  ['Part P', /\bPart\s?P\b/],
  ['HETAS', /\bHETAS\b/i],
  ['FENSA', /\bFENSA\b/i],
  ['CERTASS', /\bCERTASS\b/i],
  ['TrustMark', /\btrust\s?mark\b/i],
  ['Checkatrade', /\bcheck\s?a\s?trade\b/i],
  ['Which? Trusted Trader', /\bwhich\??\s*trusted\s*traders?\b/i],
  ['TrustATrader', /\btrust\s?a\s?trader\b/i],
  ['Rated People', /\brated\s?people\b/i],
  ['MyBuilder', /\bmy\s?builder\b/i],
  ['Trustpilot', /\btrustpilot\b/i],
  ['Houzz', /\bhouzz\b/i],
  ['FMB', /\bFMB\b|\bFederation of Master Builders\b/],
  ['CHAS', /\bCHAS\b/],
  ['SafeContractor', /\bsafe\s?contractor\b/i],
  ['Constructionline', /\bconstruction\s?line\b/i],
  ['SMAS', /\bSMAS\b/],
  ['SSIP', /\bSSIP\b/],
  ['NFRC', /\bNFRC\b|\bNational Federation of Roofing Contractors\b/i],
  ['CompetentRoofer', /\bcompetent\s?roofer\b/i],
  ['Confederation of Roofing Contractors', /\bConfederation of Roofing Contractors\b|\bCORC\b/],
  ['Guild of Master Craftsmen', /\bGuild of Master Craftsm[ae]n\b/i],
  ['Guild of Master Chimney Sweeps', /\bGuild of Master (?:Chimney )?Sweeps\b/i],
  ['NACS', /\bNACS\b|\bNational Association of Chimney Sweeps\b/i],
  ['APICS', /\bAPICS\b/],
  ['Sweep Safe', /\bsweep\s?safe\b/i],
  ['CITB', /\bCITB\b/],
  ['CSCS', /\bCSCS\b/],
  ['City & Guilds', /\bcity\s*(?:&|and)\s*guilds\b/i],
  ['NVQ', /\bNVQ\b/],
  ['MCS', /\bMCS\s+(?:certified|accredited|approved|registered)\b|\bMicrogeneration Certification Scheme\b/],
  ['OZEV', /\bOZEV\b|\bOLEV\b/],
  ['NHBC', /\bNHBC\b/],
  ['LABC', /\bLABC\b/],
  ['Buy With Confidence', /\bbuy with confidence\b/i],
  ['Trading Standards', /\btrading standards\b/i],
  ['BPCA', /\bBPCA\b|\bBritish Pest Control Association\b/i],
  ['NPTA', /\bNPTA\b|\bNational Pest Technicians Association\b/i],
  ['Arboricultural Association', /\bArboricultural Association\b/i],
  ['NPTC', /\bNPTC\b/],
  ['Lantra', /\bLantra\b/i],
  ['BALI', /\bBALI\b|\bBritish Association of Landscape Industries\b/],
  ['APL', /\bAssociation of Professional Landscapers\b/i],
  ['Marshalls Register', /\bMarshalls\s+(?:Register(?:ed)?|Accredited|Approved)\b/i],
  ['Bradstone Assured', /\bBradstone Assured\b/i],
  ['GGF', /\bGGF\b|\bGlass (?:and|&) Glazing Federation\b/i],
  ['DGCOS', /\bDGCOS\b/],
  ['BAFE', /\bBAFE\b/],
  ['SSAIB', /\bSSAIB\b/],
  ['NSI', /\bNSI\s+(?:Gold|Silver|approved|accredited)\b|\bNational Security Inspectorate\b/],
  ['Master Locksmiths Association', /\bMaster Locksmiths Association\b|\bMLA\s+(?:approved|licensed|member)/],
  ['British Association of Removers', /\bBritish Association of Removers\b/i],
  ['National Guild of Removers', /\bNational Guild of Removers\b/i],
  ['DVSA', /\bDVSA\b/],
  ['DBS checked', /\b(?:DBS|CRB)\s+(?:checked|cleared|certified)\b/i],
  ['PASMA', /\bPASMA\b/],
  ['IPAF', /\bIPAF\b/],
  ['NASC', /\bNASC\b/],
  ['IOSH', /\bIOSH\b/],
  ['NEBOSH', /\bNEBOSH\b/],
  ['ISO 9001', /\bISO\s?9001\b/i],
  ['ISO 14001', /\bISO\s?14001\b/i],
  ['ISO 45001', /\bISO\s?45001\b/i],
  ['Federation of Small Businesses', /\bFederation of Small Businesses\b|\bFSB\s+member/],
  ['CIPHE', /\bCIPHE\b|\bChartered Institute of Plumbing\b/i],
  ['APHC', /\bAPHC\b/],
  ['WaterSafe', /\bwater\s?safe\b/i],
  ['Worcester Bosch Accredited', /\bWorcester(?:\s+Bosch)?\s+Accredited\b/i],
  ['Vaillant Advance', /\bVaillant\s+Advance\b/i],
  ['Dulux Select', /\bDulux Select\b/i],
  ['Painting and Decorating Association', /\bPainting (?:and|&) Decorating Association\b/i],
  ['Stroma', /\bStroma\b/],
  ['BESCA', /\bBESCA\b/],
  ['Waste carrier licence', /\bwaste carriers?'? licen[cs]e\b|\b(?:registered|licen[cs]ed) waste carriers?\b/i],
  ['Property Care Association', /\bProperty Care Association\b/i],
  ['Institute of Chimney Sweeps', /\bInstitute of Chimney Sweeps\b/i],
  ['NHBF', /\bNHBF\b|\bNational Hair (?:&|and) Beauty Federation\b/i],
  ['BABTAC', /\bBABTAC\b/],
  ['Food hygiene rating', /\bfood hygiene rating\b/i],
  ['Velux', /\bVelux\s+(?:certified|approved|registered)\b/i],
  ['Kitemark', /\bkitemark\b/i],
  ['Chamber of Commerce', /\bChamber of Commerce\b/i],
  ['RICS', /\bRICS\b/],
  ['CIOB', /\bCIOB\b/],
  ['Avetta', /\bAvetta\b/],
];

/** Every scheme named in a piece of text: [{ name, matched, index }]. */
export function accreditationsIn(text) {
  const s = String(text || '');
  const out = [];
  for (const [name, re] of SCHEMES) {
    const m = re.exec(s);
    if (m) out.push({ name, matched: m[0], index: m.index });
  }
  return out;
}

/** Schemes named in a page's text, each with the sentence it sits in. */
export function findAccreditations(text, source) {
  return accreditationsIn(text).map((a) => ({ name: a.name, matched: a.matched, sentence: sentenceAt(text, a.index, a.matched.length).slice(0, 320), where: 'text', source }));
}

// Things a brief may want to say, but only ever with the business's own sentence as evidence.
const MENTIONS = [
  ['insurance', /\bfully insured\b|\bpublic liability\b|\binsurance[- ]backed\b|\binsured (?:up )?to £\s?[\d,.]+\s?(?:m|million|k)?/gi],
  ['guarantee', /\b\d+[- ]?(?:year|yr)s?'?[- ]?(?:insurance[- ]backed )?guarantee\b|\bguaranteed?\b|\bwarrant(?:y|ies)\b/gi],
  ['established', /\b(?:est(?:ablished|\.|d\.?)?|since|founded|trading since|in business since|formed)\s+(?:in\s+)?((?:19|20)\d{2})\b/gi],
  ['experience', /\b(?:over |more than |nearly |almost )?(\d{1,2}|ten|fifteen|twenty|thirty|forty|fifty)\+?\s*years['’]?\s*(?:of\s+)?(?:experience|in the (?:trade|business|industry))\b/gi],
  ['family', /\bfamily[- ](?:run|owned|business|firm)\b/gi],
  ['free_quote', /\bfree(?:,? no[- ]obligation)? (?:quotes?|quotations?|estimates?|surveys?|consultations?|site visits?)\b|\bno[- ]obligation (?:quotes?|quotations?|estimates?)\b/gi],
  ['emergency', /\b24[\s/-]*(?:hours?|hr|7)\b|\bemergency (?:call[- ]?outs?|service|repairs?)\b|\bsame[- ]day\b/gi],
  ['price', /£\s?\d[\d,]*(?:\.\d{2})?(?:\s?(?:\+\s?VAT|per \w+|an hour|a day|each|pp))?/gi],
  ['hours', /\b(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*\b[^\n]{0,60}\b\d{1,2}(?:[:.]\d{2})?\s?(?:am|pm|:\d{2})/gi],
];

/** Sentences that carry a possible claim (insured, established, prices, hours ...). Quotes, never conclusions. */
export function findMentions(text, source, perKind = 5) {
  const s = String(text || '');
  const out = [];
  for (const [kind, re] of MENTIONS) {
    const seen = new Set();
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(s)) && seen.size < perKind) {
      const sentence = sentenceAt(s, m.index, m[0].length).slice(0, 320);
      if (seen.has(sentence)) continue;
      seen.add(sentence);
      const row = { kind, text: m[0], sentence, source };
      if (kind === 'established') row.year = Number(m[1]);
      out.push(row);
    }
  }
  return out;
}

const POSTCODE_AREAS = new Set(
  ('AB AL B BA BB BD BH BL BN BR BS BT CA CB CF CH CM CO CR CT CV CW DA DD DE DG DH DL DN DT DY E EC EH EN EX FK FY G GL GU GY HA HD HG ' +
    'HP HR HS HU HX IG IM IP IV JE KA KT KW KY L LA LD LE LL LN LS LU M ME MK ML N NE NG NN NP NR NW OL OX PA PE PH PL PO PR RG RH RM S ' +
    'SA SE SG SK SL SM SN SO SP SR SS ST SW SY TA TD TF TN TQ TR TS TW UB W WA WC WD WF WN WR WS WV YO ZE').split(' '),
);

/** Full UK postcodes in a piece of text, normalised ("ls29 8la" -> "LS29 8LA"), in order of first appearance. */
export function findPostcodes(text) {
  const out = new Map();
  for (const m of String(text || '').matchAll(/\b([A-Za-z]{1,2})(\d[A-Za-z\d]?)\s{0,2}(\d[A-Za-z]{2})\b/g)) {
    const area = m[1].toUpperCase();
    if (!POSTCODE_AREAS.has(area)) continue;
    const pc = `${area}${m[2].toUpperCase()} ${m[3].toUpperCase()}`;
    const cur = out.get(pc) || { postcode: pc, count: 0, index: m.index };
    cur.count++;
    out.set(pc, cur);
  }
  return [...out.values()];
}

/** The lines of text that end in a postcode: usually the address as they print it. */
export function addressAround(text, index) {
  const s = String(text || '');
  let end = s.indexOf('\n', index);
  if (end === -1) end = s.length;
  let start = s.lastIndexOf('\n', index) + 1;
  // Addresses are often set one part to a line; take the short lines just above as well.
  for (let i = 0; i < 4 && start > 0; i++) {
    const prev = s.lastIndexOf('\n', start - 2) + 1;
    const line = s.slice(prev, start - 1).trim();
    if (!line || line.length > 60 || /[.!?]$/.test(line)) break;
    start = prev;
  }
  return s.slice(start, end).replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, ', ').trim().slice(0, 300);
}

/** UK phone numbers written in text (not in links), through ukPhone so only real shapes survive. */
export function findPhones(text) {
  const out = new Map();
  for (const m of String(text || '').matchAll(/(?<![\d+])(?:\+44\s?\(?0?\)?\s?|\(?0)\d(?:[\s().-]{0,2}\d){8,9}(?!\d)/g)) {
    const p = ukPhone(m[0]);
    if (p && !out.has(p.e164)) out.set(p.e164, { ...p, raw: m[0].trim(), index: m.index });
  }
  return [...out.values()];
}

const NOT_AN_EMAIL = /\.(png|jpe?g|gif|webp|svg|css|js)$|@(example\.|domain\.|email\.com|yourdomain|sentry|wixpress\.com|.*\.wix\.com)|^(you|your|name|email|user)@/i;
export function findEmails(text) {
  const out = new Set();
  for (const m of String(text || '').matchAll(/[A-Z0-9._%+-]+@[A-Z0-9-]+(?:\.[A-Z0-9-]+)*\.[A-Z]{2,}/gi)) {
    const e = m[0].toLowerCase().replace(/^\.+|\.+$/g, '');
    if (!NOT_AN_EMAIL.test(e)) out.add(e);
  }
  return [...out];
}

/** Company number, VAT number and copyright year, each with the words they were found in. */
export function findLegal(text, source) {
  const s = String(text || '');
  const out = { company_numbers: [], vat_numbers: [], copyright_years: [] };
  const once = (list, key, row) => {
    if (!list.some((r) => r[key] === row[key])) list.push(row);
  };
  for (const m of s.matchAll(/\b(?:company|co\.?|registered|registration|reg\.?)\s*(?:in\s+(?:england|scotland|wales|northern ireland)(?:\s*(?:and|&)\s*wales)?\s*)?(?:number|no\.?|num\.?|#)?\s*[:.]?\s*((?:SC|NI|OC|SO|NC)\d{6}|\d{8}|\d{7})\b/gi)) {
    if (/\bvat\b/i.test(s.slice(Math.max(0, m.index - 12), m.index + 6))) continue;
    once(out.company_numbers, 'number', { number: m[1].toUpperCase().padStart(8, '0'), sentence: sentenceAt(s, m.index, m[0].length).slice(0, 240), source });
  }
  for (const m of s.matchAll(/\bVAT\s*(?:reg(?:istration|istered)?\.?)?\s*(?:number|no\.?|num\.?|#)?\s*[:.]?\s*((?:GB)?\s?\d{3}\s?\d{4}\s?\d{2})\b/gi)) {
    once(out.vat_numbers, 'number', { number: m[1].replace(/\s+/g, '').replace(/^GB/i, ''), sentence: sentenceAt(s, m.index, m[0].length).slice(0, 240), source });
  }
  for (const m of s.matchAll(/(?:©|\(c\)|&copy;|\bcopyright\b)\s*(?:©\s*)?(?:((?:19|20)\d{2})\s*[-–—]\s*)?((?:19|20)\d{2})/gi)) {
    once(out.copyright_years, 'year', { year: Number(m[2]), from_year: m[1] ? Number(m[1]) : null, sentence: sentenceAt(s, m.index, m[0].length).slice(0, 200), source });
  }
  return out;
}

const SOCIAL_HOSTS = [
  ['facebook', /(^|\.)facebook\.com$|(^|\.)fb\.com$|^fb\.me$/, /\/(sharer|share\.php|dialog|plugins|tr)\b|\/sharer\.php/],
  ['instagram', /(^|\.)instagram\.com$/, /\/(p|reel|explore)\//],
  ['twitter', /(^|\.)(twitter|x)\.com$/, /\/(intent|share|home)\b/],
  ['linkedin', /(^|\.)linkedin\.com$/, /\/(shareArticle|sharing)\b/],
  ['youtube', /(^|\.)youtube\.com$|^youtu\.be$/, /\/(embed|watch)\b/],
  ['tiktok', /(^|\.)tiktok\.com$/, null],
  ['pinterest', /(^|\.)pinterest\.[a-z.]+$/, /\/pin\/create/],
  ['nextdoor', /(^|\.)nextdoor\.[a-z.]+$/, null],
  ['threads', /(^|\.)threads\.net$/, null],
];
const PROFILE_HOSTS = [
  ['checkatrade', /(^|\.)checkatrade\.com$/],
  ['trustatrader', /(^|\.)trustatrader\.com$/],
  ['yell', /(^|\.)yell\.com$/],
  ['mybuilder', /(^|\.)mybuilder\.com$/],
  ['rated-people', /(^|\.)ratedpeople\.com$/],
  ['trustpilot', /(^|\.)trustpilot\.com$/],
  ['which', /(^|\.)which\.co\.uk$/],
  ['houzz', /(^|\.)houzz\.[a-z.]+$/],
  ['bark', /(^|\.)bark\.com$/],
  ['google-maps', /^(www\.)?google\.[a-z.]+$|^maps\.google\.[a-z.]+$|^goo\.gl$|^maps\.app\.goo\.gl$|^g\.page$|^g\.co$/],
  ['tripadvisor', /(^|\.)tripadvisor\.[a-z.]+$/],
  ['fresha', /(^|\.)fresha\.com$/],
  ['treatwell', /(^|\.)treatwell\.co\.uk$/],
  ['booksy', /(^|\.)booksy\.com$/],
];

/**
 * Everything on one page that says how to reach the business or where else
 * it lives online. `probe` is what probePage returned for the page.
 */
export function findContacts(probe, source) {
  const phones = [];
  const emails = [];
  const whatsapp = [];
  const socials = [];
  const profiles = [];
  const maps = [];
  for (const l of probe.links || []) {
    const href = l.href;
    if (/^tel:/i.test(href)) {
      const p = ukPhone(decodeURIComponent(href.slice(4)));
      if (p) phones.push({ ...p, raw: l.text || href.slice(4), from: 'tel-link', source });
      continue;
    }
    if (/^mailto:/i.test(href)) {
      const e = decodeURIComponent(href.slice(7).split('?')[0]).trim().toLowerCase();
      if (/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/.test(e) && !NOT_AN_EMAIL.test(e)) emails.push({ address: e, from: 'mailto-link', source });
      continue;
    }
    let u;
    try {
      u = new URL(href);
    } catch {
      continue;
    }
    const host = u.hostname.toLowerCase();
    if (/^wa\.me$|(^|\.)whatsapp\.com$/.test(host) || u.protocol === 'whatsapp:') {
      const digits = (u.searchParams.get('phone') || u.pathname).replace(/\D/g, '');
      whatsapp.push({ href, phone: ukPhone(`+${digits}`) || ukPhone(digits), source });
      continue;
    }
    const social = SOCIAL_HOSTS.find(([, re]) => re.test(host));
    if (social) {
      if (!(social[2] && social[2].test(u.pathname)) && u.pathname.replace(/\/+$/, '').length > 0) socials.push({ network: social[0], url: href.split('#')[0], source });
      continue;
    }
    const profile = PROFILE_HOSTS.find(([, re]) => re.test(host));
    if (profile) {
      if (profile[0] === 'google-maps') {
        if (/maps|place|g\.page|goo\.gl/i.test(href)) maps.push({ url: href, source });
      } else profiles.push({ site: profile[0], url: href.split('#')[0], source });
    }
  }
  for (const src of probe.embeds || []) if (/google\.[a-z.]+\/maps|maps\.google\./i.test(src)) maps.push({ url: src, source, embedded: true });
  const text = probe.text || '';
  for (const p of findPhones(text)) phones.push({ e164: p.e164, display: p.display, mobile: p.mobile, raw: p.raw, from: 'text', source });
  for (const e of findEmails(text)) emails.push({ address: e, from: 'text', source });
  const postcodes = findPostcodes(text).map((p) => ({ postcode: p.postcode, count: p.count, source }));
  const addresses = [];
  for (const block of probe.address_blocks || []) {
    const pc = findPostcodes(block)[0];
    addresses.push({ text: block.replace(/\s*\n\s*/g, ', '), postcode: pc ? pc.postcode : null, from: 'address-block', source });
  }
  for (const p of findPostcodes(text).slice(0, 4)) {
    const line = addressAround(text, p.index);
    if (line.length >= 10) addresses.push({ text: line, postcode: p.postcode, from: 'text', source });
  }
  return { phones, emails, whatsapp, socials, profiles, maps, postcodes, addresses };
}

// ----- JSON-LD -----

const DAY_KEYS = { mo: 'mon', tu: 'tue', we: 'wed', th: 'thu', fr: 'fri', sa: 'sat', su: 'sun' };
const DAY_ORDER = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const dayKey = (v) => DAY_KEYS[String(v || '').replace(/^https?:\/\/schema\.org\//i, '').slice(0, 2).toLowerCase()] || null;
const hhmm = (v) => {
  const m = String(v || '').match(/^(\d{1,2}):?(\d{2})?/);
  return m ? `${m[1].padStart(2, '0')}:${m[2] || '00'}` : null;
};

/**
 * schema.org opening hours -> the contract's hours shape, or null when they
 * cannot be read without guessing. Days the markup does not mention stay null
 * (unknown), never [] (closed): silence is not a statement.
 */
export function hoursFromSchema(openingHours, spec) {
  const hours = Object.fromEntries(DAY_ORDER.map((d) => [d, null]));
  let any = false;
  const add = (day, opens, closes) => {
    if (!day || !opens || !closes) return;
    hours[day] = hours[day] || [];
    hours[day].push([opens, closes === '00:00' && opens !== '00:00' ? '24:00' : closes]);
    any = true;
  };
  for (const s of [].concat(spec || [])) {
    if (!s || typeof s !== 'object') continue;
    for (const d of [].concat(s.dayOfWeek || [])) add(dayKey(d), hhmm(s.opens), hhmm(s.closes));
  }
  if (!any) {
    for (const line of [].concat(openingHours || []).flatMap((x) => String(x).split(/;|\n/))) {
      const m = line.trim().match(/^([A-Za-z,\s-]+?)\s+(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})$/);
      if (!m) continue;
      for (const part of m[1].split(',')) {
        const [from, to] = part.trim().split('-').map((x) => dayKey(x.trim()));
        if (!from) continue;
        const a = DAY_ORDER.indexOf(from);
        const b = to ? DAY_ORDER.indexOf(to) : a;
        for (let i = a; i <= (b >= a ? b : a); i++) add(DAY_ORDER[i], hhmm(m[2]), hhmm(m[3]));
      }
    }
  }
  return any ? hours : null;
}

const NOT_A_BUSINESS = /^(WebSite|WebPage|BreadcrumbList|ListItem|ImageObject|SearchAction|Person|Article|BlogPosting|NewsArticle|FAQPage|Question|Answer|Product|Offer|Review|Rating|AggregateRating|PostalAddress|GeoCoordinates|OpeningHoursSpecification|ItemList|SiteNavigationElement|CollectionPage|ContactPage|AboutPage|VideoObject|Service)$/;
const text1 = (v) => (v == null ? null : String(Array.isArray(v) ? v[0] : typeof v === 'object' ? v.name || v['@value'] || v.url || '' : v).trim().slice(0, 500) || null);
const urlOf = (v, base) => {
  const one = Array.isArray(v) ? v[0] : v;
  const raw = one && typeof one === 'object' ? one.url || one.contentUrl || one['@id'] : one;
  return raw ? absUrl(String(raw), base) : null;
};

/**
 * The business described in a page's JSON-LD, normalised. `raw` is the text
 * of each ld+json script. Parsed with JSON.parse only; broken blocks are skipped.
 */
export function parseJsonLd(raw, source) {
  const nodes = [];
  const flatten = (n, depth = 0) => {
    if (depth > 6 || n == null) return;
    if (Array.isArray(n)) n.forEach((x) => flatten(x, depth + 1));
    else if (typeof n === 'object') {
      nodes.push(n);
      if (n['@graph']) flatten(n['@graph'], depth + 1);
    }
  };
  for (const t of raw || []) {
    try {
      flatten(JSON.parse(String(t).trim().replace(/^<!--|-->$/g, '')));
    } catch {
      /* not valid JSON: skip the block */
    }
  }
  const out = [];
  for (const n of nodes) {
    const types = [].concat(n['@type'] || []).map(String);
    if (!types.length || types.every((t) => NOT_A_BUSINESS.test(t))) continue;
    const businessy = n.telephone || n.address || n.openingHours || n.openingHoursSpecification || n.geo || n.aggregateRating || n.sameAs || n.logo;
    if (!n.name || !businessy) continue;
    const a = n.address && typeof n.address === 'object' ? [].concat(n.address)[0] : null;
    const r = n.aggregateRating && typeof n.aggregateRating === 'object' ? n.aggregateRating : null;
    const g = n.geo && typeof n.geo === 'object' ? n.geo : null;
    out.push({
      types,
      name: text1(n.name),
      legal_name: text1(n.legalName),
      description: text1(n.description),
      url: urlOf(n.url, source),
      telephone: text1(n.telephone),
      phone: ukPhone(text1(n.telephone)),
      email: text1(n.email) ? text1(n.email).replace(/^mailto:/i, '').toLowerCase() : null,
      address: a
        ? { street: text1(a.streetAddress), locality: text1(a.addressLocality), region: text1(a.addressRegion), postcode: text1(a.postalCode), country: text1(a.addressCountry) }
        : typeof n.address === 'string'
          ? { text: n.address.slice(0, 300) }
          : null,
      geo: g && g.latitude != null ? { lat: Number(g.latitude), lng: Number(g.longitude) } : null,
      opening_hours: n.openingHours ? [].concat(n.openingHours).map(String).slice(0, 14) : null,
      hours: hoursFromSchema(n.openingHours, n.openingHoursSpecification),
      aggregate_rating: r ? { value: Number(r.ratingValue) || null, count: Number(r.reviewCount || r.ratingCount) || null, best: Number(r.bestRating) || null } : null,
      same_as: [].concat(n.sameAs || []).map(String).filter((x) => /^https?:/i.test(x)).slice(0, 20),
      logo: urlOf(n.logo, source),
      image: urlOf(n.image, source),
      price_range: text1(n.priceRange),
      founding_date: text1(n.foundingDate),
      area_served: [].concat(n.areaServed || []).map(text1).filter(Boolean).slice(0, 40),
      vat_id: text1(n.vatID),
      source,
    });
  }
  return out;
}

// ----- logo -----

const PLATFORM_ICONS = /assets\.squarespace\.com\/universal\/default-favicon|wix\.com\/favicon|parastorage\.com\/client\/pfavico|s\.w\.org\/|\/wp-includes\/images\/w-logo|img1\.wsimg\.com\/.*favicon|godaddy|weebly\.com\/.*favicon|cdn\.shopify\.com\/.*favicon-default/i;

/** Words that identify the business, for matching against a logo's file name and alt text. */
export function nameTokens(...names) {
  const dull = new Set(['the', 'and', 'ltd', 'limited', 'llp', 'plc', 'www', 'com', 'co', 'uk', 'org', 'net', 'home', 'welcome', 'services', 'service']);
  const out = new Set();
  for (const n of names) {
    for (const t of String(n || '').toLowerCase().split(/[^a-z0-9]+/)) if (t.length >= 4 && !dull.has(t)) out.add(t);
  }
  return [...out];
}

/**
 * Score a logo candidate 0 to 100 from where it was found and what the file
 * turned out to be. `c.img` is img.py logo's result (null when the file could
 * not be read). Every point is explained in `why`, so a wrong choice can be argued with.
 */
export function scoreLogo(c, { tokens = [], viewportWidth = 1280 } = {}) {
  let score = 0;
  const why = [];
  const add = (n, text) => {
    score += n;
    why.push(`${n >= 0 ? '+' : ''}${n} ${text}`);
  };
  const onPage = c.kind === 'img' || c.kind === 'inline-svg' || c.kind === 'css-background';
  if (onPage) {
    if (c.in_header) add(28, 'in the header');
    else if (c.top) add(14, 'at the top of the page');
    else if (c.in_footer) add(4, 'in the footer');
    if (c.home_link) add(14, 'links to the home page');
    if (c.hints && c.hints.length) add(Math.min(24, 14 + 4 * c.hints.length), `"logo" in its ${c.hints.join(', ')}`);
    if (c.pages > 1) add(6, `on ${c.pages} pages`);
    if (c.visible === false) add(-10, 'not shown at desktop width');
    if (c.rect && c.rect.w > viewportWidth * 0.6) add(-18, 'spans the page, so more likely a banner');
  }
  const also = new Set([c.kind, ...(c.also || [])]);
  if (also.has('jsonld-logo')) add(26, 'declared as the logo in JSON-LD');
  if (also.has('apple-touch-icon')) add(onPage ? 4 : 12, 'the touch icon');
  if (also.has('icon')) add(onPage ? 3 : 6, 'the favicon');
  if (also.has('og-image')) add(onPage ? 3 : 4, 'the sharing image');
  if (!onPage && /logo/i.test(c.source_url || '')) add(14, '"logo" in its address');
  if (c.source_url && PLATFORM_ICONS.test(c.source_url)) add(-50, "the site builder's default icon, not theirs");

  const words = `${fileTokens(c.source_url || '').join('')} ${String(c.alt || '').toLowerCase().replace(/[^a-z0-9]+/g, '')}`;
  if (tokens.length && tokens.some((t) => words.includes(t))) add(12, 'file name or alt text matches the business name');
  const third = accreditationsIn(`${fileTokens(c.source_url || '').join(' ')} ${c.alt || ''}`)[0];
  if (third) add(-60, `names a scheme (${third.name}), so it is their badge, not this business's logo`);
  else if (/\b(facebook|instagram|twitter|linkedin|youtube|whatsapp|google|visa|mastercard|paypal)\b/i.test(`${fileTokens(c.source_url || '').join(' ')} ${c.alt || ''}`)) add(-60, 'names another company');

  if (!c.img) add(-40, 'the file could not be read as an image');
  else {
    const a = c.img.aspect;
    if (a >= 0.75 && a <= 6.5) add(10, 'a sensible logo shape');
    else if (a > 9) add(-15, 'a very wide strip');
    else if (a < 0.5) add(-8, 'much taller than wide');
    const w = (c.natural && c.natural.w) || c.img.w;
    if (c.vector) add(12, 'vector artwork');
    else if (w < 48) add(-25, `tiny (${w}px wide)`);
    else if (w < 110) add(-10, `small (${w}px wide)`);
    else if (w >= 300) add(10, `big enough (${w}px wide)`);
    else add(5, `usable size (${w}px wide)`);
    if (c.img.bg === 'photo') add(-30, 'busy background: looks like a photograph');
    else add(6, c.img.bg === 'transparent' ? 'transparent background' : 'flat background');
    if (!c.img.colors.length && !c.img.neutrals.length) add(-40, 'nothing visible in it');
  }
  return { score: Math.max(0, Math.min(100, Math.round(score))), why };
}

export const logoConfidence = (score) => (score >= 70 ? 'high' : score >= 45 ? 'medium' : 'low');

// ----- the site as a whole -----

/** Which builder made the site, from its generator tag and where its files come from. */
export function detectPlatform(p = {}, generator = '') {
  const g = String(generator || '');
  const hosts = (p.hosts || []).join(' ');
  if (/wordpress/i.test(g) || p.wp) return 'wordpress';
  if (/wix\.com/i.test(g) || /wixstatic\.com|parastorage\.com/.test(hosts) || p.wix) return 'wix';
  if (/squarespace/i.test(g) || /squarespace(-cdn)?\.com/.test(hosts) || p.squarespace) return 'squarespace';
  if (/weebly/i.test(g) || /weebly\.com|editmysite\.com/.test(hosts)) return 'weebly';
  if (/godaddy|starfield/i.test(g) || /wsimg\.com/.test(hosts)) return 'godaddy';
  if (/shopify/i.test(g) || /cdn\.shopify\.com/.test(hosts)) return 'shopify';
  if (/webflow/i.test(g) || p.webflow) return 'webflow';
  if (/joomla/i.test(g)) return 'joomla';
  if (/drupal/i.test(g)) return 'drupal';
  if (/duda/i.test(g) || /cdn-website\.com|multiscreensite\.com/.test(hosts)) return 'duda';
  if (/jimdo/i.test(g) || /jimdo/.test(hosts)) return 'jimdo';
  if (/frontpage|dreamweaver|golive|publisher|serif webplus|xara|netobjects/i.test(g)) return 'hand-built';
  if (p.frameset || (p.font_tags || 0) > 5 || ((p.tables || 0) >= 3 && !/bootstrap|jquery/i.test(hosts))) return 'hand-built';
  return null;
}

const CHALLENGE_TITLE = /^(just a moment|one moment,? please|checking your browser|attention required|please wait|verifying you are human|security check|access denied|are you a robot|pardon our interruption|request blocked|403 forbidden|forbidden|error 1020|human verification)/i;
const CHALLENGE_TEXT = /checking (if the site connection is secure|your browser)|verify(ing)? you are (a )?human|enable javascript and cookies to continue|complete the security check|unusual traffic from your|prove you are not a robot/i;

/**
 * Why a response counts as the site saying no (refused, rate limited, or a
 * bot check), or null. brand.mjs stops reading a site that says no: it does
 * not retry, wait the check out or look for another way in.
 */
export function refusalReason({ status, title, text }) {
  if (status === 401 || status === 403) return `the site refused the request (HTTP ${status})`;
  if (status === 429) return 'the site said too many requests (HTTP 429)';
  const t = String(title || '').trim();
  if (CHALLENGE_TITLE.test(t)) return `the site answered with a bot check ("${t.slice(0, 60)}")`;
  if (String(text || '').length < 800 && CHALLENGE_TEXT.test(String(text || ''))) return 'the site answered with a bot check';
  return null;
}
