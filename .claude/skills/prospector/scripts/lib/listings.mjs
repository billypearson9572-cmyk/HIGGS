// Listing sources other than Google Maps (Bing Maps and Thomson Local), plus the
// helpers every source shares so that they all return the same Candidate shape
// (references/contracts.md, section 4.1).
//
// Everything read from a listing is untrusted text. It is only ever parsed, never
// run, and nothing here posts to a third party's site.
import { curl, launchBrowser, newContext, sleep, log, ukPhone } from './common.mjs';

// ---------------------------------------------------------------- shared helpers

/** Today's date in the UK as YYYY-MM-DD (a run just after midnight UTC in summer is still "today" here). */
export function today(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

/** A random pause length, so requests do not arrive on a beat. */
export const jitter = (min, max) => Math.round(min + Math.random() * (max - min));

/** Collapse runs of white space (including the narrow no-break spaces Google uses) and trim. */
export const tidy = (text) =>
  String(text ?? '')
    .replace(/[\u00a0\u2007\u202f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

// Outward code, optional space, inward code. The inward letters never include C I K M O V.
const POSTCODE = /\b([A-Z]{1,2}\d[A-Z\d]?)\s*(\d[ABD-HJLNP-UW-Z]{2})\b/gi;

/** The last full UK postcode in a piece of text as "LS29 8LA", or null. A district on its own ("GL5") is not a postcode. */
export function parsePostcode(text) {
  const all = [...String(text ?? '').matchAll(POSTCODE)];
  if (!all.length) return null;
  const m = all[all.length - 1];
  return `${m[1].toUpperCase()} ${m[2].toUpperCase()}`;
}

/** "1 High St, Otley LS211BQ, United Kingdom" -> "1 High St, Otley LS21 1BQ". Null when there is nothing left. */
export function cleanAddress(text) {
  let a = tidy(text)
    .replace(/^address:\s*/i, '')
    .replace(/,?\s*(united kingdom|uk)\s*$/i, '')
    .replace(/\s*,\s*(,\s*)+/g, ', ')
    .replace(/^[\s,]+|[\s,]+$/g, '');
  const pc = parsePostcode(a);
  // Directories often print the postcode with no space. Put it back the way it is written.
  if (pc) a = a.replace(new RegExp(`${pc.replace(' ', '\\s*')}(?![A-Z0-9])`, 'i'), pc);
  return a || null;
}

// A generous box round Great Britain and Northern Ireland. It also covers the Republic
// of Ireland and a strip of northern France, which is why a phone number, when there
// is one, has the final say on whether a listing is British.
const UK_BOX = { south: 49.8, north: 60.9, west: -8.7, east: 1.8 };

/** True when the point is inside the box round the UK. */
export function inUk(lat, lng) {
  return (
    typeof lat === 'number' && typeof lng === 'number' && lat >= UK_BOX.south && lat <= UK_BOX.north && lng >= UK_BOX.west && lng <= UK_BOX.east
  );
}

/** The website exactly as the listing gives it, or null. Google's own redirect wrapper is undone. */
export function cleanWebsite(url) {
  const raw = tidy(url);
  if (!raw || !/^https?:\/\//i.test(raw)) return null;
  try {
    const u = new URL(raw);
    if (/(^|\.)google\.[a-z.]+$/i.test(u.hostname) && u.pathname === '/url') return u.searchParams.get('q') || u.searchParams.get('url') || null;
  } catch {
    return null;
  }
  return raw;
}

/**
 * What to search for. `given` is a trade from config.json ("plasterer"), the phrase
 * config.json lists for one ("plasterers"), or any other phrase, which is used as it is.
 * Returns { trade, query }: the trade to record on the candidate and the words to search with.
 */
export function resolveTrade(trades, given) {
  const want = tidy(given).toLowerCase();
  const hit = (trades || []).find((t) => [t.trade, t.query].some((v) => tidy(v).toLowerCase() === want));
  return hit ? { trade: hit.trade, query: tidy(hit.query) || hit.trade } : { trade: tidy(given), query: tidy(given) };
}

/** "plasterers" + "Otley" -> "plasterers in Otley": the phrase typed into a map search. */
export const searchPhrase = (query, town) => `${tidy(query)} in ${tidy(town)}`;

/** A link a person can open to look the business up on Google Maps (the documented search form). */
export function mapsSearchUrl(name, where) {
  const q = [name, where].map(tidy).filter(Boolean).join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/**
 * Why a raw listing cannot become a Candidate, or null when it can. A listing is
 * turned away when it has no usable name or id, or is plainly not British: a phone
 * number that is not a UK number, or no phone and a position outside the UK.
 */
export function rejectReason(l) {
  if (!l || !tidy(l.name) || !tidy(l.id) || !l.source) return 'no name or id on the listing';
  const rawPhone = tidy(l.phone);
  if (rawPhone && !ukPhone(rawPhone)) return 'not a UK phone number';
  if (!rawPhone && num(l.lat) !== null && num(l.lng) !== null && !inUk(l.lat, l.lng)) return 'outside the UK';
  return null;
}

/**
 * Build a Candidate (contracts.md 4.1) from whatever a source could read, or null
 * when rejectReason() objects. Unknown fields are null: a missing value is never guessed.
 * `status` ("temporarily closed" / "permanently closed") is carried when the listing says so.
 */
export function makeCandidate(l, { trade = null, town = null, foundOn = today() } = {}) {
  if (rejectReason(l)) return null;
  const name = tidy(l.name);
  const phone = ukPhone(tidy(l.phone));
  let lat = num(l.lat);
  let lng = num(l.lng);
  // A UK number with a pin abroad is a service-area listing whose pin means nothing. Drop the pin, keep the lead.
  if (lat === null || lng === null || !inUk(lat, lng)) {
    lat = null;
    lng = null;
  }
  const address = cleanAddress(l.address);
  const rating = num(l.rating);
  const reviews = num(l.reviews);
  return {
    key: `${l.source}:${tidy(l.id)}`,
    source: l.source,
    name,
    category: tidy(l.category) || null,
    trade,
    town,
    address,
    postcode: parsePostcode(address),
    phone,
    website: cleanWebsite(l.website),
    rating: rating !== null && rating > 0 && rating <= 5 ? rating : null,
    reviews: reviews !== null && reviews >= 0 ? Math.round(reviews) : null,
    maps_url: l.maps_url || mapsSearchUrl(name, parsePostcode(address) || town),
    lat,
    lng,
    found_on: foundOn,
    ...(l.status ? { status: l.status } : {}),
    ...(l.listing_url ? { listing_url: l.listing_url } : {}),
  };
}

/**
 * Remove repeats: first by key, then by phone number (one business often has two
 * listings). The first one seen wins, because sources list their best match first.
 * Returns { candidates, duplicates: [{ key, name, same_as, by }] }.
 */
export function dedupeCandidates(list) {
  const byKey = new Map();
  const byPhone = new Map();
  const candidates = [];
  const duplicates = [];
  for (const c of list) {
    if (!c) continue;
    const phone = c.phone && c.phone.e164;
    if (byKey.has(c.key)) {
      duplicates.push({ key: c.key, name: c.name, same_as: c.key, by: 'key' });
      continue;
    }
    if (phone && byPhone.has(phone)) {
      duplicates.push({ key: c.key, name: c.name, same_as: byPhone.get(phone), by: 'phone' });
      continue;
    }
    byKey.set(c.key, true);
    if (phone) byPhone.set(phone, c.key);
    candidates.push(c);
  }
  return { candidates, duplicates };
}

/**
 * Raw listings in, Candidates out: builds each one, notes the ones turned away and
 * removes repeats. Returns { candidates, rejected: [{ name, reason }], duplicates }.
 */
export function buildCandidates(listings, ctx = {}) {
  const rejected = [];
  const made = [];
  for (const l of listings) {
    const reason = rejectReason(l);
    if (reason) rejected.push({ name: tidy(l && l.name) || null, reason });
    else made.push(makeCandidate(l, ctx));
  }
  return { ...dedupeCandidates(made), rejected };
}

/**
 * Add a search's candidates to the ones already saved for the day. A business
 * already there (same key, or same phone number) is not added twice, except that a
 * Google listing replaces a directory entry for the same business, because it
 * carries more (rating, reviews, a link to the listing).
 * Returns { candidates, added, replaced }.
 */
export function mergeCandidates(existing, incoming) {
  const richer = (c) => (c.source === 'gmaps' ? 0 : 1);
  const candidates = [...(existing || [])];
  let added = 0;
  let replaced = 0;
  for (const c of incoming || []) {
    const phone = c.phone && c.phone.e164;
    const at = candidates.findIndex((o) => o.key === c.key || (phone && o.phone && o.phone.e164 === phone));
    if (at === -1) {
      candidates.push(c);
      added++;
    } else if (richer(c) < richer(candidates[at])) {
      candidates[at] = c;
      replaced++;
    }
  }
  return { candidates, added, replaced };
}

/** Thrown when a source refuses to serve us. Callers stop and report: they never try to get round it. */
export class BlockedError extends Error {
  constructor(message, extra = {}) {
    super(message);
    this.name = 'BlockedError';
    this.code = 'blocked';
    Object.assign(this, extra);
  }
}

/** Thrown when a page no longer looks the way the extractor expects. Carries the saved evidence. */
export class LayoutError extends Error {
  constructor(message, extra = {}) {
    super(message);
    this.name = 'LayoutError';
    this.code = 'layout';
    Object.assign(this, extra);
  }
}

// ---------------------------------------------------------------- Bing Maps

/** Bing Maps search URL. cc=GB keeps the results in Britain whatever country the request leaves from. */
export function bingSearchUrl(query) {
  return `https://www.bing.com/maps?q=${encodeURIComponent(query)}&cc=GB&setlang=en-GB`;
}

/**
 * Bing puts each result's facts in a data-entity attribute as JSON. This turns one of
 * those into the fields makeCandidate() takes, or null when it is not a business.
 */
export function parseBingEntity(json) {
  let data;
  try {
    data = typeof json === 'string' ? JSON.parse(json) : json;
  } catch {
    return null;
  }
  const e = data && data.entity;
  if (!e || !e.title || !e.id) return null;
  if (e.entryName && !/business/i.test(e.entryName)) return null; // towns, roads and the like
  const point = data.routablePoint || {};
  const geo = data.geometry || {};
  const lat = num(point.latitude) ?? num(geo.y);
  const lng = num(point.longitude) ?? num(geo.x);
  // Bing shows "Temporarily closed" on the card but only says "Closed" in the data, so
  // only the permanent case can be read here. The caller adds the card text.
  return {
    source: 'bing',
    id: String(e.id),
    name: e.title,
    category: e.primaryCategoryName || null,
    address: e.address || null,
    phone: e.phone || null,
    website: e.website || null,
    lat,
    lng,
  };
}

// Runs inside the page. Returns the raw data-entity strings and the visible card text.
const COLLECT_BING = () => {
  const cards = [...document.querySelectorAll('[data-entity]')];
  const body = (document.body && document.body.innerText) || '';
  return {
    title: document.title,
    cards: cards.map((el) => ({ entity: el.getAttribute('data-entity'), text: (el.innerText || '').trim() })),
    challenge:
      !!document.querySelector('#b_captcha, iframe[src*="captcha"], iframe[src*="challenge"]') ||
      /verify (that )?you are (a )?human|one last step|unusual (traffic|activity)/i.test(body.slice(0, 3000)),
    // Phone numbers on the page with no cards to read them from means the markup moved, not that nothing was found.
    phones: (body.match(/(?:\+44\s?\d{2,4}|\b0\d{3,4})\s?\d{3}\s?\d{3,4}\b/g) || []).length,
  };
};

/**
 * Search Bing Maps. One page load, no scrolling: Bing shows six to eight businesses
 * for a query and offers no next page to a visitor who is not signed in.
 *
 * Returns { status: 'ok' | 'empty', candidates, raw_count, rejected, duplicates }.
 * Throws BlockedError when Bing shows a challenge, LayoutError when the page is not understood.
 * `diagnostics(page, label)` is called to save a screenshot and the HTML before either is thrown.
 */
export async function searchBing({ query, trade = null, town = null, max = 40, browser = null, diagnostics = null }) {
  const own = !browser;
  const b = browser || (await launchBrowser());
  let context;
  try {
    context = await newContext(b);
    const page = await context.newPage();
    log(`bing: searching "${query}"`);
    const resp = await page.goto(bingSearchUrl(query), { waitUntil: 'domcontentloaded', timeout: 45000 });
    const status = resp ? resp.status() : 0;
    if (status === 403 || status === 429) {
      throw new BlockedError(`Bing answered HTTP ${status} for this search. That is its decision: do not retry it now. Try --source thomson.`, { status });
    }
    // Results are drawn by script a second or two after the document arrives.
    await page.waitForSelector('[data-entity]', { timeout: 20000 }).catch(() => {});
    await sleep(jitter(1200, 2000));
    const raw = await page.evaluate(COLLECT_BING);
    if (!raw.cards.length) {
      const evidence = async (label) => (diagnostics ? await diagnostics(page, label) : []);
      if (raw.challenge) {
        const files = await evidence('bing-blocked');
        throw new BlockedError('Bing is asking for a human check. Stopped: this script never answers one. Try --source thomson.', { files });
      }
      if (raw.phones >= 3) {
        const files = await evidence('bing-layout');
        throw new LayoutError(
          `Bing Maps shows businesses but none could be read. The page layout may have changed.${files.length ? ` Evidence saved: ${files.join(', ')}` : ''} Use --source gmaps or thomson until scripts/lib/listings.mjs is updated.`,
          { files },
        );
      }
      return { status: 'empty', candidates: [], raw_count: 0, rejected: [], duplicates: [] };
    }
    const listings = raw.cards.map((card) => {
      const l = parseBingEntity(card.entity);
      const closed = l && /\b(temporarily|permanently) closed\b/i.exec(card.text || '');
      if (closed) l.status = closed[0].toLowerCase();
      return l;
    });
    const built = buildCandidates(
      listings.filter(Boolean),
      { trade, town },
    );
    return { status: built.candidates.length ? 'ok' : 'empty', ...built, candidates: built.candidates.slice(0, max), raw_count: raw.cards.length };
  } finally {
    if (context) await context.close().catch(() => {});
    if (own) await b.close().catch(() => {});
  }
}

// ---------------------------------------------------------------- Thomson Local

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', pound: '£' };

/** Decode the handful of HTML entities a directory page uses. */
export function decodeEntities(text) {
  return String(text ?? '').replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code) => {
    if (code[0] === '#') {
      const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n < 0x10ffff ? String.fromCodePoint(n) : whole;
    }
    return ENTITIES[code.toLowerCase()] ?? whole;
  });
}

const stripTags = (html) => tidy(decodeEntities(String(html ?? '').replace(/<[^>]*>/g, ' ')));

/** "Painters & Decorators" -> "painters-and-decorators": the form Thomson Local uses in its URLs. */
export function thomsonSlug(text) {
  return tidy(text)
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Search URL for a trade phrase and a town ("Keswick", or "Keswick, Cumbria" to pin the county). */
export function thomsonSearchUrl(query, town, page = 1) {
  const base = `https://www.thomsonlocal.com/search/${thomsonSlug(query)}/${thomsonSlug(town)}`;
  return page > 1 ? `${base}?page=${page}` : base;
}

/**
 * Read a Thomson Local results page. The page marks every business up as a
 * schema.org LocalBusiness, so this reads the itemprop values and ignores styling.
 * Returns { heading, place, total, listings: [...], next } with listings in page order.
 */
export function parseThomsonHtml(html) {
  const text = String(html ?? '');
  const heading = stripTags((/<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(text) || [])[1] || '');
  // "Plasterers in Keswick, Cumbria" -> category "Plasterers", place "Keswick, Cumbria"
  const split = /^(.*?)\s+in\s+(.+)$/i.exec(heading);
  const total = Number((/(\d[\d,]*)\s+Results?\s+found/i.exec(text) || [])[1]?.replace(/,/g, '') || NaN);
  const starts = [...text.matchAll(/<li\b[^>]*itemtype="https?:\/\/schema\.org\/LocalBusiness"[^>]*>/gi)];
  const listings = starts.map((m, i) => {
    const block = text.slice(m.index, i + 1 < starts.length ? starts[i + 1].index : text.length);
    const open = m[0];
    const attr = (tag, name) => (new RegExp(`\\b${name}="([^"]*)"`, 'i').exec(tag) || [])[1] || null;
    const name = stripTags((/itemprop="name"[^>]*>([\s\S]*?)<\//i.exec(block) || [])[1] || '');
    const tel = (/href="tel:([^"]+)"/i.exec(block) || [])[1] || null;
    const siteTag = (/<a\b[^>]*itemprop="sameAs"[^>]*>/i.exec(block) || [])[0] || '';
    const addressHtml = (/itemprop="address"[^>]*>([\s\S]*?)<\/div>/i.exec(block) || [])[1] || '';
    const detail = (/href="(\/search\/[^"?#]+\/\d+\/\d+)"/i.exec(block) || [])[1] || null;
    const id = attr(open, 'data-pvd-c') || (/[?&;]reference=(\d+)/i.exec(block) || [])[1] || (detail ? detail.split('/').slice(-2)[0] : null);
    return {
      source: 'thomson',
      id,
      name,
      category: split ? split[1] : null,
      address: stripTags(addressHtml).replace(/\s+,/g, ','),
      phone: tel ? decodeEntities(tel) : null,
      website: siteTag ? decodeEntities(attr(siteTag, 'href') || '') : null,
      listing_url: detail ? `https://www.thomsonlocal.com${decodeEntities(detail)}` : null,
      kind: attr(open, 'data-listing-type'),
    };
  });
  const pages = [...text.matchAll(/[?&]page=(\d+)/gi)].map((m) => Number(m[1]));
  return {
    heading,
    place: split ? split[2] : null,
    total: Number.isFinite(total) ? total : null,
    listings,
    lastPage: pages.length ? Math.max(...pages) : 1,
  };
}

const sameTown = (asked, got) => {
  const norm = (t) => thomsonSlug(String(t ?? '').split(',')[0]);
  return norm(asked) !== '' && norm(asked) === norm(got);
};

/**
 * Search Thomson Local. Plain HTTP, no browser, 25 businesses a page.
 *
 * Returns { status: 'ok' | 'empty' | 'wrong-town', candidates, place, total, pages, raw_count, rejected, duplicates }.
 * Throws BlockedError when the site refuses the request.
 *
 * Thomson answers a town it cannot place with the nearest name it knows ("Stroud"
 * comes back as Stroud Green in London), so the town in the page heading is checked
 * and a mismatch returns no candidates rather than leads from the wrong place.
 */
export async function searchThomson({ query, trade = null, town = null, max = 40, maxPages = 4 }) {
  const listings = [];
  let place = null;
  let total = null;
  let pages = 0;
  for (let page = 1; page <= maxPages && listings.length < max; page++) {
    if (page > 1) await sleep(jitter(1500, 4000)); // one request at a time, never in a hurry
    const url = thomsonSearchUrl(query, town, page);
    log(`thomson: ${url}`);
    const r = await curl(url, { timeout: 45, headers: { Accept: 'text/html', 'Accept-Language': 'en-GB,en;q=0.9' } });
    if (r.status === 403 || r.status === 429) {
      // Their own refusal page. It is an answer, not a fault: say so and stop.
      throw new BlockedError(`Thomson Local refused this search (HTTP ${r.status}). That is the site's decision: do not retry it. Use another source for this town.`, {
        status: r.status,
      });
    }
    if (r.status === 404) break;
    if (r.status !== 200) {
      throw new Error(`Thomson Local did not answer (HTTP ${r.status || 'none'}${r.error ? `: ${r.error}` : ''}). Check the network, then run again.`);
    }
    const parsed = parseThomsonHtml(r.body);
    pages = page;
    if (page === 1) {
      place = parsed.place;
      total = parsed.total;
      if (parsed.listings.length && !sameTown(town, parsed.place)) {
        return { status: 'wrong-town', candidates: [], place, total, pages, raw_count: parsed.listings.length, rejected: [], duplicates: [] };
      }
    }
    if (!parsed.listings.length) break;
    listings.push(...parsed.listings);
    if (page >= parsed.lastPage) break;
  }
  const built = buildCandidates(listings, { trade, town });
  return { status: built.candidates.length ? 'ok' : 'empty', ...built, candidates: built.candidates.slice(0, max), place, total, pages, raw_count: listings.length };
}
