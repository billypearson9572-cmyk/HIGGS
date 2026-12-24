#!/usr/bin/env node
// place.mjs: capture a business that has no website, from its Google listing.
//
//   node scripts/place.mjs --maps-url <listing link> --slug <slug> [--photos 12]
//   node scripts/place.mjs --query "Name, Town" --phone 01234567890 --slug <slug>
//
// Writes the same leads/<slug>/research.json that brand.mjs writes, so the design, build and
// check steps do not care where the facts came from: the listing's name, category, address,
// phone, opening hours, rating and review count, the owner's own description, the photographs
// on the listing, and up to five reviews with the reviewer's name as Google shows it.
// There is no logo on a listing: the site is type-led, in colours chosen for the trade and
// stated as a choice (site.json palette), never passed off as their brand.
import fs from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { WORK, SKILL_DIR, download, log, parseArgs, writeJson } from './lib/common.mjs';
import { openSession, fetchPlace, closeSession } from './lib/gmaps.mjs';
import { mapsSearchUrl } from './lib/listings.mjs';

const pexec = promisify(execFile);
const args = parseArgs();
const slug = args.slug;
if (!slug || (!args['maps-url'] && !args.query)) { console.log('Usage: node scripts/place.mjs --maps-url <link> --slug <slug>   or   --query "Name, Town" [--phone ...] --slug <slug>'); process.exit(2); }
const lead = path.join(WORK, 'leads', slug); const raw = path.join(lead, 'raw');
await fs.mkdir(path.join(raw, 'photos'), { recursive: true }); await fs.mkdir(path.join(raw, 'shots'), { recursive: true });
const url = args['maps-url'] || mapsSearchUrl(String(args.query).split(',')[0], String(args.query).split(',').slice(1).join(',').trim());
const match = args.query ? { name: String(args.query).split(',')[0].trim(), phone: args.phone ? String(args.phone) : null } : null;
const session = await openSession({ maxLoads: 12 });
let place = null; const errors = [];
try { place = await fetchPlace(session, url, { photos: Number(args.photos || 12), quotes: 5, match, shot: path.join(raw, 'shots', 'listing.png') }); }
catch (e) { errors.push(`${e.name}: ${String(e.message).split('\n')[0].slice(0, 300)}`); }
finally { await closeSession(session).catch(() => {}); }
if (!place) { console.log(JSON.stringify({ ok: false, errors: errors.length ? errors : ['No such listing, or it is not this business.'] })); process.exit(1); }

const img = async (...a) => JSON.parse((await pexec('python3', ['-I', path.join(SKILL_DIR, 'scripts', 'img.py'), ...a], { maxBuffer: 4e6 })).stdout);
const photos = []; let k = 0;
for (const ph of place.photos || []) {
  const src = ph.url || ph.src; if (!src) continue;
  const file = path.join(raw, 'photos', `p${String(k + 1).padStart(2, '0')}.jpg`);
  if (!(await download(src, file).then((r) => r.ok !== false, () => false))) continue;
  const info = await img('info', file).catch(() => ({ error: true }));
  if (info.error || info.w < 400 || info.h < 300) { await fs.rm(file, { force: true }); continue; }
  k += 1;
  photos.push({ src, file: path.relative(lead, file), w: info.w, h: info.h, caption: ph.caption || null, alt: null, by: ph.by || ph.uploader || null, owner: ph.owner ?? null, page: place.maps_url });
}
const hoursText = place.hours ? Object.entries(place.hours).map(([d, v]) => `${d}: ${(v || []).map((x) => x.join(' to ')).join(', ') || 'closed'}`).join('\n') : '';
const quotes = (place.quotes || []).map((q) => ({ text: q.text, author: q.author || null, rating: q.rating ?? null, when: q.when || null }));
const text = [place.name, place.category, place.address, place.description, (place.services || []).join('\n'), (place.attributes || []).join('\n'), hoursText,
  place.rating ? `${place.rating} stars from ${place.reviews} Google reviews` : '', ...quotes.map((q) => `${q.text}\n${q.author || ''} ${q.when || ''}`)].filter(Boolean).join('\n\n');
const research = {
  v: 1, slug, source: 'google-listing', url: place.maps_url, fetched: new Date().toISOString(),
  name: place.name, category: place.category, address: place.address, rating: place.rating, reviews: place.reviews, hours: place.hours, quotes,
  pages: [{ url: place.maps_url, kind: 'listing', title: place.name, description: place.description || null, sections: [], tables: [], text, footer: '' }],
  logos: [], wordmark: null, photos, colors: [], fonts: [], platform: 'none',
  contacts: { phones: [place.phone?.e164 ? place.phone.e164.replace(/^\+44/, '0') : null].filter(Boolean), emails: [], socials: [], postcodes: [place.postcode].filter(Boolean), company_numbers: [] },
  limited_view: place.limited_view, warnings: place.warnings || [], errors,
};
await writeJson(path.join(lead, 'research.json'), research);
log(`place: ${place.name}, ${photos.length} photos, ${quotes.length} reviews, rating ${place.rating ?? 'none'} (${place.reviews ?? 0})`);
console.log(JSON.stringify({ ok: true, lead, name: place.name, category: place.category, phone: place.phone?.display || null, website: place.website, rating: place.rating, reviews: place.reviews, hours: Boolean(place.hours), photos: photos.length, quotes: quotes.length, description: (place.description || '').slice(0, 160), limited_view: place.limited_view, warnings: place.warnings }, null, 1));
