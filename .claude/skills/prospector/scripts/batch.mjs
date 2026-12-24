#!/usr/bin/env node
// batch.mjs: the day's leads, found for free and with no AI involved.
//
//   node scripts/batch.mjs [--target 300] [--searches 90] [--min-worn 35] [--sources gmaps,thomson]
//                          [--trade roofer] [--town Leeds] [--dry]
//
// What it does, in order:
//   1. Takes the next trade and town from a rotation (36 trades x ~190 UK towns), remembered between runs.
//   2. Searches Google Maps and Thomson Local for that trade in that town.
//   3. Drops anyone already seen (by website, phone or email) or on the do-not-contact list.
//   4. Fetches each business's own website with plain HTTP (no browser): finds an email address the
//      business publishes there, and scores how worn the site is from what the page itself shows.
//   5. Keeps businesses with a worn site and a published email. Stops at --target.
//
// Output (under $PROSPECTOR_WORK/runs/<date>/):
//   leads.json       every kept lead with the reasons for its score
//   instantly.json   the same leads shaped for Instantly's "add leads in bulk"
//   later.json       businesses with no website or no email (phone only), kept for a text-message channel
// State (under $PROSPECTOR_STATE, default $PROSPECTOR_WORK/state): rotation.json, seen.jsonl, do-not-contact.txt
//
// It never sends anything. Loading instantly.json into a campaign is a separate, deliberate step.
import fs from 'node:fs/promises';
import path from 'node:path';
import { WORK, SKILL_DIR, curl, log, parseArgs, readJson, writeJson, exists, slugify, sleep } from './lib/common.mjs';
import { searchThomson, BlockedError } from './lib/listings.mjs';
import { openSession, searchGmaps, closeSession } from './lib/gmaps.mjs';
import { classifyUrl, extractEmails, cleanEmails, pickContactEmail, siteDomain, findCopyrightYear } from './lib/audit-rules.mjs';

const args = parseArgs();
if (args.help) { console.log((await fs.readFile(new URL(import.meta.url), 'utf8')).split('\n').slice(1, 22).map((l) => l.replace(/^\/\/ ?/, '')).join('\n')); process.exit(0); }
const config = await readJson(path.join(SKILL_DIR, 'config.json'));
const towns = await readJson(path.join(SKILL_DIR, 'data', 'towns.json'));
const TARGET = Number(args.target || config.outreach?.perDay || 300);
const MAX_SEARCHES = Number(args.searches || 90);
const MIN_WORN = Number(args['min-worn'] || config.outreach?.minWorn || 35);
const SOURCES = String(args.sources || 'gmaps,thomson').split(',');
const STATE = process.env.PROSPECTOR_STATE || path.join(WORK, 'state');
const day = new Date().toISOString().slice(0, 10);
const runDir = path.join(WORK, 'runs', day);
await fs.mkdir(STATE, { recursive: true }); await fs.mkdir(runDir, { recursive: true });

// ---- what we already know -------------------------------------------------
const seen = new Set();
const seenFile = path.join(STATE, 'seen.jsonl');
if (await exists(seenFile)) for (const line of (await fs.readFile(seenFile, 'utf8')).split('\n')) { if (!line) continue; try { for (const k of JSON.parse(line).k || []) seen.add(k); } catch {} }
const dncFile = path.join(STATE, 'do-not-contact.txt');
const dnc = new Set((await exists(dncFile)) ? (await fs.readFile(dncFile, 'utf8')).split('\n').map((l) => l.trim().toLowerCase()).filter((l) => l && !l.startsWith('#')) : []);
const blocked = (email, host) => dnc.has(email) || dnc.has(host) || dnc.has(email.split('@')[1]);
const keysOf = (c, host, email) => [host && `d:${host}`, c.phone?.e164 && `p:${c.phone.e164}`, email && `e:${email}`].filter(Boolean);
const remember = async (keys, why) => { for (const k of keys) seen.add(k); if (!args.dry) await fs.appendFile(seenFile, `${JSON.stringify({ k: keys, on: day, why })}\n`); };

// ---- rotation ---------------------------------------------------------------
const rotFile = path.join(STATE, 'rotation.json');
const rot = (await exists(rotFile)) ? await readJson(rotFile) : { i: 0 };
const trades = config.trades;
// Walk the grid diagonally so consecutive searches differ in both trade and town.
const pairAt = (i) => ({ trade: trades[i % trades.length], town: towns[(i * 7 + Math.floor(i / trades.length)) % towns.length] });

// ---- reading one website without a browser -----------------------------------
const get = async (url) => {
  const r = await curl(url, { timeout: 14, headers: { Accept: 'text/html,*/*;q=0.5', 'Accept-Language': 'en-GB,en;q=0.8' } });
  return { status: r.status, html: String(r.body || '').slice(0, 600000), final: url, headers: r.headers || {} };
};
const textOf = (html) => html.replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
function wornFrom(html, url, headers) {
  const reasons = []; let score = 0;
  const add = (n, why) => { score += n; reasons.push(why); };
  const year = new Date().getFullYear();
  if (!/<meta[^>]+name=["']?viewport/i.test(html)) add(40, 'not built for phones');
  if (/^http:\/\//.test(url)) add(12, 'no secure connection');
  const cy = findCopyrightYear(textOf(html), year);
  const cyear = cy && (cy.year || cy);
  if (cyear && year - cyear >= 4) add(Math.min(30, 8 + (year - cyear) * 3), `copyright says ${cyear}`);
  const lm = headers['last-modified'] ? new Date(headers['last-modified']).getFullYear() : null;
  if (lm && year - lm >= 4 && !cyear) add(Math.min(24, (year - lm) * 3), `last changed in ${lm}`);
  if ((html.match(/<table/gi) || []).length >= 3 && !/<(main|section|article)\b/i.test(html)) add(15, 'laid out with tables');
  if (/<font\b|<center\b|<marquee\b|bgcolor=/i.test(html)) add(12, 'markup from the 2000s');
  if (/\.swf\b|<frameset|<frame\b/i.test(html)) add(20, 'uses Flash or frames');
  if (/content=["'][^"']*(FrontPage|Dreamweaver|Serif WebPlus|WebPlus|iWeb|Xara|NetObjects|Mobirise 3|Joomla! 1\.|WordPress [1-4]\.)/i.test(html)) add(12, 'made with an old site builder');
  if (/jquery[.-]1\.[0-9]\b|jquery\/1\.[0-9]\./i.test(html)) add(6, 'scripts from before 2014');
  if (textOf(html).length < 600) add(10, 'almost no text');
  return { worn: Math.min(100, score), reasons };
}
const LTD = /\b(ltd|limited|llp|plc)\b\.?/i;
async function readSite(c) {
  const cls = classifyUrl(c.website);
  if (cls.kind !== 'site' && cls.kind !== 'free-builder') return { skip: cls.kind };
  let home;
  try { home = await get(cls.url); } catch { return { skip: 'unreachable' }; }
  if (!home.status || home.status >= 400 || home.html.length < 200) return { skip: 'unreachable' };
  const host = cls.host;
  let emails = cleanEmails(extractEmails(home.html), host);
  let pages = 1;
  if (!pickContactEmail(emails, host)) {
    // The contact page is where an address is most often printed.
    const m = [...home.html.matchAll(/<a[^>]+href=["']([^"'#]+)["'][^>]*>([\s\S]{0,80}?)<\/a>/gi)].find((x) => /contact|get in touch|enquir/i.test(`${x[1]} ${x[2]}`) && !/^(mailto|tel|javascript):/i.test(x[1]));
    if (m) {
      try {
        const u = new URL(m[1], home.final || cls.url);
        if (siteDomain(u.hostname) === siteDomain(host)) { const cp = await get(u.href); pages = 2; emails = cleanEmails([...emails, ...extractEmails(cp.html)], host); }
      } catch {}
    }
  }
  const email = pickContactEmail(emails, host);
  const w = cls.kind === 'free-builder' ? { worn: 70, reasons: [`free ${cls.label || 'site-builder'} address, not their own domain`] } : wornFrom(home.html, home.final || cls.url, home.headers);
  const title = (home.html.match(/<title[^>]*>([^<]{2,140})/i) || [])[1]?.trim() || null;
  return { host, email, emails, ...w, pages, title, ltd: LTD.test(c.name || '') || /\b(registered in england|company (no|number|reg)|companies house)\b/i.test(textOf(home.html)) };
}

// ---- the run ------------------------------------------------------------------
const leads = []; const later = []; const stats = { searches: 0, found: 0, fresh: 0, checked: 0, noEmail: 0, fine: 0, unreachable: 0, sources: {} };
let session = null; let mapsOff = !SOURCES.includes('gmaps');
const started = Date.now();
try {
  while (leads.length < TARGET && stats.searches < MAX_SEARCHES) {
    const { trade, town } = args.trade || args.town ? { trade: trades.find((t) => t.trade === args.trade) || trades[0], town: args.town || towns[0] } : pairAt(rot.i);
    rot.i += 1; stats.searches += 1;
    let found = [];
    if (!mapsOff) {
      try {
        session = session || (await openSession({ maxLoads: 400 }));
        const r = await searchGmaps(session, `${trade.query} in ${town}`, { max: 60, trade: trade.trade, town });
        found.push(...(r.candidates || []));
      } catch (e) {
        // Blocked, capped or changed: leave Google alone for the rest of this run and carry on with the directory.
        mapsOff = true; stats.maps_stopped = `${e.name}: ${String(e.message).slice(0, 140)}`; log(`batch: Google Maps stopped (${e.name}); continuing with Thomson Local`);
      }
    }
    if (SOURCES.includes('thomson')) {
      try { const r = await searchThomson({ query: trade.query, trade: trade.trade, town, max: 60, maxPages: 3 }); found.push(...(r.candidates || [])); }
      catch (e) { if (e instanceof BlockedError) { stats.thomson_stopped = String(e.message).slice(0, 140); SOURCES.splice(SOURCES.indexOf('thomson'), 1); } }
    }
    stats.found += found.length;
    for (const c of found) stats.sources[c.source] = (stats.sources[c.source] || 0) + 1;
    // New to us, one per website.
    const fresh = []; const local = new Set();
    for (const c of found) {
      const host = c.website ? classifyUrl(c.website).host : '';
      const keys = keysOf(c, host, null);
      if (!keys.length || keys.some((k) => seen.has(k) || local.has(k))) continue;
      keys.forEach((k) => local.add(k));
      fresh.push({ c, host });
    }
    stats.fresh += fresh.length;
    // Check the websites, eight at a time.
    let idx = 0;
    await Promise.all(Array.from({ length: 8 }, async () => {
      while (idx < fresh.length) {
        const { c, host } = fresh[idx++];
        if (!c.website) { later.push({ name: c.name, phone: c.phone?.e164 || null, town, trade: trade.trade, why: 'no website' }); await remember(keysOf(c, '', null), 'no-website'); continue; }
        const s = await readSite(c); stats.checked += 1;
        if (s.skip) { if (s.skip === 'unreachable') stats.unreachable += 1; later.push({ name: c.name, phone: c.phone?.e164 || null, town, trade: trade.trade, website: c.website, why: s.skip }); await remember(keysOf(c, host, null), s.skip); continue; }
        if (!s.email) { stats.noEmail += 1; later.push({ name: c.name, phone: c.phone?.e164 || null, town, trade: trade.trade, website: c.website, worn: s.worn, why: 'no email on the site' }); await remember(keysOf(c, host, null), 'no-email'); continue; }
        if (blocked(s.email, host)) { await remember(keysOf(c, host, s.email), 'do-not-contact'); continue; }
        if (s.worn < MIN_WORN) { stats.fine += 1; await remember(keysOf(c, host, s.email), 'site-fine'); continue; }
        if (seen.has(`e:${s.email}`)) continue;
        if (leads.length >= TARGET) return;
        // One address per business: a name already taken, or one that is a page of the main site, gets its town added.
        let slug = slugify(c.name);
        if (!slug || seen.has(`s:${slug}`) || (config.hosting?.reservedSlugs || []).includes(slug)) slug = slugify(`${c.name} ${town}`);
        if (seen.has(`s:${slug}`)) slug = `${slug}-${String(c.phone?.e164 || host).replace(/\W/g, '').slice(-4)}`;
        leads.push({ slug, name: c.name, email: s.email, website: c.website, phone: c.phone?.display || null, town, trade: trade.trade, worn: s.worn, reasons: s.reasons, ltd: s.ltd, rating: c.rating ?? null, reviews: c.reviews ?? null, source: c.source, found: day });
        await remember([...keysOf(c, host, s.email), `s:${slug}`], 'lead');
      }
    }));
    log(`batch: ${stats.searches} searches, ${leads.length}/${TARGET} leads (${trade.query} in ${town}: ${found.length} found, ${fresh.length} new)`);
    if (args.trade || args.town) break;
    await sleep(600);
  }
} finally {
  if (session) await closeSession(session).catch(() => {});
  if (!args.dry) await writeJson(rotFile, rot);
}
stats.minutes = Math.round((Date.now() - started) / 6000) / 10;
stats.leads = leads.length; stats.ltd = leads.filter((l) => l.ltd).length;
const prior = (await exists(path.join(runDir, 'leads.json'))) ? (await readJson(path.join(runDir, 'leads.json'))).leads || [] : [];
const all = [...prior, ...leads];
await writeJson(path.join(runDir, 'leads.json'), { day, stats, leads: all });
await writeJson(path.join(runDir, 'later.json'), later);
// Shaped for Instantly: one row a lead, the personal details as custom variables for the templates.
await writeJson(path.join(runDir, 'instantly.json'), all.map((l) => ({ email: l.email, company_name: l.name, website: l.website, phone: l.phone || '', custom_variables: { town: l.town, trade: l.trade, slug: l.slug, previewUrl: `${config.hosting?.publicOrigin || 'https://voltaradigital.com'}/${l.slug}` } })));
console.log(JSON.stringify({ runDir, ...stats }, null, 1));
