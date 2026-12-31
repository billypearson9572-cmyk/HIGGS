#!/usr/bin/env node
// batch.mjs: the day's leads, found for free and with no AI involved.
//
//   node scripts/batch.mjs [--target 300] [--searches 90] [--min-worn 35] [--sources gmaps,thomson]
//                          [--trade roofer] [--town Leeds] [--dry]
//
// What it does, in order:
//   1. Takes the next trade and town from a rotation (28 trades x ~190 UK towns), remembered between runs.
//   2. Searches Google Maps and Thomson Local for that trade in that town.
//   3. Drops anyone already seen (by website, phone or email) or on the do-not-contact list.
//   4. Fetches each business's own website with plain HTTP (no browser): finds an email address the
//      business publishes there, and scores how worn the site is from what the page itself shows.
//   5. Keeps two kinds of lead. Stops when --target email leads are found.
//        worn site    a dated website with an email address printed on it: can be emailed
//        no website   no website on their Google listing. A published email is looked for elsewhere
//                     (lib/emails.mjs); where none is found the lead is phone only, for a text or a call
//
// Output (under $PROSPECTOR_WORK/runs/<date>/):
//   leads.json       every kept lead with the reasons, Google rating and review count
//   leads.csv        the same as a spreadsheet; also appended to $PROSPECTOR_STATE/leads.csv, the running sheet
//   instantly.json   the email leads shaped for Instantly's "add leads in bulk", with the opening line
//   sms.csv          every lead with a mobile number, shaped for GoHighLevel's contact import
//   later.json       everything else worth keeping (site refused the visit, no email on the site)
// State (under $PROSPECTOR_STATE, default $PROSPECTOR_WORK/state): rotation.json, seen.jsonl, do-not-contact.txt, leads.csv
//
// It never sends anything. Loading instantly.json into a campaign is a separate, deliberate step.
import fs from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { WORK, SKILL_DIR, UA, log, parseArgs, readJson, writeJson, exists, slugify, sleep, curl } from './lib/common.mjs';
import { searchThomson, BlockedError } from './lib/listings.mjs';
import { openSession, searchGmaps, closeSession } from './lib/gmaps.mjs';
import { findEmails, distinctive } from './lib/emails.mjs';
import { classifyUrl, extractEmails, cleanEmails, pickContactEmail, siteDomain, findCopyrightYear, FREE_MAIL } from './lib/audit-rules.mjs';

const pexec = promisify(execFile);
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
// The address it ends at matters: a listing that says http:// often lands on https://, and the
// email we send must not call a secure site insecure.
const MARK = '\n@@prospector@@';
const get = async (url) => {
  try {
    const { stdout } = await pexec('curl', ['-sS', '-L', '--max-time', '14', '--max-filesize', '3000000', '-A', UA, '-H', 'Accept: text/html,*/*;q=0.5', '-H', 'Accept-Language: en-GB,en;q=0.8',
      '-w', `${MARK}%{http_code} %{url_effective} %header{last-modified}`, url], { maxBuffer: 8e6 });
    const i = stdout.lastIndexOf(MARK);
    const [code, final, ...lm] = stdout.slice(i + MARK.length).split(' ');
    return { status: Number(code) || 0, html: stdout.slice(0, i).slice(0, 600000), final: final || url, headers: { 'last-modified': lm.join(' ').trim() } };
  } catch { return { status: 0, html: '', final: url, headers: {} }; }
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

// The first lines of the email: what we actually saw, in plain words. Every clause is a fact read
// from their Google listing or their own website on the day, never a guess. The phrases are fixed
// (references/outreach.md lists them) so approved wording is all that is ever sent.
const SAID = [
  [/^not built for phones$/, () => "isn't built for phones"],
  [/^copyright says (\d{4})$/, (m) => `still shows a ${m[1]} copyright date`],
  [/^last changed in (\d{4})$/, (m) => `has a home page that hasn't changed since ${m[1]}`],
  [/^no secure connection$/, () => 'shows as "not secure" in the browser'],
  [/^free .* address/, () => "is on a free site-builder address rather than your own domain"],
  [/^(laid out with tables|markup from the 2000s|uses Flash or frames|made with an old site builder)$/, () => 'runs on very old code'],
];
// A listing name as you would say it: no keyword stuffing in brackets or after a dash, no SHOUTING.
function sayName(name) {
  let n = String(name || '').replace(/\s*[(\[][^)\]]*[)\]]\s*/g, ' ').split(/\s+[|\u2013\u2014-]\s+/)[0].replace(/\s+/g, ' ').trim();
  n = n.replace(/\b[A-Z][A-Z'&]{3,}\b/g, (w) => (/^(LTD|LIMITED|LLP|PLC)$/.test(w) ? w[0] + w.slice(1).toLowerCase() : w[0] + w.slice(1).toLowerCase()));
  return n || String(name || '');
}
function openingFor(l0) {
  const l = { ...l0, name: sayName(l0.name) };
  const stars = l.rating && l.reviews >= 3 && l.rating >= 4 ? `${l.rating} stars from ${l.reviews} Google reviews` : null;
  if (l.type === 'no-website') return stars ? `${l.name} has ${stars}, and no website on the Google listing for people to click through to.` : `I looked up ${l.name} on Google and there's no website on the listing for people to click through to.`;
  const said = []; for (const r of l.reasons) { for (const [re, say] of SAID) { const m = r.match(re); if (m) { const t = say(m); if (!said.includes(t)) said.push(t); break; } } }
  const fault = said.slice(0, 2).join(' and ') || 'is overdue a refresh';
  return stars ? `${l.name} has ${stars}, but the website ${fault}.` : `I had a look at the ${l.name.replace(/^the\s+/i, '')} website. It ${fault}.`;
}
async function readSite(c) {
  const cls = classifyUrl(c.website);
  if (cls.kind !== 'site' && cls.kind !== 'free-builder') return { skip: cls.kind };
  const home = await get(cls.url);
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
  // An address at a hosting or site-builder domain is a placeholder, not somebody's inbox.
  const picked = pickContactEmail(emails, host);
  const email = picked && /\.(vercel\.app|netlify\.app|wixsite\.com|github\.io|pages\.dev|web\.app|ueniweb\.com)$/i.test(picked.split('@')[1] || '') ? null : picked;
  const w = cls.kind === 'free-builder' ? { worn: 70, reasons: [`free ${cls.label || 'site-builder'} address, not their own domain`] } : wornFrom(home.html, home.final || cls.url, home.headers);
  const title = (home.html.match(/<title[^>]*>([^<]{2,140})/i) || [])[1]?.trim() || null;
  return { host, email, emails, ...w, pages, title, final: home.final, ltd: LTD.test(c.name || '') || /\b(registered in england|company (no|number|reg)|companies house)\b/i.test(textOf(home.html)) };
}

// One address per business: a name already taken, or one that is a page of the main site, gets its town added.
const taken = new Set();
function uniqueSlug(c, town, host) {
  const used = (x) => !x || seen.has(`s:${x}`) || taken.has(x) || (config.hosting?.reservedSlugs || []).includes(x);
  let slug = slugify(c.name);
  if (used(slug)) slug = slugify(`${c.name} ${town}`);
  if (used(slug)) slug = `${slug}-${String(c.phone?.e164 || host).replace(/\W/g, '').slice(-4)}`;
  taken.add(slug); return slug;
}

// ---- the run ------------------------------------------------------------------
const leads = []; const phoneLeads = []; const later = []; const stats = { searches: 0, found: 0, fresh: 0, checked: 0, noEmail: 0, fine: 0, unreachable: 0, sources: {} };
const emailLeads = () => leads.length;
let session = null; let mapsOff = !SOURCES.includes('gmaps');
const started = Date.now();
try {
  while (leads.length < TARGET && stats.searches < MAX_SEARCHES) {
    // Nothing left to search with: stop here rather than use up towns and trades that were never searched.
    if (mapsOff && !SOURCES.includes('thomson')) { stats.stopped_early = 'every source stopped; the remaining searches were not used up'; log('batch: every source has stopped, ending the run'); break; }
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
    // Google knows the rating; the directory often knows the website. Share both ways by phone number.
    const stars = new Map();
    for (const c of found) if (c.source === 'gmaps' && c.phone?.e164 && c.rating) stars.set(c.phone.e164, { rating: c.rating, reviews: c.reviews, maps_url: c.maps_url });
    for (const c of found) { const g = c.phone?.e164 && stars.get(c.phone.e164); if (g && !c.rating) Object.assign(c, { rating: g.rating, reviews: g.reviews, maps_url: g.maps_url || c.maps_url }); }
    const sitesByPhone = new Set(found.filter((c) => c.website && c.phone?.e164).map((c) => c.phone.e164));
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
        if (!c.website) {
          // "No website" only counts when Google's own listing has none and the directory does not know of one either.
          if (c.source === 'gmaps' && c.phone?.e164 && !sitesByPhone.has(c.phone.e164)) {
            const l = { type: 'no-website', slug: uniqueSlug(c, town, ''), name: c.name, email: null, website: null, phone: c.phone.display, town, trade: trade.trade, worn: null, reasons: ['no website on their Google listing'], ltd: LTD.test(c.name || ''), rating: c.rating ?? null, reviews: c.reviews ?? null, maps_url: c.maps_url || null, source: c.source, found: day };
            l.opening = openingFor(l); phoneLeads.push(l);
            await remember([...keysOf(c, '', null), `s:${l.slug}`], 'no-website-lead');
          } else { later.push({ name: c.name, phone: c.phone?.e164 || null, town, trade: trade.trade, why: 'no website listed' }); await remember(keysOf(c, '', null), 'no-website'); }
          continue;
        }
        const s = await readSite(c); stats.checked += 1;
        if (s.skip) { if (s.skip === 'unreachable') stats.unreachable += 1; later.push({ name: c.name, phone: c.phone?.e164 || null, town, trade: trade.trade, website: c.website, why: s.skip }); await remember(keysOf(c, host, null), s.skip); continue; }
        if (!s.email) {
          stats.noEmail += 1;
          // A worn site with no email printed on it is still a lead: it has a phone number, and an
          // email may turn up elsewhere (the lookup below treats it like a no-website business).
          if (s.worn >= MIN_WORN && c.phone?.e164) {
            const l = { type: 'worn-site', slug: uniqueSlug(c, town, host), name: c.name, email: null, website: s.final || c.website, phone: c.phone.display, town, trade: trade.trade, worn: s.worn, reasons: s.reasons, ltd: s.ltd, rating: c.rating ?? null, reviews: c.reviews ?? null, maps_url: c.maps_url || null, source: c.source, found: day };
            l.opening = openingFor(l); phoneLeads.push(l);
            await remember([...keysOf(c, host, null), `s:${l.slug}`], 'worn-phone-lead');
          } else { later.push({ name: c.name, phone: c.phone?.e164 || null, town, trade: trade.trade, website: c.website, worn: s.worn, why: 'no email on the site' }); await remember(keysOf(c, host, null), 'no-email'); }
          continue;
        }
        if (blocked(s.email, host)) { await remember(keysOf(c, host, s.email), 'do-not-contact'); continue; }
        if (s.worn < MIN_WORN) { stats.fine += 1; await remember(keysOf(c, host, s.email), 'site-fine'); continue; }
        if (seen.has(`e:${s.email}`)) continue;
        if (leads.length >= TARGET) return;
        const l = { type: 'worn-site', slug: uniqueSlug(c, town, host), name: c.name, email: s.email, website: s.final || c.website, phone: c.phone?.display || null, town, trade: trade.trade, worn: s.worn, reasons: s.reasons, ltd: s.ltd, rating: c.rating ?? null, reviews: c.reviews ?? null, maps_url: c.maps_url || null, source: c.source, found: day };
        l.opening = openingFor(l); leads.push(l);
        await remember([...keysOf(c, host, s.email), `s:${l.slug}`], 'lead');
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
// A no-website business has no email on its Google listing, but some print one elsewhere. Look.
if (phoneLeads.length && !args['no-email-lookup']) {
  const e = await findEmails(phoneLeads, { cap: Number(args.lookups || 80) });
  stats.email_lookups = e.looked; stats.no_website_with_email = e.found; if (e.stopped) stats.lookups_stopped = e.stopped;
  // An email on the business's own domain can mean a website that Google's listing does not link to.
  // If one answers there, the business is not "no website": it is a worn-site lead, or no lead at all.
  for (const l of phoneLeads) {
    if (l.type !== 'no-website' || !l.email) continue;
    const dom = l.email.split('@')[1].toLowerCase();
    if (FREE_MAIL.test(dom) || !distinctive(l.name).some((t) => t.length > 3 && dom.replace(/[^a-z0-9]/g, '').includes(t))) continue;
    const s = await readSite({ website: `https://${dom}/`, name: l.name });
    if (s.skip) continue; // nothing answers there
    if (s.worn >= MIN_WORN) { Object.assign(l, { type: 'worn-site', website: s.final || `https://${dom}/`, worn: s.worn, reasons: s.reasons, ltd: l.ltd || s.ltd }); l.opening = openingFor(l); }
    else { l.drop = true; later.push({ name: l.name, phone: l.phone, town: l.town, trade: l.trade, website: `https://${dom}/`, worn: s.worn, why: 'has a website that the Google listing does not link to' }); }
  }
  stats.had_a_site_after_all = phoneLeads.filter((l) => l.drop).length;
  for (let i = phoneLeads.length - 1; i >= 0; i -= 1) if (phoneLeads[i].drop) phoneLeads.splice(i, 1);
  if (!args.dry) for (const l of phoneLeads) if (l.email) await remember([`e:${l.email}`], 'no-website-lead');
}
// An address whose domain has no mail server bounces, and bounces hurt the sending inboxes. A free
// DNS lookup settles it; if the lookup itself fails, the address is kept.
const mailCache = new Map();
async function takesMail(dom) {
  if (mailCache.has(dom)) return mailCache.get(dom);
  const r = await curl(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(dom)}&type=MX`, { headers: { accept: 'application/dns-json' }, timeout: 15 });
  let ok = true;
  try { const j = JSON.parse(r.body); if (r.status === 200) ok = j.Status === 0 && (j.Answer || []).some((x) => x.type === 15); } catch { ok = true; }
  mailCache.set(dom, ok); return ok;
}
stats.dead_mail_domains = 0;
for (const l of [...leads, ...phoneLeads]) {
  if (!l.email || await takesMail(l.email.split('@')[1].toLowerCase())) continue;
  l.email = null; stats.dead_mail_domains += 1;
}
stats.leads = leads.length; stats.ltd = leads.filter((l) => l.ltd).length; stats.no_website = phoneLeads.filter((l) => l.type === 'no-website').length; stats.worn_no_email = phoneLeads.filter((l) => l.type === 'worn-site').length;
const prior = (await exists(path.join(runDir, 'leads.json'))) ? (await readJson(path.join(runDir, 'leads.json'))).leads || [] : [];
const fresh = [...leads, ...phoneLeads];
const all = [...prior, ...fresh];
await writeJson(path.join(runDir, 'leads.json'), { day, stats, leads: all });
await writeJson(path.join(runDir, 'later.json'), later);
// Shaped for Instantly: one row a lead, what we saw as custom variables for the approved templates.
const origin = config.hosting?.publicOrigin || 'https://voltaradigital.com';
await writeJson(path.join(runDir, 'instantly.json'), all.filter((l) => l.email && (!config.outreach?.ltdOnly || l.ltd)).map((l) => ({ email: l.email, company_name: sayName(l.name), website: l.website, phone: l.phone || '',
  custom_variables: { opening: l.opening, town: l.town, trade: l.trade, slug: l.slug, rating: l.rating ?? '', reviews: l.reviews ?? '', previewUrl: `${origin}/${l.slug}` } })));
// The spreadsheet. One row a business; "New website" is where its site will be once it is built.
const COLS = ['Business', 'Trade', 'Town', 'Kind of lead', 'Old website', 'New website', 'Site built', 'Email', 'Phone', 'Google rating', 'Google reviews', 'What we noticed', 'Opening line', 'Limited company', 'Google listing', 'Found', 'Status'];
const cell = (v) => { const t = v === null || v === undefined ? '' : String(v); return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
const rowOf = (l) => [l.name, l.trade, l.town, l.type === 'no-website' ? 'No website' : 'Worn website', l.website || '', `${origin}/${l.slug}`, 'no', l.email || '', l.phone || '', l.rating ?? '', l.reviews ?? '', l.reasons.join('; '), l.opening, l.ltd ? 'yes' : '', l.maps_url || '', l.found, l.email ? 'ready to email' : 'phone only'].map(cell).join(',');
await fs.writeFile(path.join(runDir, 'leads.csv'), `${COLS.join(',')}\n${all.map(rowOf).join('\n')}\n`);
// For a text-message channel (GoHighLevel's contact import): every lead with a UK mobile number.
// Landlines cannot take a text. "Also emailed" is there so nobody is hit on two channels by accident.
const e164 = (p) => { const d = String(p || '').replace(/\D/g, '').replace(/^44/, '0'); return /^07\d{9}$/.test(d) ? `+44${d.slice(1)}` : null; };
const SMS_COLS = ['Phone', 'Company Name', 'Tags', 'Opening line', 'Town', 'Trade', 'Google rating', 'Google reviews', 'Old website', 'Preview link', 'Limited company', 'Also emailed'];
const smsRow = (l) => [e164(l.phone), sayName(l.name), `prospector,${l.type},${l.trade}`.replace(/\s+/g, '-'), l.opening, l.town, l.trade, l.rating ?? '', l.reviews ?? '', l.website || '', `${origin}/${l.slug}`, l.ltd ? 'yes' : '', l.email ? 'yes' : ''].map(cell).join(',');
await fs.writeFile(path.join(runDir, 'sms.csv'), `${SMS_COLS.join(',')}\n${all.filter((l) => e164(l.phone)).map(smsRow).join('\n')}\n`);
stats.mobiles = all.filter((l) => e164(l.phone)).length;
if (!args.dry && fresh.length) {
  const sheet = path.join(STATE, 'leads.csv');
  if (!(await exists(sheet))) await fs.writeFile(sheet, `${COLS.join(',')}\n`);
  await fs.appendFile(sheet, `${fresh.map(rowOf).join('\n')}\n`);
}
console.log(JSON.stringify({ runDir, ...stats }, null, 1));
