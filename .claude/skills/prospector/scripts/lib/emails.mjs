// emails.mjs: find a published email address for a business that has no website.
//
// A Google listing never shows an email (the one attached to it is the owner's login, which is
// private). But many trades print one on a Facebook page or a trade-body or directory listing.
// This asks a search engine for the business by name and town and reads the result snippets.
// An address is accepted only when the same result also carries the business's own phone number,
// or when the address itself contains a distinctive word of the business's name and the result
// names their town. Anything else is somebody else's address (a namesake abroad, a club) and is
// left alone.
import { launchBrowser, newContext, sleep, log } from './common.mjs';

const COMMON = /^(ltd|limited|llp|the|and|sons?|services?|solutions?|specialists?|contractors?|company|group|uk|roofing|roofers?|builders?|building|construction|plumbing|plumbers?|heating|electrical|electricians?|garage|motors?|fencing|driveways?|paving|landscapes?|landscaping|gardening|joinery|plastering|decorators?|painting|cleaning|removals?|locksmiths?|scaffolding|windows?|kitchens?|bathrooms?|flooring|tiling|drainage|groundworks?|surfacing|home|property|maintenance|ovens?|carpets?|upholstery|valeting|tyres?|skips?|pest|control|trees?|gardens?|clearance|chimney|sweeps?|security|alarms?|laundry|launderette)$/;
// A page on another country's kind of address (a US city's .gov, say) is about a namesake, not this UK business.
const ABROAD = /\.(gov|edu|mil|us|ca|au|nz|in|za|ie)$/i;
const JUNK = /(@(example|sentry|wixpress|godaddy|email|domain|yourdomain)\.|\.(png|jpe?g|webp|gif|svg)$|^(noreply|no-reply|donotreply)@)/i;
const MAIL = /[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+/gi;

export function distinctive(name) {
  return String(name || '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((t) => t.length > 2 && !COMMON.test(t));
}

/** Pick the address that is provably this business's, from search results [{url, text}]. Returns {email, why, host} or null. */
export function pickEmail(results, { name, phone, town }) {
  const digits = String(phone || '').replace(/\D/g, '').replace(/^44/, '0');
  const place = String(town || '').toLowerCase();
  // A name made only of the trade and the town ("Stockport Scaffolding") proves nothing by itself: such a business needs its phone number beside the address.
  const toks = distinctive(name).filter((t) => !place.includes(t));
  for (const pass of ['phone', 'address']) for (const r of results) {
    if (pass === 'address' && ABROAD.test((String(r.url).match(/\/\/([^/:]+)/) || [])[1] || '')) continue;
    const text = String(r.text || '').toLowerCase(); const flat = text.replace(/\D/g, '');
    for (const raw of new Set(text.match(MAIL) || [])) {
      const email = raw.replace(/\.+$/, ''); if (JUNK.test(email)) continue;
      const bare = email.replace(/[^a-z0-9]/g, '');
      const ok = pass === 'phone' ? digits.length >= 10 && flat.includes(digits)
        : toks.length > 0 && place.length > 2 && text.includes(place) && toks.some((k) => bare.includes(k)) && toks.every((k) => text.includes(k));
      if (ok) return { email, why: pass === 'phone' ? 'listed beside their phone number' : 'their name is in the address, and the listing names their town', host: (String(r.url).match(/\/\/([^/]+)/) || [])[1] || '' };
    }
  }
  return null;
}

/** Look up each lead in turn. Fills lead.email and lead.email_source on a find. Stops quietly if the search engine objects. */
export async function findEmails(leads, { cap = 80, pauseMs = 2500 } = {}) {
  const todo = leads.filter((l) => !l.email && l.phone).slice(0, cap);
  const stats = { looked: 0, found: 0, stopped: null };
  if (!todo.length) return stats;
  const browser = await launchBrowser(); const context = await newContext(browser); const page = await context.newPage();
  let refused = 0;
  try {
    for (const l of todo) {
      const q = `"${String(l.name).replace(/\s*[(\[][^)\]]*[)\]]\s*/g, ' ').trim()}" ${l.town} email`;
      let results = [];
      try {
        const r = await page.goto(`https://www.startpage.com/sp/search?query=${encodeURIComponent(q)}`, { waitUntil: 'domcontentloaded', timeout: 25000 });
        await sleep(1200);
        if (!r || r.status() !== 200) { refused += 1; if (refused >= 3) { stats.stopped = `the search engine answered ${r ? r.status() : 'nothing'} three times`; break; } await sleep(8000); continue; }
        // The results page sometimes reloads itself once: read it again if it moved under us.
        const read = () => page.evaluate(() => [...document.querySelectorAll('.result, .w-gl__result, article')].map((el) => ({ url: el.querySelector('a[href^="http"]')?.href || '', text: el.innerText.slice(0, 700) })));
        results = await read().catch(async () => { await page.waitForLoadState('load').catch(() => {}); await sleep(1500); return read(); });
      } catch (e) { stats.errors = (stats.errors || 0) + 1; stats.last_error = String(e.message).split('\n')[0].slice(0, 120); if (stats.errors >= 6 && !stats.looked) { stats.stopped = 'the search engine could not be reached'; break; } await sleep(3000); continue; }
      stats.looked += 1;
      const hit = pickEmail(results, l);
      if (hit) { l.email = hit.email; l.email_source = `${hit.host} (${hit.why})`; stats.found += 1; log(`emails: ${l.name}: ${hit.email}`); }
      await sleep(pauseMs);
    }
  } finally { await browser.close().catch(() => {}); }
  return stats;
}
