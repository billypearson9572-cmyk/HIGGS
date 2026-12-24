// Google Maps as a lead source: search results (Candidates) and one listing in
// full (a Place), read in Chromium the way a visitor sees them.
//
// How it stays dependable:
// - Google renames its CSS classes often, so everything is found by role,
//   aria-label, data attribute or visible text first. Class names appear only as
//   a second try, each marked "fallback".
// - When a page cannot be understood the code stops with a LayoutError and saves a
//   screenshot and the HTML under WORK/diagnostics, rather than returning rubbish.
// - It is a polite visitor: one page at a time in one browser context, a pause of
//   1.5 to 4 seconds between loads, and a cap on loads per run and per day.
// - If Google shows its "unusual traffic" page the run stops with a BlockedError
//   and Google is left alone for some hours. Nothing here ever answers a CAPTCHA.
//
// Signed-out visitors get what Google calls "a limited view": about 20 results a
// search, 10 photos and 5 reviews a listing, and no About tab. The code reads
// whatever is shown and says so in `limited_view`.
import fs from 'node:fs/promises';
import path from 'node:path';
import { WORK, launchBrowser, newContext, sleep, log, download, readJson, writeJson, ukPhone } from './common.mjs';
import { BlockedError, LayoutError, buildCandidates, cleanAddress, cleanWebsite, jitter, parsePostcode, tidy, today } from './listings.mjs';

export { BlockedError, LayoutError };

/** Thrown when a run reaches its page-load allowance. What was gathered so far is still good. */
export class CapError extends Error {
  constructor(message) {
    super(message);
    this.name = 'CapError';
    this.code = 'cap';
  }
}

// Pauses, in milliseconds. Loads and feed scrolls each fetch from Google, so both wait the long pause.
const LOAD_PAUSE = [1500, 4000];
const CLICK_PAUSE = [700, 1400];
const DAILY_CAP = Number(process.env.PROSPECTOR_GMAPS_DAILY_CAP || 150);
const COOLOFF_HOURS = Number(process.env.PROSPECTOR_GMAPS_COOLOFF_HOURS || 6);
const LEDGER = path.join(WORK, 'cache', 'gmaps-loads.json');
const STATE = path.join(WORK, 'cache', 'gmaps-state.json');

// ---------------------------------------------------------------- URLs and ids

/** Search URL. hl=en fixes the wording the parsers read; gl=uk keeps results British whatever country the request leaves from. */
export function searchUrl(query) {
  return `https://www.google.com/maps/search/${encodeURIComponent(tidy(query))}/?hl=en&gl=uk`;
}

/** True for a link into Google Maps (a place, a search, or one of Google's short links). */
export function isMapsUrl(url) {
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
    if (/^(maps\.app\.goo\.gl|goo\.gl)$/i.test(u.hostname)) return true;
    if (/^maps\.google\.[a-z.]+$/i.test(u.hostname)) return true;
    return /^(www\.)?google\.[a-z.]+$/i.test(u.hostname) && u.pathname.startsWith('/maps');
  } catch {
    return false;
  }
}

const decodeTwice = (text) => {
  let out = String(text ?? '');
  for (let i = 0; i < 2; i++) {
    try {
      out = decodeURIComponent(out);
    } catch {
      break;
    }
  }
  return out;
};

/** The listing's feature id ("0x487...:0x9a...") from a Maps URL: Google's own stable id for a place. */
export function parseFid(url) {
  const m = /!1s(0x[0-9a-f]+:0x[0-9a-f]+)/i.exec(decodeTwice(url));
  return m ? m[1].toLowerCase() : null;
}

/** The pin's position from a Maps place URL (!3d is latitude, !4d longitude). The "@" part is only where the map is centred. */
export function parseLatLng(url) {
  const m = /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/.exec(decodeTwice(url));
  return m ? { lat: Number(m[1]), lng: Number(m[2]) } : { lat: null, lng: null };
}

// Query parameters that describe one visit rather than the place.
const SESSION_PARAMS = ['authuser', 'hl', 'gl', 'g_ep', 'rclk', 'entry', 'ucbcb', 'skid', 'coh'];

/** A place link with the per-visit parameters removed, so the same listing gives the same URL on any day. */
export function cleanPlaceUrl(href) {
  try {
    const u = new URL(href, 'https://www.google.com');
    for (const k of SESSION_PARAMS) u.searchParams.delete(k);
    u.hash = '';
    return u.toString();
  } catch {
    return null;
  }
}

/** The URL actually loaded for a place: the clean link plus the language and country the parsers expect. */
export function placeLoadUrl(url) {
  const u = new URL(cleanPlaceUrl(url));
  u.searchParams.set('hl', 'en');
  u.searchParams.set('gl', 'uk');
  return u.toString();
}

// ---------------------------------------------------------------- reading a search result

/** "4.9 stars 127 reviews" -> { rating: 4.9, reviews: 127 }. Either may be null. "No reviews" counts as 0. */
export function parseStars(label, extra = '') {
  const text = `${tidy(label)} ${tidy(extra)}`;
  const r = /(\d(?:[.,]\d)?)\s*stars?/i.exec(text) || /^\s*(\d[.,]\d)\b/.exec(text);
  const n = /([\d,]+)\s*reviews?/i.exec(text) || /\(\s*([\d,]+)\s*\)/.exec(text);
  const rating = r ? Number(r[1].replace(',', '.')) : null;
  let reviews = n ? Number(n[1].replace(/,/g, '')) : null;
  if (reviews === null && /\bno reviews\b/i.test(text)) reviews = 0;
  return { rating, reviews };
}

const ACTION_LINE = /^(website|directions|call|book( online)?|order( online)?|menu|reserve a table|share|save|sponsored|ad)$/i;
const RATING_LINE = /^\d(?:[.,]\d)?(\s*\(\s*[\d,]+\s*\))?$|^\(\s*[\d,]+\s*\)$|^no reviews$/i;
const STATUS_TOKEN = /^(open|opens|closed|closes|temporarily closed|permanently closed)\b/i;
const PRICE_TOKEN = /^[£$€]{1,4}$|^[£$€]\s?\d/;
const looksLikePhone = (t) => /^\+?[\d\s().-]{9,20}$/.test(t) && t.replace(/\D/g, '').length >= 9;

/**
 * The visible lines of one result card -> { category, address, phone, status }.
 *
 * A card reads, after the name and the rating:
 *   "Plasterer · 12 Bridge St"            the category, then a street when the business shows one
 *   "Closed · Opens 8 am Thu · 07700 900123"
 * with tokens separated by a middle dot. Tokens are sorted by what they look like,
 * not by position, so a missing piece does not shift the others.
 */
export function parseResultLines(lines, name = '') {
  const clean = (lines || []).map(tidy).filter(Boolean);
  // Start after the rating when there is one: it is the surest marker of where the name block ends.
  let start = 0;
  clean.slice(0, 6).forEach((line, i) => {
    if (RATING_LINE.test(line)) start = i + 1;
  });
  const info = clean.slice(start).filter((line) => line !== tidy(name) && !ACTION_LINE.test(line) && !RATING_LINE.test(line));
  const out = { category: null, address: null, phone: null, status: null };
  let described = false;
  for (const line of info) {
    const rest = [];
    for (const token of line.split(/[·⋅•]/).map(tidy).filter(Boolean)) {
      if (looksLikePhone(token)) out.phone = out.phone || token;
      else if (STATUS_TOKEN.test(token)) {
        const shut = /^(temporarily|permanently) closed/i.exec(token);
        if (shut) out.status = shut[0].toLowerCase();
      } else if (!PRICE_TOKEN.test(token)) rest.push(token);
    }
    // The first line with plain words on it is the description line. Later ones are review snippets and service chips.
    if (!described && rest.length) {
      described = true;
      out.category = rest[0];
      if (rest.length > 1) out.address = rest.slice(1).join(', ');
    }
  }
  return out;
}

const cleanName = (name) => tidy(name).replace(/\s*·\s*Visited link$/i, '');

/** One raw card from COLLECT_FEED -> the fields makeCandidate() takes. */
export function listingFromResult(raw) {
  const name = cleanName(raw.name);
  const info = parseResultLines(raw.lines, name);
  const stars = parseStars(raw.starLabel, raw.starLabel ? '' : `${raw.ratingText || ''} ${raw.reviewsText || ''} ${(raw.lines || []).filter((l) => RATING_LINE.test(tidy(l))).join(' ')}`);
  const pos = parseLatLng(raw.href);
  return {
    source: 'gmaps',
    id: parseFid(raw.href),
    name,
    category: info.category,
    address: info.address,
    phone: info.phone,
    website: raw.website,
    rating: stars.rating,
    reviews: stars.reviews,
    maps_url: cleanPlaceUrl(raw.href),
    lat: pos.lat,
    lng: pos.lng,
    status: info.status,
  };
}

/** Raw cards -> { candidates, rejected, duplicates } (see buildCandidates). */
export function candidatesFromResults(results, ctx = {}) {
  return buildCandidates((results || []).map(listingFromResult), ctx);
}

// ---------------------------------------------------------------- opening hours

const DAY_KEYS = { monday: 'mon', tuesday: 'tue', wednesday: 'wed', thursday: 'thu', friday: 'fri', saturday: 'sat', sunday: 'sun' };
const hhmm = (minutes) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

/** "9 AM", "5:30 pm", "17:00", "noon" -> minutes after midnight, or null. `meridiem` fills in a missing am/pm. */
export function parseClock(text, meridiem = null) {
  const t = tidy(text).toLowerCase().replace(/\./g, '');
  if (t === 'noon' || t === 'midday') return 720;
  if (t === 'midnight') return 0;
  const m = /^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/.exec(t);
  if (!m) return null;
  let h = Number(m[1]);
  const min = Number(m[2] || 0);
  const half = m[3] || meridiem;
  if (min > 59) return null;
  if (half) {
    if (h < 1 || h > 12) return null;
    h = half === 'am' ? h % 12 : (h % 12) + 12;
  } else if (!m[2] || h > 24) return null; // a bare "9" says nothing without am or pm
  return h * 60 + min;
}

/**
 * "9 AM to 5:30 PM", "9 am–5 pm", "09:00–17:00", "1 to 5 PM" -> ["09:00", "17:30"], or null.
 * A closing time of midnight is written "24:00". A closing time after midnight stays
 * as it is ("18:00" to "02:00"), so an end before the start means the next morning.
 */
export function parseInterval(text) {
  const parts = tidy(text)
    .split(/\s+to\s+|\s*[\u2013\u2014-]\s*/i)
    .map(tidy)
    .filter(Boolean);
  if (parts.length !== 2) return null;
  const endHalf = /(am|pm)$/i.exec(parts[1].replace(/\./g, ''));
  const end = parseClock(parts[1]);
  // Google writes "1 to 5 PM" when both ends share the half of the day.
  const start = parseClock(parts[0], endHalf ? endHalf[1].toLowerCase() : null);
  if (start === null || end === null) return null;
  return [hhmm(start), hhmm(end === 0 ? 1440 : end)];
}

/**
 * The hours table of a listing -> the contract's structure.
 *
 * Each row is the day, then what the listing says for it, as Google words it:
 *   "Monday, 9 AM to 5:30 PM"
 *   "Tuesday, 9 AM to 12 PM, 1 to 5 PM"                       split day
 *   "Wednesday, Open 24 hours"   "Sunday, Closed"
 *   "Friday (Christmas Day), Closed, Holiday hours"           hours the owner set for that one date
 *   "Saturday (Boxing Day), 9 AM to 1 PM, Hours might differ" normal hours, with Google's warning
 *
 * Returns { hours, notes }. hours is { mon: [["09:00","17:30"]], sun: [], ... } with
 * [] for closed and null for unknown, or null when the listing gives no hours at all.
 * A day showing "Holiday hours" is left null: what it shows is for one date and says
 * nothing about a normal week. notes lists every holiday remark so nothing is lost.
 */
export function parseHoursRows(rows) {
  const hours = { mon: null, tue: null, wed: null, thu: null, fri: null, sat: null, sun: null };
  const notes = [];
  let known = 0;
  for (const row of rows || []) {
    const m = /^(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\s*(\((?:[^()]|\([^()]*\))*\))?\s*[,:]?\s*(.*)$/i.exec(tidy(row));
    if (!m) continue;
    const day = DAY_KEYS[m[1].toLowerCase()];
    const holiday = m[2] ? tidy(m[2].slice(1, -1)) : null;
    let special = false;
    let warned = false;
    let closed = false;
    let allDay = false;
    const spans = [];
    const said = [];
    for (const part of m[3].split(',').map(tidy).filter(Boolean)) {
      if (/^holiday hours$/i.test(part)) special = true;
      else if (/^hours might differ$/i.test(part)) warned = true;
      else {
        said.push(part);
        if (/^closed$/i.test(part)) closed = true;
        else if (/^open 24 hours$/i.test(part)) allDay = true;
        else {
          const span = parseInterval(part);
          if (span) spans.push(span);
        }
      }
    }
    const value = allDay ? [['00:00', '24:00']] : closed ? [] : spans.length ? spans : null;
    if (special) notes.push({ day, holiday, kind: 'special', says: said.join(', ') });
    else {
      hours[day] = value;
      if (value !== null) known++;
      if (holiday || warned) notes.push({ day, holiday, kind: 'might-differ', says: said.join(', ') });
    }
  }
  return { hours: known ? hours : null, notes };
}

// ---------------------------------------------------------------- reviews and photos

/** "Sarah Thompson" -> "Sarah T". One-word names stay as they are. Titles are dropped. */
export function shortAuthor(name) {
  const words = tidy(name)
    .replace(/^(mr|mrs|ms|miss|dr)\.?\s+/i, '')
    .split(' ')
    .filter(Boolean);
  if (!words.length) return null;
  let first = words[0];
  // Shouted or all-lower-case names are set in ordinary capitals. Anything else is left as typed.
  if ((first === first.toUpperCase() && first.length > 2) || first === first.toLowerCase()) first = first.charAt(0).toUpperCase() + first.slice(1).toLowerCase();
  if (words.length === 1) return first;
  const last = words[words.length - 1].replace(/[^\p{L}]/gu, '');
  return last ? `${first} ${last.charAt(0).toUpperCase()}` : first;
}

/**
 * Reviews as collected -> up to `n` quotes for a site: { text, author, rating, when }.
 * The text is exactly what the reviewer wrote. Only reviews with words and at least
 * `minRating` stars are kept (a quote is for the business's own site), in the order
 * Google shows them. A review that could not be opened in full keeps its cut text
 * and is marked `truncated`.
 */
export function pickQuotes(reviews, n = 5, minRating = 4) {
  const out = [];
  const seen = new Set();
  for (const r of reviews || []) {
    const text = String(r.text ?? '')
      .replace(/\r\n?/g, '\n')
      .trim();
    const rating = Number((/(\d)(?:[.,]\d)?\s*stars?/i.exec(r.starLabel || '') || [])[1] || NaN);
    const author = shortAuthor(r.author);
    if (!text || !author || !(rating >= minRating) || seen.has(text)) continue;
    seen.add(text);
    const cut = Boolean(r.truncated) || /…$/.test(text);
    out.push({ text, author, rating, when: tidy(r.when).replace(/^edited\s+/i, '') || null, ...(cut ? { truncated: true } : {}) });
    if (out.length >= n) break;
  }
  return out;
}

/** True for a picture of the business hosted by Google. Reviewer portraits (/a/, /a-/) and Street View are not. */
export function isListingPhoto(url) {
  try {
    const u = new URL(String(url).startsWith('//') ? `https:${url}` : url);
    if (!/^lh\d\.(googleusercontent|ggpht)\.com$/i.test(u.hostname)) return false;
    return !/^\/a-?\//.test(u.pathname);
  } catch {
    return false;
  }
}

/**
 * The same picture at up to `size` pixels on its longer side. Google's image
 * server takes its instructions after the last "=": "=w203-h270-k-no" is a
 * thumbnail, "=w1600-h1600-k-no" the same picture fitted inside 1600 by 1600.
 */
export function largePhotoUrl(url, size = 1600) {
  const full = String(url).startsWith('//') ? `https:${url}` : String(url);
  const cut = full.lastIndexOf('=');
  const base = cut > full.indexOf('.com/') ? full.slice(0, cut) : full;
  return `${base}=w${size}-h${size}-k-no`;
}

/** "View Fernbank Chimney Sweeps's profile" -> "Fernbank Chimney Sweeps": who uploaded the photo on show. */
export function uploaderName(label) {
  const m = /^View (.+?)(?:['’]s|['’])? profile$/i.exec(tidy(label));
  return m ? m[1] : null;
}

/** True when two names are the same business, ignoring case, punctuation and a trailing "Ltd". */
export function sameBusiness(a, b) {
  const norm = (s) =>
    tidy(s)
      .toLowerCase()
      .replace(/&/g, 'and')
      .replace(/\b(ltd|limited|llp)\b\.?/g, '')
      .replace(/[^a-z0-9]/g, '');
  const x = norm(a);
  const y = norm(b);
  if (!x || !y) return false;
  return x === y || (Math.min(x.length, y.length) >= 6 && (x.includes(y) || y.includes(x)));
}

/** True when the first bytes of a file are those of a JPEG, PNG, GIF or WebP. */
export function isImageHeader(buf) {
  if (!buf || buf.length < 12) return false;
  const hex = buf.subarray(0, 4).toString('hex');
  if (hex.startsWith('ffd8ff') || hex === '89504e47' || hex.startsWith('47494638')) return true;
  return buf.subarray(0, 4).toString('latin1') === 'RIFF' && buf.subarray(8, 12).toString('latin1') === 'WEBP';
}

// ---------------------------------------------------------------- a Place from what the page gave

const DATED = /^(\d{1,2}(st|nd|rd|th)?\s+)?(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?(\s+\d{1,2}(st|nd|rd|th)?)?,?\s+\d{4}$|^(a|an|\d+)\s+(minute|hour|day|week|month|year)s?\s+ago$|^(yesterday|today)$/i;

/**
 * Text blocks found under a "From the owner" style heading -> { description, updates }.
 * A block that ends in a date is a post the owner made on that day, not a
 * description of the business, so it goes in `updates` with its date.
 */
export function sortOwnerBlocks(blocks) {
  let description = null;
  const updates = [];
  for (const b of blocks || []) {
    const lines = (b.lines || []).map(tidy).filter(Boolean);
    if (!lines.length) continue;
    const date = lines.find((l) => DATED.test(l));
    const words = lines.filter((l) => !DATED.test(l) && !/^(learn more|see more|more|view all|book|call now|order online|buy|sign up|get offer)$/i.test(l));
    if (!words.length) continue;
    if (date) updates.push({ text: words.join('\n'), when: date });
    else if (!description) description = words.join('\n');
  }
  return { description, updates };
}

/**
 * What COLLECT_PLACE read from the overview -> a Place (contracts.md 4.2), without
 * the parts that need a click (services, attributes, photos, quotes start empty).
 */
export function buildPlace(raw, { url = null, key = null, fetchedOn = today() } = {}) {
  const items = raw.items || [];
  const find = (test) => items.find(test) || null;
  const addressItem = find((i) => i.id === 'address');
  const phoneItem = find((i) => /^phone:/i.test(i.id || ''));
  const siteItem = find((i) => i.id === 'authority');
  const address = cleanAddress(addressItem ? addressItem.label || addressItem.text : null);
  // The number is part of the item's own id ("phone:tel:+441632960123"), which is steadier than its label.
  const phoneRaw = phoneItem ? phoneItem.id.replace(/^phone:(tel:)?/i, '') || (phoneItem.label || '').replace(/^phone:\s*/i, '') : null;
  const fid = parseFid(raw.url) || parseFid(raw.continueUrl) || parseFid(url);
  const pin = [raw.url, raw.continueUrl, url].map(parseLatLng).find((p) => p.lat !== null) || { lat: null, lng: null };
  const { hours, notes } = parseHoursRows(raw.hoursRows);
  const { description, updates } = sortOwnerBlocks(raw.ownerBlocks);
  const stars = parseStars(raw.ratingLabel, raw.reviewsLabel);
  const link = [url, raw.url, raw.continueUrl].find((u) => u && /\/maps\/place\//.test(u) && parseFid(u));
  const shut = /^(temporarily|permanently) closed/i.exec(tidy(raw.status));
  return {
    key: key || (fid ? `gmaps:${fid}` : null),
    name: tidy(raw.name) || null,
    category: tidy(raw.category) || null,
    address,
    postcode: parsePostcode(address),
    phone: ukPhone(phoneRaw),
    website: cleanWebsite(siteItem && siteItem.href),
    rating: stars.rating,
    reviews: stars.reviews,
    hours,
    // No offer to claim it on a listing we could read means someone already has. An unreadable listing is unclear.
    claimed: raw.claim ? false : items.length ? true : null,
    description,
    services: [],
    attributes: [],
    photos: [],
    quotes: [],
    lat: pin.lat,
    lng: pin.lng,
    maps_url: link ? cleanPlaceUrl(link) : null,
    fetched_on: fetchedOn,
    // Beyond the contract, kept because the next steps need them:
    gmaps_key: fid ? `gmaps:${fid}` : null,
    status: shut ? shut[0].toLowerCase() : null,
    hours_notes: notes,
    updates,
    limited_view: Boolean(raw.limited),
    warnings: [],
  };
}

/** A Place's overview as the fields makeCandidate() takes (used when a search opens one listing straight away). */
export function listingFromPlace(place) {
  return {
    source: 'gmaps',
    id: place.gmaps_key ? place.gmaps_key.replace(/^gmaps:/, '') : null,
    name: place.name,
    category: place.category,
    address: place.address,
    phone: place.phone ? place.phone.e164 : null,
    website: place.website,
    rating: place.rating,
    reviews: place.reviews,
    maps_url: place.maps_url,
    lat: place.lat,
    lng: place.lng,
    status: place.status,
  };
}

// ---------------------------------------------------------------- code that runs inside the page
// Each of these is passed to page.evaluate(), so it can use nothing from this file.

/** What kind of page this is. */
export const PAGE_STATE = () => {
  const body = (document.body && document.body.innerText) || '';
  const has = (sel) => !!document.querySelector(sel);
  const feed = document.querySelector('div[role="feed"]');
  const place = [...document.querySelectorAll('div[role="main"]')].find((m) => m.querySelector('h1'));
  return {
    url: location.href,
    title: document.title,
    // Google's refusal page: the /sorry/ address, its form, or its wording on a page with nothing else on it.
    blocked:
      /\/sorry\//.test(location.pathname) ||
      has('#captcha-form, form[action*="/sorry/"]') ||
      (!feed && !place && (/unusual traffic from your computer network/i.test(body) || has('iframe[src*="recaptcha"]'))),
    consent: /(^|\.)consent\.google\./i.test(location.hostname) || has('form[action*="consent.google."]'),
    feed: !!feed,
    results: feed ? feed.querySelectorAll('a[href*="/maps/place/"]').length : 0,
    feedText: feed ? (feed.innerText || '').length : 0,
    place: !!place,
    items: place ? place.querySelectorAll('[data-item-id]').length : 0,
    noResults: /Google Maps can.t find|No results found/i.test(body),
    limited: /limited view of Google Maps/i.test(body),
  };
};

/** Every result card in the search feed, as raw text and links. */
export const COLLECT_FEED = () => {
  const feed = document.querySelector('div[role="feed"]') || document.querySelector('[aria-label^="Results for"]');
  if (!feed) return null;
  let links = [...feed.querySelectorAll('a[href*="/maps/place/"]')];
  if (!links.length) links = [...feed.querySelectorAll('a.hfpxzc')]; // fallback: the class the result link has had for years
  const text = (el) => (el ? (el.innerText || el.textContent || '').trim() : '');
  const seen = new Set();
  const results = [];
  for (const link of links) {
    const href = link.href || link.getAttribute('href') || '';
    if (seen.has(href)) continue;
    seen.add(href);
    const card = link.closest('[role="article"]') || link.closest('.Nv2PK') || link.parentElement; // .Nv2PK: fallback
    const star = card.querySelector('[role="img"][aria-label*="star" i]');
    const site = card.querySelector('a[data-value="Website"]') || card.querySelector('a[aria-label*="website" i][href^="http"]');
    const heading = card.querySelector('[role="heading"], .fontHeadlineSmall');
    results.push({
      name: link.getAttribute('aria-label') || text(heading),
      href,
      starLabel: star ? star.getAttribute('aria-label') : null,
      ratingText: text(card.querySelector('span.MW4etd')), // fallback
      reviewsText: text(card.querySelector('span.UY7F9')), // fallback
      website: site ? site.href : null,
      lines: text(card)
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
    });
  }
  const all = text(feed);
  return {
    label: feed.getAttribute('aria-label') || '',
    results,
    end: /reached the end of the list/i.test(all),
    limited: /limited view of Google Maps/i.test(document.body.innerText || ''),
  };
};

/** Scroll the feed to its foot, which makes Google fetch the next batch. */
export const SCROLL_FEED = () => {
  const feed = document.querySelector('div[role="feed"]') || document.querySelector('[aria-label^="Results for"]');
  if (!feed) return false;
  feed.scrollTo(0, feed.scrollHeight);
  return true;
};

/** Everything on a listing's Overview that can be read without a click. */
export const COLLECT_PLACE = () => {
  const text = (el) => (el ? (el.innerText || el.textContent || '').trim() : '');
  const main = [...document.querySelectorAll('div[role="main"]')].find((m) => m.querySelector('h1')) || document.querySelector('div[role="main"]');
  if (!main) return null;
  const h1 = main.querySelector('h1');
  const label = (el) => (el.getAttribute('aria-label') || '').trim();
  const outsideReviews = (el) => !el.closest('[data-review-id]');

  let items = [...main.querySelectorAll('[data-item-id]')].map((el) => ({
    id: el.getAttribute('data-item-id') || '',
    label: label(el),
    href: el.href || null,
    text: text(el),
  }));
  if (!items.length) {
    // fallback: the same facts by their spoken labels
    const by = (prefix) => [...main.querySelectorAll('[aria-label]')].find((el) => label(el).toLowerCase().startsWith(prefix));
    const address = by('address:');
    const site = by('website:');
    const phone = by('phone:');
    const tel = main.querySelector('a[href^="tel:"]');
    if (address) items.push({ id: 'address', label: label(address), href: null, text: text(address) });
    if (site) items.push({ id: 'authority', label: label(site), href: site.href || null, text: text(site) });
    if (phone || tel) items.push({ id: `phone:tel:${tel ? tel.getAttribute('href').slice(4) : label(phone).replace(/^phone:\s*/i, '')}`, label: phone ? label(phone) : '', href: null, text: '' });
  }

  const DAY = /^(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i;
  let hoursRows = [...main.querySelectorAll('button[aria-label], [role="button"][aria-label]')]
    .map(label)
    .filter((l) => DAY.test(l) && /copy open hours/i.test(l))
    .map((l) => l.replace(/[,\s]*copy open hours\s*$/i, ''));
  if (!hoursRows.length) {
    // fallback: the table itself, one row a day
    hoursRows = [...main.querySelectorAll('table tr')]
      .map((tr) => {
        const cells = [...tr.children];
        if (cells.length < 2) return null;
        const day = text(cells[0]).replace(/\s+/g, ' ');
        if (!DAY.test(day)) return null;
        return `${day}, ${label(cells[1]) || text(cells[1]).replace(/\s*\n\s*/g, ', ')}`;
      })
      .filter(Boolean);
  }
  hoursRows = [...new Set(hoursRows)];

  const imgs = [...main.querySelectorAll('[role="img"][aria-label]')].filter(outsideReviews);
  const rating = imgs.find((el) => /^[\d.,]+\s+stars?$/i.test(label(el)));
  const count = [...main.querySelectorAll('[aria-label]')].filter(outsideReviews).find((el) => /^[\d.,]+\s+reviews?$/i.test(label(el)));

  const claim = [...main.querySelectorAll('a, button')].find((el) => /claim this business|own this business/i.test(`${label(el)} ${text(el)}`));
  const category = main.querySelector('button[jsaction*="category"]') || main.querySelector('button.DkEaL'); // .DkEaL: fallback

  // "From the owner" and the like: the heading, then the smallest box round it that holds more than the heading.
  const ownerBlocks = [...main.querySelectorAll('h2, h3, div, span')]
    .filter((el) => el.children.length === 0 && /^from (the )?(owner|business)$/i.test(text(el)))
    .map((head) => {
      let box = head.parentElement;
      while (box && box !== main && text(box) === text(head)) box = box.parentElement;
      if (!box || box === main || box.querySelector('h1, [data-item-id], [role="tab"]')) return null;
      return {
        heading: text(head),
        lines: text(box)
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(1),
      };
    })
    .filter(Boolean);

  const heroButton = main.querySelector('button[aria-label^="Photo of"]');
  const heroImg = heroButton ? heroButton.querySelector('img') : null;
  const photosButton = [...main.querySelectorAll('button')].map(text).find((t) => /^\d[\d,]*\s+photos?$/i.test(t.replace(/\s+/g, ' ')));
  const shut = [...main.querySelectorAll('span, div')].find((el) => el.children.length === 0 && /^(temporarily|permanently) closed$/i.test(text(el)));
  const signIn = document.querySelector('a[href*="ServiceLogin"][href*="continue="]');
  let continueUrl = null;
  try {
    continueUrl = signIn ? new URL(signIn.href).searchParams.get('continue') : null;
  } catch {}

  return {
    url: location.href,
    continueUrl,
    name: text(h1).split('\n')[0] || label(main),
    category: text(category),
    items,
    ratingLabel: rating ? label(rating) : null,
    reviewsLabel: count ? label(count) : null,
    hoursRows,
    claim: claim ? label(claim) || text(claim) : null,
    tabs: [...main.querySelectorAll('[role="tab"]')].map((t) => ({ text: text(t), label: label(t), selected: t.getAttribute('aria-selected') === 'true' })),
    ownerBlocks,
    hero: heroImg ? heroImg.src : null,
    photosButton: photosButton || null,
    status: shut ? text(shut) : null,
    limited: /limited view of Google Maps/i.test(document.body.innerText || ''),
  };
};

/** The reviews on show (Overview or Reviews tab), each with its text as written. */
export const COLLECT_REVIEWS = () => {
  const text = (el) => (el ? (el.innerText || el.textContent || '').trim() : '');
  const AGE = /^(edited\s+)?((a|an|\d+)\s+(second|minute|hour|day|week|month|year)s?\s+ago|yesterday|today|just now)$/i;
  const seen = new Set();
  const out = [];
  for (const el of document.querySelectorAll('div[data-review-id][aria-label]')) {
    const id = el.getAttribute('data-review-id');
    if (seen.has(id)) continue;
    seen.add(id);
    // The owner's reply sits in its own box that starts "Response from the owner". Nothing inside it is the review.
    const inReply = (node) => {
      for (let p = node.parentElement; p && p !== el; p = p.parentElement) if (/^response from the owner/i.test(text(p))) return true;
      return false;
    };
    const star = el.querySelector('[role="img"][aria-label*="star" i]');
    // The review's words sit in the one box that declares their language.
    let box = [...el.querySelectorAll('[lang]')].find((n) => !inReply(n)) || null;
    if (!box) {
      // fallback: the box the "See more" button says it controls
      const opener = [...el.querySelectorAll('button[aria-controls]')].find((b) => /more/i.test(b.getAttribute('aria-label') || b.textContent || '') && !inReply(b));
      box = opener ? document.getElementById(opener.getAttribute('aria-controls')) : null;
    }
    if (!box) box = [...el.querySelectorAll('.wiI7pd, .MyEned')].find((n) => !inReply(n)) || null; // fallback
    const more = box ? box.querySelector('button[aria-expanded]') : null;
    let body = '';
    if (box) {
      // The "More" button lives beside the words inside the same box. Read the words only.
      const parts = box.querySelector('button') ? [...box.children].filter((c) => c.tagName !== 'BUTTON' && !c.querySelector('button')) : [box];
      body = parts.map((p) => p.innerText || p.textContent || '').join('').trim();
    }
    const when = [...el.querySelectorAll('span')].find((s) => s.children.length === 0 && AGE.test(text(s)) && !inReply(s));
    out.push({
      id,
      author: el.getAttribute('aria-label') || '',
      starLabel: star ? star.getAttribute('aria-label') : null,
      text: body,
      truncated: !!(more && more.getAttribute('aria-expanded') === 'false'),
      when: when ? text(when) : null,
    });
  }
  return out;
};

/** The photo gallery: its tiles, any tabs above them, and who uploaded the photo on show. */
export const COLLECT_GALLERY = () => {
  const text = (el) => (el ? (el.innerText || el.textContent || '').trim() : '');
  const background = (el) => {
    const m = /url\(\s*["']?([^"')]+)["']?\s*\)/.exec((el && el.getAttribute('style')) || '');
    return m ? m[1] : null;
  };
  const seen = new Set();
  const tiles = [];
  for (const el of document.querySelectorAll('[data-photo-index]')) {
    if (el.hasAttribute('data-review-id')) continue; // a photo inside a review, not the gallery
    const index = Number(el.getAttribute('data-photo-index'));
    if (seen.has(index)) continue;
    seen.add(index);
    const holder = el.querySelector('[role="img"][style*="background-image"]') || el.querySelector('[style*="background-image"]') || el;
    const img = el.querySelector('img');
    let url = background(holder) || (img ? img.src : null);
    if (url && url.startsWith('//')) url = `https:${url}`;
    tiles.push({ index, label: el.getAttribute('aria-label') || '', url });
  }
  const profile = document.querySelector('a[aria-label^="View "][aria-label$="profile"]');
  return {
    open: !!document.querySelector('[role="main"][aria-label^="Photos"]') || tiles.length > 0,
    tabs: [...document.querySelectorAll('[role="tab"]')].map((t) => ({ text: text(t), label: t.getAttribute('aria-label') || '', selected: t.getAttribute('aria-selected') === 'true' })),
    tiles,
    uploader: profile ? profile.getAttribute('aria-label') : null,
    limited: /limited view of Google Maps/i.test(document.body.innerText || ''),
  };
};

/**
 * The About tab: attribute lists ("Online estimates") and any "From ..." block.
 * Signed-out visitors are not shown this tab, so it has only been exercised on
 * synthetic pages. It is written to return nothing rather than guess.
 */
export const COLLECT_ABOUT = () => {
  const text = (el) => (el ? (el.innerText || el.textContent || '').trim() : '');
  const main = [...document.querySelectorAll('div[role="main"]')].find((m) => m.querySelector('h1, [role="tab"]')) || document.querySelector('div[role="main"]');
  if (!main) return { attributes: [], ownerBlocks: [] };
  const attributes = [];
  for (const li of main.querySelectorAll('ul li, [role="list"] [role="listitem"]')) {
    if (li.closest('table, [data-review-id]')) continue;
    const spoken = (li.matches('[aria-label]') ? li : li.querySelector('[aria-label]')) || null;
    const label = spoken ? spoken.getAttribute('aria-label') || '' : '';
    const words = text(li).replace(/\s+/g, ' ');
    if (!words || words.length > 80) continue;
    // The lists also carry what the business does not offer, read out as "No ..." or "Doesn't ...".
    if (/^(no|not|doesn.t|does not)\b/i.test(label)) continue;
    if (!attributes.includes(words)) attributes.push(words);
  }
  const ownerBlocks = [...main.querySelectorAll('h2, h3, div, span')]
    .filter((el) => el.children.length === 0 && /^from (the )?(owner|business)$/i.test(text(el)))
    .map((head) => {
      let box = head.parentElement;
      while (box && box !== main && text(box) === text(head)) box = box.parentElement;
      if (!box || box === main || box.querySelector('h1, [role="tab"], ul')) return null;
      return {
        heading: text(head),
        lines: text(box)
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(1),
      };
    })
    .filter(Boolean);
  return { attributes, ownerBlocks };
};

/** The Services tab: the name of each service. Not shown to signed-out visitors, so exercised on synthetic pages only. */
export const COLLECT_SERVICES = () => {
  const text = (el) => (el ? (el.innerText || el.textContent || '').trim() : '');
  const main = [...document.querySelectorAll('div[role="main"]')].find((m) => m.querySelector('h1, [role="tab"]')) || document.querySelector('div[role="main"]');
  if (!main) return [];
  const names = [];
  for (const el of main.querySelectorAll('h2, h3, [role="heading"]')) {
    if (el.closest('[role="tablist"], [data-review-id]') || el.tagName === 'H1') continue;
    const words = text(el).split('\n')[0].replace(/\s+/g, ' ');
    if (words && words.length <= 80 && !names.includes(words)) names.push(words);
  }
  return names;
};

// ---------------------------------------------------------------- the session: one browser, one page, good manners

async function loadsToday() {
  const ledger = await readJson(LEDGER, {});
  return Number(ledger[today()] || 0);
}

async function countLoad() {
  const ledger = await readJson(LEDGER, {});
  const day = today();
  ledger[day] = Number(ledger[day] || 0) + 1;
  // A fortnight of history is plenty to see whether the runs are behaving.
  for (const old of Object.keys(ledger).sort().slice(0, -14)) delete ledger[old];
  await writeJson(LEDGER, ledger);
  return ledger[day];
}

/** When Google last refused us and the cool-off has not run out, the time it ends. Otherwise null. */
export async function blockedUntil() {
  const state = await readJson(STATE, {});
  if (!state.blocked_at) return null;
  const until = new Date(state.blocked_at).getTime() + COOLOFF_HOURS * 3600 * 1000;
  return until > Date.now() ? new Date(until) : null;
}

const clock = (date) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit' }).format(date);

/** Save what the page looks like right now, for whoever has to fix a parser. Never throws. Returns the file paths. */
export async function saveEvidence(page, label) {
  const dir = path.join(WORK, 'diagnostics');
  const base = path.join(dir, `${new Date().toISOString().replace(/[:.]/g, '-')}-${String(label).replace(/[^a-z0-9-]+/gi, '-')}`);
  const files = [];
  try {
    await fs.mkdir(dir, { recursive: true });
    await page.screenshot({ path: `${base}.png` });
    files.push(`${base}.png`);
  } catch {}
  try {
    await fs.writeFile(`${base}.html`, await page.content());
    files.push(`${base}.html`);
  } catch {}
  return files;
}

/**
 * Open the one browser context a run uses for Google. Pass `browser` (or a function
 * that returns one) to share a browser. Refuses while a cool-off is in force unless
 * told otherwise.
 */
export async function openSession({ maxLoads = 40, browser = null, ignoreCooloff = false, pace = 1, patience = 30000 } = {}) {
  const until = ignoreCooloff ? null : await blockedUntil();
  if (until) {
    throw new BlockedError(
      `Google showed its unusual traffic page earlier, so it is being left alone until ${clock(until)}. Use --source bing or --source thomson meanwhile.`,
      { until: until.toISOString() },
    );
  }
  const own = !browser;
  // `browser` may be a function, so a caller can share one browser without starting it before the check above.
  const b = typeof browser === 'function' ? await browser() : browser || (await launchBrowser());
  const context = await newContext(b);
  const page = await context.newPage();
  // pace scales every pause and patience is how long a page may take to become readable.
  // Both exist for the offline tests, which run against canned pages. Real runs leave them alone.
  return { browser: b, ownBrowser: own, context, page, loads: 0, maxLoads, limited: false, pace, patience };
}

export async function closeSession(session) {
  if (!session) return;
  await session.context.close().catch(() => {});
  if (session.ownBrowser) await session.browser.close().catch(() => {});
}

const pause = (session, range) => sleep(jitter(range[0], range[1]) * session.pace);

/** Load a URL in the session's page: checks the caps, waits its turn, counts the load. */
async function load(session, url) {
  if (session.loads >= session.maxLoads) {
    throw new CapError(`Stopped at ${session.maxLoads} Google page loads, the cap for one run. Run again to carry on, or raise it with --max-loads.`);
  }
  const used = await loadsToday();
  if (used >= DAILY_CAP) {
    throw new CapError(`Stopped: ${used} Google page loads today, the daily cap (${DAILY_CAP}). Carry on tomorrow, or set PROSPECTOR_GMAPS_DAILY_CAP if you are sure.`);
  }
  if (session.loads > 0) await pause(session, LOAD_PAUSE);
  session.loads++;
  await countLoad();
  try {
    await session.page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
  } catch (e) {
    const why = String(e.message || e).split('\n')[0];
    if (/ERR_TUNNEL_CONNECTION_FAILED|ERR_PROXY/i.test(why)) {
      throw new Error(`The proxy refused the connection to Google Maps (${why}). That is a policy decision: do not retry. Use --source bing or --source thomson.`);
    }
    throw new Error(`Google Maps did not load (${why}). Check the network, then run again.`);
  }
}

async function readState(session) {
  // evaluate() fails while the page is mid-navigation. That is not an error, just "ask again".
  return session.page.evaluate(PAGE_STATE).catch(() => null);
}

/** Press "Reject all" on Google's cookie page (or "Accept all" when that is the only button). True when a button was pressed. */
async function answerConsent(page) {
  for (const name of [/^reject all$/i, /^accept all$/i]) {
    const button = page.getByRole('button', { name }).first();
    if (await button.count()) {
      await button.click({ timeout: 8000 }).catch(() => {});
      await page.waitForLoadState('domcontentloaded').catch(() => {});
      return true;
    }
  }
  return false;
}

/**
 * Wait until the page is one of the kinds `ready` accepts, dealing with the cookie
 * page on the way. Throws BlockedError on the unusual traffic page and LayoutError
 * (with evidence saved) when the page never becomes something known. With `soft`
 * the last state seen is returned instead of that LayoutError.
 */
async function settle(session, ready, label, { soft = false } = {}) {
  const deadline = Date.now() + session.patience;
  let state = null;
  let consentTries = 0;
  for (;;) {
    state = await readState(session);
    if (state && state.blocked) {
      await writeJson(STATE, { blocked_at: new Date().toISOString(), url: state.url });
      const files = await saveEvidence(session.page, `${label}-blocked`);
      throw new BlockedError(
        `blocked: Google is showing its unusual traffic page. Stopped, and Google will be left alone for ${COOLOFF_HOURS} hours. Use --source bing or --source thomson meanwhile.`,
        { files },
      );
    }
    if (state && state.consent && consentTries < 2) {
      consentTries++;
      log('gmaps: cookie page shown, answering it');
      await answerConsent(session.page);
      await sleep(1500);
      continue;
    }
    if (state && !state.consent && ready(state)) return state;
    if (Date.now() > deadline) break;
    await sleep(400);
  }
  // soft: the caller wants to judge an unexpected page for itself (a search that found nothing looks like one).
  if (soft && state && !state.consent) return state;
  const files = await saveEvidence(session.page, `${label}-layout`);
  const what = state && state.consent ? 'Google kept showing its cookie page' : 'Google Maps loaded but the page was not one this script recognises';
  throw new LayoutError(
    `${what}. The page layout may have changed. Look at the saved evidence, then update scripts/lib/gmaps.mjs: ${files.join(', ') || '(could not be saved)'}`,
    { files },
  );
}

// ---------------------------------------------------------------- search

/**
 * Search Google Maps for a phrase such as "plasterers in Otley".
 *
 * Returns { status: 'ok' | 'empty', candidates, raw_count, rejected, duplicates, end, limited_view, scrolls }.
 * Throws BlockedError, LayoutError or CapError (see the top of the file).
 */
export async function searchGmaps(session, query, { max = 40, trade = null, town = null } = {}) {
  const { page } = session;
  log(`gmaps: searching "${query}"`);
  await load(session, searchUrl(query));
  // A feed with results, one listing opened straight away (a search with a single match), or "can't find".
  // An empty feed is not accepted early: the list frame is drawn a moment before its results.
  const single = (s) => s.place && !s.feed && s.items > 0;
  const first = await settle(session, (s) => s.results > 0 || single(s) || s.noResults, 'search', { soft: true });
  session.limited = session.limited || first.limited;
  const empty = { status: 'empty', candidates: [], raw_count: 0, rejected: [], duplicates: [], end: true, limited_view: first.limited, scrolls: 0 };

  if (single(first)) {
    await page.waitForURL(/!1s0x[0-9a-f]+(:|%3A)0x[0-9a-f]+/i, { timeout: 8000 * session.pace }).catch(() => {});
    await pause(session, CLICK_PAUSE);
    const raw = await page.evaluate(COLLECT_PLACE);
    const place = raw ? buildPlace(raw) : null;
    // A town or a road also opens as a single page. It is a business only if it has something to contact.
    if (!place || !place.gmaps_key || !(place.phone || place.category)) return empty;
    const built = buildCandidates([listingFromPlace(place)], { trade, town });
    return { ...empty, status: built.candidates.length ? 'ok' : 'empty', ...built, raw_count: 1, single: true };
  }

  if (first.results === 0) {
    // Google said it found nothing, or drew a list and left it bare.
    if (first.noResults || (first.feed && first.feedText < 200)) return empty;
    const files = await saveEvidence(page, 'search-layout');
    const what = first.feed ? 'shows a results list but no listing links could be found in it' : 'loaded but showed neither results nor a listing';
    throw new LayoutError(
      `Google Maps ${what}. The page layout may have changed. Evidence saved: ${files.join(', ') || '(could not be saved)'}. Look at it, then update PAGE_STATE and COLLECT_FEED in scripts/lib/gmaps.mjs.`,
      { files },
    );
  }

  let feed = await page.evaluate(COLLECT_FEED);
  let scrolls = 0;
  let stalls = 0;
  while (feed && feed.results.length < max && !feed.end && stalls < 3 && scrolls < 12) {
    const before = feed.results.length;
    await page.evaluate(SCROLL_FEED);
    scrolls++;
    await pause(session, LOAD_PAUSE);
    const state = await readState(session);
    if (state && state.blocked) await settle(session, () => false, 'search'); // throws BlockedError and records it
    feed = (await page.evaluate(COLLECT_FEED)) || feed;
    stalls = feed.results.length > before ? 0 : stalls + 1;
  }
  const results = feed ? feed.results : [];
  const built = candidatesFromResults(results, { trade, town });
  // Cards were there but hardly any could be read: better to stop than hand on half-empty leads.
  const unreadable = built.rejected.filter((r) => r.reason === 'no name or id on the listing').length;
  if (results.length && unreadable > results.length / 2) {
    const files = await saveEvidence(page, 'search-layout');
    throw new LayoutError(
      `Google Maps listed ${results.length} places but ${unreadable} had no readable name or id. The page layout may have changed. Evidence saved: ${files.join(', ')}. Update COLLECT_FEED in scripts/lib/gmaps.mjs.`,
      { files },
    );
  }
  return {
    status: built.candidates.length ? 'ok' : 'empty',
    ...built,
    candidates: built.candidates.slice(0, max),
    raw_count: results.length,
    end: Boolean(feed && feed.end),
    limited_view: Boolean((feed && feed.limited) || first.limited),
    scrolls,
  };
}

// ---------------------------------------------------------------- one listing in full

/** Pick the search result that is the business we are after: the same phone number, or failing that the same name. */
export function matchResult(results, want = {}) {
  const listings = (results || []).map(listingFromResult).filter((l) => l.id);
  const phone = want.phone && (want.phone.e164 || (ukPhone(want.phone) || {}).e164);
  if (phone) {
    const hit = listings.find((l) => (ukPhone(l.phone) || {}).e164 === phone);
    if (hit) return hit;
  }
  if (want.name) return listings.find((l) => sameBusiness(l.name, want.name)) || null;
  return null;
}

/**
 * True when a listing we opened is the business we went looking for: the same
 * phone number, or the same name with postcodes that do not disagree.
 */
export function isSameListing(place, want = {}) {
  const a = place.phone && place.phone.e164;
  const b = want.phone && (want.phone.e164 || (ukPhone(want.phone) || {}).e164);
  if (a && b && a === b) return true;
  if (!sameBusiness(place.name, want.name)) return false;
  return !place.postcode || !want.postcode || place.postcode === want.postcode;
}

async function clickTab(session, name) {
  const tab = session.page.getByRole('tab', { name }).first();
  if (!(await tab.count())) return false;
  await tab.click({ timeout: 6000 });
  await pause(session, CLICK_PAUSE);
  return true;
}

const firstLine = (e) => String((e && e.message) || e).split('\n')[0];

/** Reviews: open the Reviews tab when there is one, open every cut-off review, read them. */
async function readQuotes(session, raw, want, warnings) {
  const { page } = session;
  let reviews = await page.evaluate(COLLECT_REVIEWS).catch(() => []);
  try {
    if (raw.tabs.some((t) => /^reviews/i.test(t.label || t.text)) && (await clickTab(session, /^reviews/i))) {
      await page.waitForSelector('div[data-review-id][aria-label]', { timeout: 8000 * session.pace }).catch(() => {});
    }
    // Long reviews are cut with a "More" button. Opening them is the only way to quote them exactly.
    const cut = page.locator('div[data-review-id] [lang] button[aria-expanded="false"]');
    for (let i = 0, n = Math.min(await cut.count(), want + 4); i < n; i++) {
      await cut
        .first()
        .click({ timeout: 3000 })
        .catch(() => {});
      await sleep(jitter(250, 500) * session.pace);
    }
    const full = await page.evaluate(COLLECT_REVIEWS);
    if (full.length >= reviews.length) reviews = full;
  } catch (e) {
    warnings.push(`Reviews tab could not be read (${firstLine(e)}). Quotes come from the overview only.`);
  }
  return pickQuotes(reviews, want);
}

/** True when the URL answers with the first bytes of a real image. Asks for 2KB, not the whole file. */
export async function photoAnswers(url) {
  const tmp = path.join(WORK, 'cache', 'photo-check', `${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.bin`);
  try {
    const r = await download(url, tmp, { headers: { Range: 'bytes=0-2047' }, timeout: 30 });
    if (!r.ok || !/^image\//i.test(r.contentType)) return false;
    return isImageHeader(await fs.readFile(tmp));
  } catch {
    return false;
  } finally {
    await fs.rm(tmp, { force: true }).catch(() => {});
  }
}

const GALLERY_TILE = '[data-photo-index]:not([data-review-id])';

/** Open the listing's photo gallery and return its tiles, each marked by_owner true, false or null. */
async function readGallery(session, raw, place, want, attribution) {
  const { page } = session;
  // A listing with no photos shows Street View in its header, and clicking that opens Street View, not a gallery.
  const main = page.locator('div[role="main"]');
  const opener =
    raw.hero && isListingPhoto(raw.hero)
      ? main.locator('button[aria-label^="Photo of"]').first()
      : raw.photosButton
        ? main.locator('button').filter({ hasText: /^\s*\d[\d,]*\s+photos?\s*$/i }).first()
        : null;
  if (!opener) return [];
  await opener.click({ timeout: 8000 });
  await page.waitForSelector(GALLERY_TILE, { timeout: 12000 * session.pace });
  await pause(session, CLICK_PAUSE);
  let gallery = await page.evaluate(COLLECT_GALLERY);
  let ownerTab = false;
  if (gallery.tabs.some((t) => /^by owner/i.test(t.text) || /^by owner/i.test(t.label)) && (await clickTab(session, /^by owner/i))) {
    await page.waitForSelector(GALLERY_TILE, { timeout: 8000 * session.pace }).catch(() => {});
    const owned = await page.evaluate(COLLECT_GALLERY);
    if (owned.tiles.some((t) => isListingPhoto(t.url))) {
      gallery = owned;
      ownerTab = true;
    }
  }
  const tiles = gallery.tiles.filter((t) => isListingPhoto(t.url) && !/^video/i.test(t.label)).slice(0, want);
  for (const tile of tiles) tile.by_owner = ownerTab ? true : null;
  if (ownerTab || !attribution) return tiles;

  // No owner tab (the signed-out view has none): show each photo and read who uploaded it.
  for (const tile of tiles) {
    const before = page.url();
    try {
      await page.locator(`[data-photo-index="${tile.index}"]:not([data-review-id])`).first().click({ timeout: 4000 });
      // The address bar names the photo on show, so a change means the viewer has caught up.
      await page.waitForFunction((u) => location.href !== u, before, { timeout: 2500 * session.pace }).catch(() => {});
      await sleep(jitter(450, 800) * session.pace);
      const who = uploaderName((await page.evaluate(COLLECT_GALLERY)).uploader);
      tile.by_owner = who ? sameBusiness(who, place.name) : null;
    } catch {
      tile.by_owner = null; // could not look: unknown, never a guess
    }
  }
  return tiles;
}

/**
 * Photos: the gallery's pictures, the owner's first, each address rewritten to a
 * large rendition and checked to return a real image before it is listed.
 */
async function readPhotos(session, raw, place, { want, attribution, verify, warnings }) {
  let tiles = [];
  try {
    tiles = await readGallery(session, raw, place, want, attribution);
  } catch (e) {
    warnings.push(`Photo gallery could not be opened (${firstLine(e)}).`);
  }
  const rank = (t) => (t.by_owner === true ? 0 : t.by_owner === null ? 1 : 2);
  const photos = [];
  const seen = new Set();
  for (const tile of [...tiles].sort((a, b) => rank(a) - rank(b))) {
    const large = largePhotoUrl(tile.url);
    const id = large.slice(0, large.lastIndexOf('='));
    if (seen.has(id)) continue;
    seen.add(id);
    if (await verify(large)) photos.push({ url: large, by_owner: tile.by_owner });
    else if (await verify(tile.url)) {
      photos.push({ url: tile.url, by_owner: tile.by_owner });
      warnings.push('A photo would not come at full size, so its thumbnail address was kept.');
    } else warnings.push('A photo address did not return an image and was left out.');
    await sleep(jitter(120, 300) * session.pace);
  }
  return photos;
}

/** The About and Services tabs, when the listing shows them. */
async function readTabs(session, raw, place) {
  const tabNamed = (re) => raw.tabs.some((t) => re.test(t.label || t.text));
  try {
    if (tabNamed(/^about/i) && (await clickTab(session, /^about/i))) {
      const about = await session.page.evaluate(COLLECT_ABOUT);
      place.attributes = about.attributes;
      place.description = place.description || sortOwnerBlocks(about.ownerBlocks).description;
    }
    if (tabNamed(/^services/i) && (await clickTab(session, /^services/i))) {
      place.services = (await session.page.evaluate(COLLECT_SERVICES)).filter((s) => !sameBusiness(s, place.name));
    }
  } catch (e) {
    place.warnings.push(`About or Services tab could not be read (${firstLine(e)}).`);
  }
}

/** Load a Maps link and wait for a listing. A link that opens a list is resolved with `match`. Returns the link that worked, or null. */
async function openListing(session, url, match) {
  await load(session, placeLoadUrl(url));
  const state = await settle(session, (s) => (s.place && s.items > 0) || s.results > 0 || s.noResults, 'place');
  if (state.place && !state.results) return url;
  if (!state.results) return null;
  const feed = await session.page.evaluate(COLLECT_FEED);
  const hit = matchResult(feed ? feed.results : [], match || {});
  if (!hit) return null;
  await load(session, placeLoadUrl(hit.maps_url));
  await settle(session, (s) => s.place && s.items > 0, 'place');
  return hit.maps_url;
}

/**
 * Open a Maps link and read the listing in full.
 *
 * `url` is a place link (from a Candidate) or a search link. With `match`
 * ({ phone, name, postcode }) a search link that opens a list is resolved to the
 * right result (one more load), and a listing that is not that business is refused.
 * `shot` is a file path for a screenshot of the overview, for checking the result by eye.
 * `verifyPhoto` decides whether a photo address is good (the tests replace it).
 *
 * Returns a Place, or null when the link leads to no such listing.
 * Throws BlockedError, LayoutError or CapError.
 */
export async function fetchPlace(
  session,
  url,
  { photos = 12, quotes = 5, attribution = true, match = null, key = null, shot = null, verifyPhoto = photoAnswers } = {},
) {
  const { page } = session;
  const opened = await openListing(session, url, match);
  if (!opened) return null;

  // The address bar takes a moment to name the place when we arrived by a search link.
  await page.waitForURL(/!1s0x[0-9a-f]+(:|%3A)0x[0-9a-f]+/i, { timeout: 8000 * session.pace }).catch(() => {});
  // Hours, photos and reviews are drawn a beat after the header.
  await pause(session, LOAD_PAUSE);
  const raw = await page.evaluate(COLLECT_PLACE);
  const place = raw && tidy(raw.name) ? buildPlace(raw, { url: opened, key }) : null;
  if (!place || (!place.category && !place.address && !place.phone && !place.website && !place.hours)) {
    const files = await saveEvidence(page, 'place-layout');
    throw new LayoutError(
      `A listing opened${place ? ` ("${place.name}")` : ''} but its details could not be read. The page layout may have changed. Evidence saved: ${files.join(', ') || '(could not be saved)'}. Look at it, then update COLLECT_PLACE in scripts/lib/gmaps.mjs.`,
      { files },
    );
  }
  if (match && !isSameListing(place, match)) return null;
  session.limited = session.limited || place.limited_view;
  if (shot) await page.screenshot({ path: shot }).catch(() => place.warnings.push('The screenshot could not be saved.'));

  await readTabs(session, raw, place);
  place.quotes = quotes > 0 ? await readQuotes(session, raw, quotes, place.warnings) : [];
  if (photos > 0 && (raw.photosButton || raw.hero)) {
    // The way into the gallery is on the Overview, so go back there first.
    if (raw.tabs.length) await clickTab(session, /^overview/i).catch(() => {});
    place.photos = await readPhotos(session, raw, place, { want: photos, attribution, verify: verifyPhoto, warnings: place.warnings });
  }
  return place;
}
