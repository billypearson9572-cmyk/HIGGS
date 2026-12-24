#!/usr/bin/env node
// check.mjs: the gate a site passes before it is published.
//   node scripts/check.mjs <slug>      exit 1 if anything fails
//
// Three kinds of check, all read from files (no browser, no AI):
//   honest   every phone number, email, postcode, review and "N years" on the page is in what was
//            captured from the business (research.json). Nothing invented gets through.
//   labelled the page says it is a concept preview, is kept out of search, and has the take-down link.
//   made     none of the marks of a generated site: pill buttons, soft shadows, glass, gradient text,
//            emoji, stock phrases, the usual five fonts.
import fs from 'node:fs/promises';
import path from 'node:path';
import { WORK, parseArgs, readJson } from './lib/common.mjs';

const slug = parseArgs()._?.[0];
if (!slug) { console.log('Usage: node scripts/check.mjs <slug>'); process.exit(2); }
const lead = path.join(WORK, 'leads', slug);
const html = await fs.readFile(path.join(WORK, 'sites', slug, 'index.html'), 'utf8');
const css = await fs.readFile(path.join(lead, 'design', 'style.css'), 'utf8');
const site = await readJson(path.join(lead, 'design', 'site.json'));
const research = await readJson(path.join(lead, 'research.json'));
const fails = []; const warns = [];
const fail = (kind, msg) => fails.push(`${kind}: ${msg}`);
const warn = (kind, msg) => warns.push(`${kind}: ${msg}`);

// The business's part of the page: everything except Voltara's banner and the page data.
const body = html.replace(/<!--preview-only-->[\s\S]*?<!--\/preview-only-->/g, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<head>[\s\S]*?<\/head>/, '');
const text = body.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&copy;/g, '©').replace(/&#39;|&rsquo;/g, "'").replace(/\s+/g, ' ');
const norm = (s) => String(s).toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[^a-z0-9]+/g, ' ').trim();
const source = norm([research.pages.map((p) => [p.title, p.description, p.text, p.footer, JSON.stringify(p.sections), JSON.stringify(p.tables)].join(' ')).join(' '), JSON.stringify(research.photos.map((p) => [p.caption, p.alt]))].join(' '));
const digits = (s) => String(s).replace(/\D/g, '').replace(/^44/, '0');

// ---- honest ----
const known = new Set((research.contacts.phones || []).map(digits));
for (const m of body.matchAll(/href="tel:([^"]+)"/g)) if (!known.has(digits(m[1]))) fail('honest', `phone ${m[1]} is not one of theirs`);
for (const m of text.matchAll(/(?<!\d)0\d{2,4}[ ]?\d{3,4}[ ]?\d{3,4}(?!\d)/g)) if (!known.has(digits(m[0]))) fail('honest', `phone ${m[0]} is not one of theirs`);
const mails = new Set((research.contacts.emails || []).map((e) => e.toLowerCase()));
for (const m of body.matchAll(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi)) if (!mails.has(m[0].toLowerCase()) && !/voltaradigital\.com$/i.test(m[0])) fail('honest', `email ${m[0]} is not one of theirs`);
const pcs = new Set((research.contacts.postcodes || []).map((p) => p.replace(/\s/g, '').toUpperCase()));
for (const m of text.matchAll(/\b[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}\b/g)) if (!pcs.has(m[0].replace(/\s/g, ''))) fail('honest', `postcode ${m[0]} is not theirs`);
for (const m of body.matchAll(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/g)) {
  const q = norm(m[1].replace(/<footer[\s\S]*?<\/footer>/, '').replace(/<[^>]+>/g, ' '));
  const words = q.split(' ');
  // A quote may be trimmed to whole sentences, never reworded: its opening and closing words must be on their site.
  const head = words.slice(0, 7).join(' '); const tail = words.slice(-5).join(' ');
  const squash = (s) => s.replace(/ /g, '');
  if (!squash(source).includes(squash(head)) || !squash(source).includes(squash(tail))) fail('honest', `review not found on their site: "${words.slice(0, 9).join(' ')}..."`);
}
for (const m of text.matchAll(/\b(?:over |more than |nearly )?(\d{1,3})\+? years?\b|\b(?:since|established|est\.?) ((?:19|20)\d{2})\b|\b(\d{2,6})\+? (?:customers|jobs|projects|reviews|installs|installations)\b/gi)) {
  const n = m[1] || m[2] || m[3];
  if (!new RegExp(`\\b${n}\\b`).test(source)) fail('honest', `"${m[0]}" is not something their site says`);
}
if (/\b(4\.\d|5\.0)\s*(stars?|out of|\/ ?5)|★|⭐/.test(text) && !research.rating) fail('honest', 'a star rating is shown but none was captured');

// ---- labelled ----
if (!/<meta name="robots" content="noindex, nofollow">/.test(html)) fail('labelled', 'not kept out of search engines');
if (!/class="vd-banner"/.test(html) || !/Not their official website/.test(html)) fail('labelled', 'the concept-preview banner is missing');
if (!/Remove%20preview/.test(html)) fail('labelled', 'the take-down link is missing');
if (!/\(concept preview\)<\/title>/.test(html)) fail('labelled', 'the page title does not say concept preview');
if (/\{\{[^}]*\}\}|lorem ipsum|TODO|PLACEHOLDER/i.test(body)) fail('labelled', 'unfinished placeholder text on the page');

// ---- made ----
for (const m of css.matchAll(/border-radius:\s*([^;}]+)/g)) {
  const px = [...m[1].matchAll(/([\d.]+)(px|rem|em|%)/g)].map((x) => (x[2] === 'px' ? Number(x[1]) : x[2] === '%' ? Number(x[1]) * 10 : Number(x[1]) * 16));
  if (px.some((v) => v > 6)) fail('made', `rounded corners over 6px (${m[1].trim()})`);
}
if (/background-clip:\s*text|-webkit-text-fill-color:\s*transparent/.test(css)) fail('made', 'gradient-filled text');
if (/backdrop-filter/.test(css)) fail('made', 'frosted glass');
for (const m of css.matchAll(/box-shadow:\s*([^;}]+)/g)) for (const part of m[1].split(/,(?![^(]*\))/)) {
  const nums = [...part.matchAll(/(-?[\d.]+)(px|rem|em)?(?=\s|$)/g)].map((x) => Number(x[1]));
  if (nums.length >= 3 && nums[2] > 0 && !/inset/.test(part)) fail('made', `soft drop shadow (${part.trim()})`);
}
for (const m of css.matchAll(/(?:linear|radial|conic)-gradient\(([^;]+?)\)\s*[;,}]/g)) {
  const stops = [...new Set((m[1].match(/#[0-9a-f]{3,8}|rgba?\([^)]*\)|var\(--[a-z-]+\)|currentColor|transparent/gi) || []).map((x) => x.toLowerCase()))];
  if (stops.length > 1 && !stops.includes('transparent')) warn('made', `a colour gradient (${m[1].slice(0, 60)}): fine as a hard-edged device, not as a wash`);
}
const NEVER = ['inter', 'roboto', 'open-sans', 'lato', 'poppins', 'montserrat', 'dm-sans', 'manrope', 'space-grotesk', 'plus-jakarta-sans', 'instrument-serif', 'geist', 'outfit', 'sora'];
for (const role of ['display', 'text']) if (NEVER.includes(site.fonts?.[role]?.id)) fail('made', `${site.fonts[role].id} is one of the fonts every generated site uses`);
if (/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}]/u.test(text)) fail('made', 'emoji or symbol characters in the text');
if (/\u2014/.test(text)) fail('made', 'an em dash in the text');
const STOCK = /\b(elevate|seamless(ly)?|unleash|unlock|supercharge|game[- ]chang|cutting[- ]edge|world[- ]class|next[- ]level|tailored solutions|your trusted partner|look no further|one[- ]stop shop|we pride ourselves|passion(ate)? (for|about)|welcome to our website|transform your|take your .{3,20} to the next|in today's|peace of mind guaranteed)\b/i;
const st = text.match(STOCK); if (st && !source.includes(norm(st[0]))) fail('made', `stock phrase "${st[0]}"`);
if ((body.match(/<h1\b/g) || []).length !== 1) fail('made', 'there must be exactly one main heading');
for (const m of body.matchAll(/<img\b[^>]*>/g)) if (!/\balt="[^"]+"/.test(m[0])) fail('made', `a picture has no description (${(m[0].match(/src="([^"]+)"/) || [])[1] || ''})`);
if ((css.match(/text-transform:\s*uppercase/g) || []).length > 0 && (css.match(/letter-spacing:\s*0\.1[0-9]*em/g) || []).length > 2) warn('made', 'several small spaced-out capital labels: a common generated-site habit, use sparingly');
if (/<svg\b/.test(body) && (body.match(/<svg\b/g) || []).length > 3) warn('made', 'more than three icons: say it in words instead');

// More of the marks of a rushed, generated site (Billy's checklist, 24 December 2026).
const hsl = (hex) => {
  const h = hex.replace('#', ''); const f = h.length <= 4 ? [...h.slice(0, 3)].map((c) => parseInt(c + c, 16)) : [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [r, g, b2] = f.map((v) => v / 255); const mx = Math.max(r, g, b2); const mn = Math.min(r, g, b2); const l = (mx + mn) / 2; const d = mx - mn;
  if (!d) return { h: 0, s: 0, l };
  const hue = mx === r ? ((g - b2) / d + 6) % 6 : mx === g ? (b2 - r) / d + 2 : (r - g) / d + 4;
  return { h: hue * 60, s: d / (1 - Math.abs(2 * l - 1)), l };
};
const isPurple = (hex) => { const c = hsl(hex); return c.h >= 255 && c.h <= 315 && c.s >= 0.35 && c.l >= 0.2 && c.l <= 0.85; };
const brandHexes = JSON.stringify(site.palette || {}).match(/#[0-9a-f]{3,8}\b/gi) || [];
if (!brandHexes.some(isPurple)) for (const hex of new Set(css.match(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/gi) || [])) if (isPurple(hex)) fail('made', `purple (${hex}) on a brand that is not purple`);
const radii = new Set([...css.matchAll(/border-radius:\s*([^;}]+)/g)].map((m) => m[1].trim()).filter((v) => !/^0(px)?$/.test(v)));
if (radii.size > 2) fail('made', `${radii.size} different corner roundings (${[...radii].join(', ')}): pick one`);
const hovers = [...css.matchAll(/([^{}]*:hover[^{}]*)\{([^}]*)\}/g)].filter((m) => /transform\s*:/.test(m[2]));
for (const m of hovers) if (/rotate\(|scale\((?:1\.0[5-9]|1\.[1-9]|[2-9])/.test(m[2])) fail('made', `a hover that spins or swells (${m[1].trim().slice(0, 50)})`);
if (hovers.length > 3) fail('made', `${hovers.length} things move on hover: keep movement for one or two`);
for (const m of css.matchAll(/cubic-bezier\(([^)]+)\)/g)) { const v = m[1].split(',').map(Number); if (v[1] > 1.05 || v[3] > 1.05 || v[1] < -0.05 || v[3] < -0.05) fail('made', `a bouncing animation curve (${m[0]})`); }
const kf = css.match(/@keyframes\s+[\w-]*(bounce|wiggle|wobble|shake|jiggle|pulse|float|sparkle)[\w-]*/i); if (kf) fail('made', `a novelty animation (${kf[0]})`);
for (const m of body.matchAll(/<a\b[^>]*href="([^"]*)"/g)) {
  if (m[1] === '#' || m[1] === '' || /^javascript:/i.test(m[1])) fail('made', 'a link that goes nowhere');
  const soc = m[1].match(/^https?:\/\/(?:www\.)?(facebook|instagram|twitter|x|linkedin|tiktok|youtube)\.com\/?(.*)$/i);
  if (soc && !soc[2]) fail('made', `a ${soc[1]} link that only goes to ${soc[1]}'s front page`);
  if (soc && soc[2] && !(research.contacts.socials || []).some((u) => norm(u).includes(norm(soc[2].replace(/\/$/, ''))))) fail('honest', `a ${soc[1]} link that is not one of theirs (${m[1]})`);
}
const head = (html.match(/<head>[\s\S]*?<\/head>/) || [''])[0];
const desc = (head.match(/<meta name="description" content="([^"]*)"/) || [])[1] || '';
if (desc.length < 50) fail('made', 'no proper page description for search results and link previews');
if (!/<meta property="og:image" content="[^"]+"/.test(head)) fail('made', 'no picture for link previews');
if (!/<link rel="icon"/.test(head)) warn('made', 'no browser-tab icon (there was no logo to make one from)');
if (/<title>\s*(home|index|untitled|welcome)\b/i.test(head)) fail('made', 'the page title says nothing');
if (/all rights? reversed|copyright \d{4} your|made by me\b|created by your/i.test(text)) fail('made', 'a botched copyright line');
for (const m of body.matchAll(/(?:©|&copy;|copyright)\s*((?:19|20)\d{2})(?!\s*<\/span>)/gi)) if (Number(m[1]) !== new Date().getFullYear() && !/data-year/.test(body.slice(Math.max(0, m.index - 80), m.index + 40))) fail('made', `the copyright line says ${m[1]}`);
const TAGLINE = /\b(build your dreams?|launch faster|without limits|where ideas become|the future of \w+|dreams? (become|into) reality|your vision,? our|quality you can trust|excellence in every|second to none)\b/i;
const tg = text.match(TAGLINE); if (tg && !source.includes(norm(tg[0]))) fail('made', `an empty tagline ("${tg[0]}")`);
for (const m of body.matchAll(/<blockquote[^>]*>[\s\S]*?<\/blockquote>(?![\s\S]{0,200}?<(?:figcaption|cite|footer)\b)/g)) if (!/<(?:cite|footer)\b/.test(m[0])) fail('made', 'a review with nobody named as saying it');

console.log(JSON.stringify({ slug, ok: fails.length === 0, fails, warns }, null, 1));
process.exit(fails.length ? 1 : 0);
