// The judgement behind audit.mjs, kept free of network and browser code so it
// can be tested with made-up data: what kind of web presence a URL is, when a
// page that loads is still not a website, how worn a real site is (the rubric),
// and which contact details on a page are worth keeping.
import { ukPhone } from './common.mjs';

// ---------------------------------------------------------------------------
// 1. What kind of web presence is this URL?
// ---------------------------------------------------------------------------

/** A profile on someone else's platform. Entries are [domain, what to call it]. */
export const SOCIAL_HOSTS = [
  ['facebook.com', 'Facebook page'], ['fb.com', 'Facebook page'], ['fb.me', 'Facebook page'],
  ['m.me', 'Messenger link'], ['messenger.com', 'Messenger link'],
  ['instagram.com', 'Instagram page'], ['threads.net', 'Threads page'], ['threads.com', 'Threads page'],
  ['twitter.com', 'X (Twitter) page'], ['x.com', 'X (Twitter) page'],
  ['tiktok.com', 'TikTok page'], ['linkedin.com', 'LinkedIn page'],
  ['youtube.com', 'YouTube channel'], ['youtu.be', 'YouTube link'],
  ['pinterest.com', 'Pinterest page'], ['pinterest.co.uk', 'Pinterest page'], ['snapchat.com', 'Snapchat page'],
  ['wa.me', 'WhatsApp link'], ['whatsapp.com', 'WhatsApp link'],
  ['linktr.ee', 'Linktree page'], ['linkin.bio', 'link-in-bio page'], ['beacons.ai', 'link-in-bio page'],
  ['bio.link', 'link-in-bio page'], ['bio.site', 'link-in-bio page'], ['campsite.bio', 'link-in-bio page'],
  ['taplink.cc', 'link-in-bio page'], ['lnk.bio', 'link-in-bio page'], ['solo.to', 'link-in-bio page'],
  ['allmylinks.com', 'link-in-bio page'], ['linkr.bio', 'link-in-bio page'], ['heylink.me', 'link-in-bio page'],
  ['tap.bio', 'link-in-bio page'], ['flow.page', 'link-in-bio page'], ['msha.ke', 'link-in-bio page'],
];

/** A listing, profile or booking page on a marketplace or directory. */
export const DIRECTORY_HOSTS = [
  ['yell.com', 'Yell listing'], ['checkatrade.com', 'Checkatrade page'], ['mybuilder.com', 'MyBuilder profile'],
  ['trustatrader.com', 'TrustATrader page'], ['bark.com', 'Bark profile'], ['thomsonlocal.com', 'Thomson Local listing'],
  ['ratedpeople.com', 'Rated People profile'], ['trustpilot.com', 'Trustpilot page'], ['yelp.com', 'Yelp listing'],
  ['yelp.co.uk', 'Yelp listing'], ['houzz.co.uk', 'Houzz profile'], ['houzz.com', 'Houzz profile'],
  ['freeindex.co.uk', 'FreeIndex listing'], ['cylex-uk.co.uk', 'Cylex listing'], ['scoot.co.uk', 'Scoot listing'],
  ['192.com', '192.com listing'], ['hotfrog.co.uk', 'Hotfrog listing'], ['misterwhat.co.uk', 'MisterWhat listing'],
  ['nextdoor.co.uk', 'Nextdoor page'], ['nextdoor.com', 'Nextdoor page'], ['gumtree.com', 'Gumtree advert'],
  ['myjobquote.co.uk', 'MyJobQuote profile'], ['bookabuilderuk.com', 'Book a Builder profile'],
  ['thebestof.co.uk', 'thebestof listing'], ['mylocalservices.co.uk', 'My Local Services listing'],
  ['brownbook.net', 'Brownbook listing'], ['tuugo.co.uk', 'Tuugo listing'], ['opendi.co.uk', 'Opendi listing'],
  ['yalwa.co.uk', 'Yalwa listing'], ['businessmagnet.co.uk', 'Business Magnet listing'],
  ['which.co.uk', 'Which? Trusted Traders page'], ['fmb.org.uk', 'FMB listing'], ['trustmark.org.uk', 'TrustMark listing'],
  ['gassaferegister.co.uk', 'Gas Safe Register entry'], ['niceic.com', 'NICEIC listing'], ['napit.org.uk', 'NAPIT listing'],
  ['nfrc.co.uk', 'NFRC listing'], ['hetas.co.uk', 'HETAS listing'], ['buywithconfidence.gov.uk', 'Buy With Confidence listing'],
  ['tripadvisor.co.uk', 'Tripadvisor listing'], ['tripadvisor.com', 'Tripadvisor listing'],
  ['treatwell.co.uk', 'Treatwell page'], ['fresha.com', 'Fresha booking page'], ['booksy.com', 'Booksy booking page'],
  ['vagaro.com', 'Vagaro booking page'], ['phorest.com', 'Phorest booking page'], ['gettimely.com', 'Timely booking page'],
  ['setmore.com', 'Setmore booking page'], ['calendly.com', 'Calendly booking page'], ['squareup.com', 'Square booking page'],
  ['opentable.co.uk', 'OpenTable page'], ['opentable.com', 'OpenTable page'], ['just-eat.co.uk', 'Just Eat page'],
  ['deliveroo.co.uk', 'Deliveroo page'], ['ubereats.com', 'Uber Eats page'], ['booking.com', 'Booking.com page'],
  ['airbnb.co.uk', 'Airbnb page'], ['airbnb.com', 'Airbnb page'], ['etsy.com', 'Etsy shop'], ['ebay.co.uk', 'eBay shop'],
  ['amazon.co.uk', 'Amazon page'], ['depop.com', 'Depop shop'], ['vinted.co.uk', 'Vinted shop'],
  ['find-and-update.company-information.service.gov.uk', 'Companies House page'],
  ['g.page', 'Google listing'], ['goo.gl', 'Google listing'], ['maps.app.goo.gl', 'Google listing'],
  ['business.google.com', 'Google listing'], ['maps.google.com', 'Google listing'], ['maps.google.co.uk', 'Google listing'],
];

/**
 * A free address on a site builder or free host: the business does not own it.
 * Entries are [suffix, builder]. A match needs a subdomain in front of the
 * suffix, except for the hosts in FREE_BUILDER_PATHS.
 */
export const FREE_BUILDER_SUFFIXES = [
  ['wixsite.com', 'Wix'], ['wix.com', 'Wix'], ['editorx.io', 'Wix'], ['business.site', 'Google'],
  ['weebly.com', 'Weebly'], ['godaddysites.com', 'GoDaddy'], ['wordpress.com', 'WordPress.com'],
  ['home.blog', 'WordPress.com'], ['business.blog', 'WordPress.com'], ['square.site', 'Square'],
  ['squarespace.com', 'Squarespace'], ['webflow.io', 'Webflow'], ['jimdosite.com', 'Jimdo'], ['jimdofree.com', 'Jimdo'],
  ['jimdo.com', 'Jimdo'], ['webnode.co.uk', 'Webnode'], ['webnode.com', 'Webnode'], ['webnode.page', 'Webnode'],
  ['site123.me', 'SITE123'], ['strikingly.com', 'Strikingly'], ['mystrikingly.com', 'Strikingly'],
  ['yolasite.com', 'Yola'], ['blogspot.com', 'Blogger'], ['blogspot.co.uk', 'Blogger'], ['tumblr.com', 'Tumblr'],
  ['carrd.co', 'Carrd'], ['ueniweb.com', 'UENI'], ['myfreesites.net', 'MyFreeSites'], ['webs.com', 'Webs'],
  ['simplesite.com', 'SimpleSite'], ['000webhostapp.com', '000webhost'], ['myshopify.com', 'Shopify'],
  ['bigcartel.com', 'Big Cartel'], ['company.site', 'Ecwid'], ['zyrosite.com', 'Zyro'], ['hostingersite.com', 'Hostinger'],
  ['canva.site', 'Canva'], ['framer.website', 'Framer'], ['framer.app', 'Framer'], ['mydurable.com', 'Durable'],
  ['durable.co', 'Durable'], ['b12sites.com', 'B12'], ['webador.co.uk', 'Webador'], ['webador.com', 'Webador'],
  ['live-website.com', 'IONOS'], ['mozello.com', 'Mozello'], ['doodlekit.com', 'Doodlekit'], ['bravesites.com', 'Bravesites'],
  ['neocities.org', 'Neocities'], ['netlify.app', 'Netlify'], ['vercel.app', 'Vercel'], ['github.io', 'GitHub Pages'],
  ['pages.dev', 'Cloudflare Pages'], ['web.app', 'Firebase'], ['firebaseapp.com', 'Firebase'], ['glitch.me', 'Glitch'],
];

/** Builders that give out a path on their own host rather than a subdomain. */
export const FREE_BUILDER_PATHS = [['sites.google.com', 'Google Sites']];

const hostMatches = (host, domain) => host === domain || host.endsWith('.' + domain);

/**
 * Turn whatever a listing gives as "website" into a URL we can fetch, or null.
 * Listings often drop the scheme ("www.example.co.uk").
 */
export function normaliseUrl(raw) {
  let s = String(raw || '').trim();
  if (!s) return null;
  if (s.startsWith('//')) s = 'http:' + s;
  else if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) s = 'http://' + s;
  try {
    const u = new URL(s);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    if (!u.hostname.includes('.')) return null;
    return u.href;
  } catch {
    return null;
  }
}

/** Lower-case host without the "www." that carries no meaning. */
export function hostOf(url) {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return '';
  }
}

/**
 * The part of a host that identifies its owner ("shop.example.co.uk" ->
 * "example.co.uk"). A short list of two-part UK endings is enough here: it is
 * only used to tell "their own domain" from "someone else's".
 */
export function siteDomain(host) {
  const parts = String(host || '').toLowerCase().replace(/^www\./, '').split('.');
  if (parts.length <= 2) return parts.join('.');
  const twoPart = /^(co|org|ltd|plc|me|net|ac|gov|sch|nhs)\.uk$|^(com|co|net|org)\.[a-z]{2}$/;
  const tail2 = parts.slice(-2).join('.');
  return twoPart.test(tail2) ? parts.slice(-3).join('.') : tail2;
}

/**
 * Classify a listed website by its address alone, before anything is fetched.
 * Returns { kind, url, host, label }: kind is none | social | directory |
 * free-builder | site. "site" only means "worth loading": audit.mjs may still
 * find it dead.
 */
export function classifyUrl(raw) {
  const url = normaliseUrl(raw);
  if (!url) return { kind: 'none', url: null, host: '', label: null };
  const u = new URL(url);
  const host = u.hostname.toLowerCase().replace(/^www\./, '');

  for (const [h, builder] of FREE_BUILDER_PATHS) {
    if (hostMatches(host, h)) return { kind: 'free-builder', url, host, label: builder, suffix: h };
  }
  for (const [suffix, builder] of FREE_BUILDER_SUFFIXES) {
    // "www.wix.com" is the builder's own site, not a customer's free address.
    if (host.endsWith('.' + suffix)) return { kind: 'free-builder', url, host, label: builder, suffix };
  }
  for (const [h, label] of SOCIAL_HOSTS) {
    if (hostMatches(host, h)) return { kind: 'social', url, host, label };
  }
  for (const [h, label] of DIRECTORY_HOSTS) {
    if (hostMatches(host, h)) return { kind: 'directory', url, host, label };
  }
  // google.com is only a listing when the path is a maps or search link.
  if (/^google\.(com|co\.uk)$/.test(host) && /^\/(maps|search|localservices|url)\b/.test(u.pathname)) {
    return { kind: 'directory', url, host, label: 'Google listing' };
  }
  return { kind: 'site', url, host, label: null };
}

// ---------------------------------------------------------------------------
// 2. A page loaded, but is it a website?
// ---------------------------------------------------------------------------

// Each entry: [regex on the visible text or title, what the page is].
const PARKED = [
  [/\b(?:this )?(?:domain|web ?address|website)(?: name)? (?:is|may be|might be) (?:available )?for sale\b/i, 'for-sale'],
  [/\bbuy this domain\b|\bdomain(?: name)? for sale\b|\binquire about this domain\b|\bmake an offer on this domain\b/i, 'for-sale'],
  [/\b(?:domain|page|website) (?:is |has been )?parked\b|\bparked (?:free|domain|page)\b|\bparked by\b/i, 'parked'],
  [/\bthis domain(?: name)? (?:has|is) (?:recently )?(?:been )?(?:registered|reserved|expired|pending renewal)\b/i, 'parked'],
  [/\bdomain(?: name)? (?:has )?expired\b|\bexpired domain\b|\brenew (?:it|this domain|your domain) now\b/i, 'parked'],
  [/\b(?:registered|reserved|parked) (?:with|by|at|through|on behalf of)\b[^.\n]{0,40}\b(?:123[- ]?reg|fasthosts|godaddy|ionos|1&1|namesco|names\.co\.uk|lcn|heart internet|tsohost|easyspace|one\.com|krystal|namecheap|uk2|freeola|domainmonster)\b/i, 'parked'],
  [/\bfuture home of\b/i, 'parked'],
];

const DEFAULT_PAGE = [
  [/\bapache2? (?:ubuntu |debian |centos )?default page\b|\btest page for the (?:apache|nginx|http)\b/i, 'default-page'],
  [/\bwelcome to nginx\b|\bweb server'?s default page\b|\bdefault web ?site page\b|\bdefault (?:plesk|parallels|cpanel) page\b/i, 'default-page'],
  [/\bif you are the owner of this website, please contact your hosting provider\b/i, 'default-page'],
  [/\bthis (?:page )?is (?:the|a) (?:default|placeholder) (?:page|index|site|website)\b/i, 'default-page'],
  [/\bthere is no web ?site (?:configured |currently present )?at this address\b|\bno website is currently present at this address\b/i, 'default-page'],
  [/\bisn'?t connected to a website yet\b|\bsite not published\b|\bno such app\b|\bthere isn'?t a github pages site here\b/i, 'default-page'],
  [/\baccount (?:has been |is )?suspended\b|\bthis (?:site|website|account|domain) (?:has been|is) (?:suspended|disabled|deactivated)\b/i, 'suspended'],
  [/\bbandwidth limit exceeded\b|\bwebsite (?:has )?expired\b|\bthis (?:shop|store) is (?:currently )?unavailable\b/i, 'suspended'],
];

const HOLDING = [
  [/\b(?:web ?site|site|page) (?:is )?(?:coming|launching|opening|arriving) soon\b|\bcoming soon\b|\blaunching soon\b/i, 'holding'],
  [/\bunder construction\b|\b(?:site|website) (?:is )?(?:currently )?(?:being|undergoing) (?:re)?(?:built|designed|developed|constructed|updated)\b/i, 'holding'],
  [/\bdown for maintenance\b|\bmaintenance mode\b|\bwe(?:'ll| will) be back (?:soon|shortly|online)\b|\bnew (?:web)?site (?:is )?(?:on its way|coming)\b/i, 'holding'],
];

// Ad networks and marketplaces that only ever appear on parked domains.
const PARKING_MARKUP = /sedoparking|parkingcrew|bodis\.com|parklogic|dan\.com\/buy-domain|afternic\.com\/forsale|hugedomains\.com|domainmarket\.com|cashparking|\/cgi-sys\/defaultwebpage\.cgi/i;
const PARKING_HOSTS = ['sedo.com', 'dan.com', 'afternic.com', 'hugedomains.com', 'bodis.com', 'parkingcrew.net', 'domainmarket.com'];

const WHY_WORDS = {
  'for-sale': 'The address is up for sale rather than showing a website',
  parked: "The address shows the domain company's holding page, not a website",
  'default-page': "The address shows the web host's default page, not a website",
  suspended: 'The address shows a notice that the hosting has been suspended or has expired',
  holding: 'The address shows a holding page, not a finished website',
  blank: 'The address loads a blank page',
};

/**
 * Decide whether a page that answered 200 is really a website. Returns null
 * for a real site, or { why, evidence, reason }.
 *
 * Length limits stop a real site being written off for one stray phrase: a
 * holding page says very little, so "coming soon" only counts on a page with
 * almost nothing else on it.
 */
export function detectDeadPage({ title = '', text = '', html = '', finalUrl = '' } = {}) {
  const words = `${title}\n${text}`.replace(/\s+/g, ' ').trim();
  const len = text.replace(/\s+/g, ' ').trim().length;
  const host = hostOf(finalUrl);
  const found = (why, evidence) => ({ why, evidence, reason: evidence ? `${WHY_WORDS[why]} ("${evidence}")` : WHY_WORDS[why] });
  const snippet = (m) => m[0].replace(/\s+/g, ' ').trim().slice(0, 70);

  if (PARKING_HOSTS.some((h) => hostMatches(host, h)) || /^ww\d+\./.test(safeHostname(finalUrl))) return found('parked', null);
  if (PARKING_MARKUP.test(html) && len < 2500) return found('parked', null);
  if (/^\s*(?:index of \/|iis\d* ?windows|apache2? .*default page|welcome to nginx)/i.test(title)) return found('default-page', title.trim().slice(0, 70));
  if (/^\s*it works!?\s*$/i.test(text)) return found('default-page', 'It works!');
  if (len < 2500) {
    for (const [re, why] of [...PARKED, ...DEFAULT_PAGE]) {
      const m = words.match(re);
      if (m) return found(why, snippet(m));
    }
  }
  if (len < 700) {
    for (const [re, why] of HOLDING) {
      const m = words.match(re);
      if (m) return found(why, snippet(m));
    }
  }
  return null;
}

/** The hostname of a URL, or '' when it is not one. */
function safeHostname(url) {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return '';
  }
}

/**
 * Does this response look like a firewall or bot check rather than the site?
 * We audit from a data-centre address, so a refusal says nothing about what a
 * customer on a phone in the same town sees. Returns a short label or null.
 */
export function detectBotWall({ status = 0, headers = {}, title = '', text = '' } = {}) {
  const t = `${title}\n${text}`.slice(0, 4000);
  if (headers['cf-mitigated']) return 'Cloudflare challenge';
  if (/\bjust a moment\b|attention required|checking your browser|verif(?:y|ying) (?:that )?you are (?:a )?human|are you (?:a )?(?:human|robot)|enable javascript and cookies to continue|\bbot verification\b|one moment, please/i.test(t)) return 'browser check';
  if (/pardon our interruption|unusual traffic from your|access to this page has been denied|incapsula incident|imunify360|generated by wordfence|mod_security|request blocked|you have been blocked|website firewall|ddos protection by/i.test(t)) return 'bot filter';
  if ([401, 403, 406, 429].includes(status)) return `refusal (HTTP ${status})`;
  if (status === 503 && /cloudflare|sucuri|ddos/i.test(`${headers.server || ''} ${t}`)) return 'firewall (HTTP 503)';
  return null;
}

/**
 * Sort a curl failure message into the handful of cases the audit treats
 * differently. `kind` is dns | cert | tls | timeout | refused | reset |
 * proxy-denied | unreachable | other.
 */
export function classifyFetchError(message = '') {
  const m = String(message);
  if (/CONNECT tunnel failed, response (403|407)/i.test(m)) return { kind: 'proxy-denied', detail: 'the session network policy refused this host' };
  if (/Could not resolve host|ERR_NAME_NOT_RESOLVED/i.test(m)) return { kind: 'dns', detail: 'the address does not point anywhere' };
  if (/certificate has expired|ERR_CERT_DATE_INVALID/i.test(m)) return { kind: 'cert', detail: 'has expired' };
  if (/self[- ]signed|ERR_CERT_AUTHORITY_INVALID|unable to get local issuer/i.test(m)) return { kind: 'cert', detail: 'is not issued by a recognised authority' };
  if (/no alternative certificate subject name|does not match|ERR_CERT_COMMON_NAME_INVALID/i.test(m)) return { kind: 'cert', detail: 'belongs to a different address' };
  if (/SSL certificate problem|ERR_CERT_/i.test(m)) return { kind: 'cert', detail: 'is not valid' };
  if (/SSL|TLS|ERR_SSL_/i.test(m) && !/CONNECT tunnel/i.test(m)) return { kind: 'tls', detail: 'the secure connection could not be set up' };
  if (/timed out|Timeout|ERR_TIMED_OUT/i.test(m)) return { kind: 'timeout', detail: 'the server did not answer in time' };
  if (/Connection refused|Failed to connect|ERR_CONNECTION_REFUSED/i.test(m)) return { kind: 'refused', detail: 'the server refused the connection' };
  if (/Empty reply|Connection reset|Recv failure|ERR_CONNECTION_(RESET|CLOSED)|ERR_EMPTY_RESPONSE/i.test(m)) return { kind: 'reset', detail: 'the server dropped the connection' };
  // Through the session proxy a missing domain and a dead server look the same.
  if (/CONNECT tunnel failed|ERR_TUNNEL_CONNECTION_FAILED|upstream request failed/i.test(m)) return { kind: 'unreachable', detail: 'the server could not be reached' };
  return { kind: 'other', detail: m.replace(/\s+/g, ' ').slice(0, 120) };
}

// ---------------------------------------------------------------------------
// 3. Facts read off a page
// ---------------------------------------------------------------------------

/**
 * The newest year in a copyright line, or null. A range ("2009-2015") counts
 * as its last year, and the newest statement on the page wins, so a footer
 * that is kept up to date is never marked down.
 */
export function findCopyrightYear(text, nowYear = new Date().getFullYear()) {
  const t = String(text || '');
  const years = [];
  const keep = (y) => {
    const n = Number(y);
    if (n >= 1995 && n <= nowYear + 1) years.push(n);
  };
  const range = String.raw`((?:19|20)\d{2})(?:\s*(?:-|\u2013|\u2014|to|\/)\s*((?:19|20)\d{2}|\d{2}))?`;
  const patterns = [
    new RegExp(String.raw`(?:\u00a9|\(c\)|&copy;|\bcopyright\b)[^\n\d]{0,40}?` + range, 'gi'),
    new RegExp(range + String.raw`\s*(?:\u00a9|\(c\)|&copy;|\bcopyright\b)`, 'gi'),
    new RegExp(String.raw`\ball rights reserved\b[^\n\d]{0,20}` + range, 'gi'),
    new RegExp(range + String.raw`[^\n\d]{0,30}\ball rights reserved\b`, 'gi'),
  ];
  for (const re of patterns) {
    for (const m of t.matchAll(re)) {
      keep(m[1]);
      if (m[2]) keep(m[2].length === 2 ? m[1].slice(0, 2) + m[2] : m[2]);
    }
  }
  return years.length ? Math.max(...years) : null;
}

const EMAIL_RE = /[a-z0-9](?:[a-z0-9._%+-]{0,62}[a-z0-9])?@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}/gi;

// "logo@2x.png" looks like an address to a regex. These endings are files.
const FILE_ENDINGS = /\.(?:png|jpe?g|gif|webp|svg|avif|bmp|ico|css|js|json|woff2?|ttf|eot|pdf|mp4|webm|html?|php)$/i;

// Addresses that belong to a template, a site builder or a platform, never to the business.
const NOT_THEIRS = [
  'example.com', 'example.org', 'example.net', 'example.co.uk', 'domain.com', 'domain.co.uk', 'yourdomain.com',
  'yourdomain.co.uk', 'yoursite.com', 'yourwebsite.com', 'yourwebsite.co.uk', 'yourcompany.com', 'yourbusiness.com',
  'mysite.com', 'mydomain.com', 'mycompany.com', 'mywebsite.com', 'company.com', 'website.com', 'email.com',
  'emailaddress.com', 'test.com', 'sample.com', 'address.com', 'site.com', 'placeholder.com',
  'wix.com', 'wixpress.com', 'wixsite.com', 'squarespace.com', 'weebly.com', 'godaddy.com', 'secureserver.net',
  'wordpress.com', 'wordpress.org', 'automattic.com', 'jimdo.com', 'webnode.com', 'shopify.com', 'webflow.com',
  'ueni.com', 'vistaprint.com', 'ionos.co.uk', 'ionos.com', '1and1.co.uk', '123-reg.co.uk', 'fasthosts.co.uk',
  'sentry.io', 'google.com', 'gstatic.com', 'cloudflare.com', 'w3.org', 'schema.org', 'facebook.com', 'instagram.com',
  'twitter.com', 'yell.com', 'checkatrade.com', 'mybuilder.com', 'bark.com', 'thomsonlocal.com', 'trustatrader.com',
];
const PLACEHOLDER_LOCAL = /^(?:your|you|yourname|your[._-]?email|name|user(?:name)?|someone|example|sample|test|firstname|first[._-]?last|john[._-]?doe|jane[._-]?doe|email[._-]?address|x{3,}|abc)$/;
const ROBOT_LOCAL = /^(?:no[._-]?reply|do[._-]?not[._-]?reply|mailer-daemon|postmaster|hostmaster|webmaster|abuse)$/;

/** Mail services people use for a business without owning a domain. */
export const FREE_MAIL = /^(?:gmail|googlemail|hotmail|outlook|live|msn|yahoo|ymail|rocketmail|btinternet|btopenworld|icloud|me|mac|aol|sky|talktalk|virginmedia|ntlworld|blueyonder|tiscali|protonmail|proton|gmx|zoho|mail)\.(?:com|co\.uk|net|me|uk)$/;

/** Every address-shaped string in a text. Clean the result with cleanEmails(). */
export function extractEmails(text) {
  return String(text || '').match(EMAIL_RE) || [];
}

/** "mailto:Info@Example.co.uk?subject=Hi" -> "info@example.co.uk" (or null). */
function tidyEmail(raw) {
  let s = String(raw || '').trim().replace(/^mailto:/i, '').split('?')[0];
  try {
    s = decodeURIComponent(s);
  } catch {}
  s = s.trim().toLowerCase().replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, '');
  const m = s.match(EMAIL_RE);
  return m && m[0] === s ? s : null;
}

/** Whose address is it? own = on the site's domain, free = a free mail service, other = anyone else's. */
export function emailOwner(email, siteHost) {
  const domain = String(email).split('@')[1] || '';
  if (siteHost && siteDomain(domain) === siteDomain(siteHost)) return 'own';
  if (FREE_MAIL.test(domain)) return 'free';
  return 'other';
}

/**
 * Keep the addresses a customer could write to, best first: the site's own
 * domain, then free mail, then anything else (which may be the web designer's,
 * so rank.mjs never uses those on its own). Drops placeholders, file names and
 * addresses that belong to a builder or platform.
 */
export function cleanEmails(list, siteHost = '') {
  const seen = new Set();
  const out = [];
  for (const raw of list || []) {
    const e = tidyEmail(raw);
    if (!e || seen.has(e)) continue;
    seen.add(e);
    const [local, domain] = e.split('@');
    if (FILE_ENDINGS.test(e)) continue;
    if (PLACEHOLDER_LOCAL.test(local) || ROBOT_LOCAL.test(local)) continue;
    if (NOT_THEIRS.some((d) => hostMatches(domain, d))) continue;
    out.push(e);
  }
  const rank = { own: 0, free: 1, other: 2 };
  return out.sort((a, b) => rank[emailOwner(a, siteHost)] - rank[emailOwner(b, siteHost)]);
}

/** The first address that is clearly the business's own, or null. */
export function pickContactEmail(emails, siteHost = '') {
  return (emails || []).find((e) => emailOwner(e, siteHost) !== 'other') || null;
}

// A UK number as people type it: 0 or +44 first, then 9 or 10 more digits with
// spaces, dots, dashes or brackets between them.
const PHONE_RE = /(?<![\d+])(?:\+44[\s().-]*(?:\(0\)[\s().-]*)?|0044[\s().-]*|\(?0)\d(?:[\s().-]{0,3}\d){8,9}(?!\d)/g;

/** UK phone numbers in a text (and in tel: links), as ukPhone() objects, deduped. */
export function extractPhones(text, telLinks = []) {
  const found = [];
  const seen = new Set();
  const add = (raw) => {
    const p = ukPhone(String(raw).replace(/^tel:/i, ''));
    if (!p || seen.has(p.e164)) return;
    // 01, 02, 03, 07 and 08 are the ranges a business publishes.
    if (!/^\+44(?:1|2|3|7|8)/.test(p.e164)) return;
    if (/^\+44(\d)\1+$/.test(p.e164)) return;
    seen.add(p.e164);
    found.push(p);
  };
  for (const t of telLinks) add(t);
  for (const m of String(text || '').matchAll(PHONE_RE)) add(m[0]);
  return found;
}

// [network, regex a profile URL must match]. Share buttons and the platforms'
// own pages are not the business's profile.
const SOCIAL_PROFILES = [
  ['facebook', /^https?:\/\/(?:[a-z-]+\.)?facebook\.com\/(?!sharer|share\.php|share\/|dialog\/|plugins\/|tr\?|login|policies|help|privacy|l\.php|hashtag\/|watch\/?$|groups\/?$)[^?#\s]{2,}/i],
  ['instagram', /^https?:\/\/(?:www\.)?instagram\.com\/(?!p\/|reel\/|explore\/|accounts\/|share)[a-z0-9._]{2,}\/?/i],
  ['twitter', /^https?:\/\/(?:www\.|mobile\.)?(?:twitter|x)\.com\/(?!intent\/|share|home|hashtag\/|search)[a-z0-9_]{2,}\/?$/i],
  ['linkedin', /^https?:\/\/(?:[a-z]+\.)?linkedin\.com\/(?:company|in)\/[^?#\s]{2,}/i],
  ['youtube', /^https?:\/\/(?:www\.)?youtube\.com\/(?:channel\/|user\/|c\/|@)[^?#\s]{2,}/i],
  ['tiktok', /^https?:\/\/(?:www\.)?tiktok\.com\/@[^?#\s]{2,}/i],
  ['pinterest', /^https?:\/\/(?:[a-z]+\.)?pinterest\.(?:com|co\.uk)\/(?!pin\/)[^?#\s]{2,}/i],
  ['whatsapp', /^https?:\/\/(?:wa\.me\/\d{8,}|api\.whatsapp\.com\/send\?phone=\d{8,})/i],
];
const BUILDER_SOCIAL = /\/(?:wix|squarespace|weebly|godaddy|wordpress|shopify|webflow|jimdo|yell|checkatrade)(?:[/?#]|$)/i;

/** The first profile link per network, from a list of hrefs. */
export function pickSocials(hrefs) {
  const out = {};
  for (const href of hrefs || []) {
    const h = String(href).trim();
    if (BUILDER_SOCIAL.test(h)) continue;
    for (const [name, re] of SOCIAL_PROFILES) {
      if (!out[name] && re.test(h)) out[name] = h.split('#')[0];
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// 4. The worn rubric
// ---------------------------------------------------------------------------
//
// worn runs from 0 (nothing wrong that we can measure) to 100 (unusable). It
// answers one question: would the owner of this site look at a rebuilt one and
// see the difference straight away? Every point comes from something that was
// measured on the day, so each one can be said to the owner as a plain fact.
//
// Faults sit in groups. A group has a cap, so three symptoms of one cause (a
// page with no viewport meta also has tiny text and tiny links) do not count
// three times. The groups are added and the total is capped at 100.
//
//   group      cap  fault                                             points
//   phone       45  no viewport meta (desktop page shrunk to fit)        40
//                   viewport fixed to a desktop width                    36
//                   page wider than the screen: 200px or more            30
//                                               60 to 199px              22
//                                               20 to 59px               12
//                   body text under 12px on a phone (under 10px)       5 (7)
//                   8 or more tap targets under 24px (20 or more)      3 (5)
//   security    30  the listed https address shows a certificate warning 30
//                   no working https at all                              18
//                   https exists but the site does not switch to it       8
//                   http pictures or scripts on an https page             5
//   stale       22  copyright year 4 years old: 8, +2 a year, up to      16
//                   Last-Modified 3 years old: 3, 6 years or more: 5
//   tech        24  frames or Flash                                      15
//                   tables used for layout                               12
//                   a discontinued page editor (FrontPage, WebPlus ...)   8
//                   WordPress before 5.0, Joomla before 3: 8; WP 5.x: 4
//                   font, center, marquee tags: 4, 6 with marquee,
//                     8 when there are ten or more of them
//                   jQuery 1.x: 5, jQuery 2.x: 3
//                   no doctype or an HTML 4 one                           3
//   broken      16  pictures that do not load: 1: 4, 2 or 3: 7, more: 10
//                   "under construction" on a live page                   5
//                   lorem ipsum left in                                   5
//   slow        12  load over 6s: 5, over 10s: 9, never finished: 9
//                   page over 5MB                                         4
//   contact     12  the phone number is not a tap-to-call link            6
//                   no enquiry form and no email link                     6
//
// The order is the lead's: not usable on a phone weighs most, then no https,
// then an old copyright year, then old technology, and so on down.
//
// FINE_BELOW: under 35 the site is doing its job and we leave the owner alone.
// One phone fault alone clears 35. Otherwise it takes two or three separate
// faults, for example http only (18) with a footer from seven years ago (14)
// and a number that cannot be tapped (6).

export const FINE_BELOW = 35;

const GROUP_CAPS = { phone: 45, security: 30, stale: 22, tech: 24, broken: 16, slow: 12, contact: 12 };

const JQUERY_YEARS = { '1.2': 2007, '1.3': 2009, '1.4': 2010, '1.5': 2011, '1.6': 2011, '1.7': 2011, '1.8': 2012, '1.9': 2013, '1.10': 2013, '1.11': 2014, '1.12': 2016 };

/** Editors nobody has been able to buy or update for years: a site made in one has not been rebuilt since. */
const DEAD_EDITORS = /frontpage|microsoft word|microsoft publisher|serif webplus|webplus|iweb|golive|netobjects|namo webeditor|kompozer|\bnvu\b|adobe muse|yahoo sitebuilder|mr ?site|moonfruit|web ?easy|coffeecup visual|adobe pagemill|claris home page|hotdog|homesite/i;

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

/** "2017-03-02" -> "March 2017". */
function monthYear(iso) {
  const [y, m] = String(iso).split('-').map(Number);
  return MONTHS[m - 1] ? `${MONTHS[m - 1]} ${y}` : String(y);
}

/** "2026-12-23" -> "23 December 2026". */
export function longDate(iso) {
  const [y, m, d] = String(iso).split('-').map(Number);
  return MONTHS[m - 1] ? `${d} ${MONTHS[m - 1]} ${y}` : String(iso);
}

/** Whole years between two YYYY-MM-DD dates. */
function yearsBetween(fromIso, toIso) {
  const a = new Date(fromIso + 'T00:00:00Z');
  const b = new Date(toIso + 'T00:00:00Z');
  return (b - a) / (365.25 * 24 * 3600 * 1000);
}

/** Does the viewport meta let the page fit the screen it is on? */
export function viewportAdapts(content) {
  if (content === null || content === undefined) return false;
  const c = String(content).toLowerCase();
  if (/width\s*=\s*device-width/.test(c)) return true;
  // A bare initial-scale=1 also gives a device-width layout.
  return /initial-scale\s*=\s*1(?:\.0+)?\b/.test(c) && !/width\s*=\s*\d/.test(c);
}

/**
 * The faults, in rubric order. Each rule looks at the measured audit and
 * returns null or { points, reason }. Reasons are written for the owner:
 * what we saw, in plain words, with the number that proves it.
 */
const RULES = [
  {
    id: 'no-viewport', group: 'phone',
    test(a) {
      const m = a.mobile || {};
      if (m.viewport_meta !== false) return null;
      const w = m.layout_width || 980;
      const fixed = m.viewport_content && /width\s*=\s*\d/.test(m.viewport_content);
      return fixed
        ? { points: 36, reason: `Not built for phones: the page is fixed at ${w}px wide, so on a 390px screen it shows shrunk` }
        : { points: 40, reason: `Not built for phones: the page is ${w}px wide on a 390px screen` };
    },
  },
  {
    id: 'overflow', group: 'phone',
    test(a) {
      const m = a.mobile || {};
      // With no viewport meta the whole page is too wide: that is the rule above.
      if (m.viewport_meta === false || !(m.overflow_px >= 20)) return null;
      const points = m.overflow_px >= 200 ? 30 : m.overflow_px >= 60 ? 22 : 12;
      return { points, reason: `On a phone the page is ${m.overflow_px}px wider than the screen, so it slides sideways` };
    },
  },
  {
    id: 'tiny-text', group: 'phone',
    test(a) {
      const m = a.mobile || {};
      if (m.viewport_meta === false || !(m.min_font_px > 0) || m.min_font_px >= 12) return null;
      return { points: m.min_font_px < 10 ? 7 : 5, reason: `Text shows at about ${Math.round(m.min_font_px)}px on a phone, too small to read comfortably` };
    },
  },
  {
    id: 'tap-targets', group: 'phone',
    test(a) {
      const m = a.mobile || {};
      if (m.viewport_meta === false || !(m.small_tap_targets >= 8)) return null;
      return { points: m.small_tap_targets >= 20 ? 5 : 3, reason: `${m.small_tap_targets} links and buttons are too small to tap accurately on a phone` };
    },
  },
  {
    id: 'https', group: 'security',
    test(a) {
      const s = a.signals || {};
      if (s.cert_error) return { points: 30, reason: `The secure (https) address shows a browser security warning: its certificate ${s.cert_error}` };
      if (a.https !== false) return null;
      if (s.https_available) return { points: 8, reason: 'The site does not move visitors to its secure (https) address by itself' };
      return { points: 18, reason: 'No padlock: the site only loads over http, so browsers mark it "Not secure"' };
    },
  },
  {
    id: 'mixed-content', group: 'security',
    test(a) {
      return a.mixed_content ? { points: 5, reason: 'Some pictures or scripts are still linked over http, which browsers block or have to rewrite' } : null;
    },
  },
  {
    id: 'copyright-year', group: 'stale',
    test(a, { year }) {
      if (!a.copyright_year) return null;
      const age = year - a.copyright_year;
      if (age < 4) return null;
      return { points: Math.min(16, 8 + (age - 4) * 2), reason: `The footer still says ${a.copyright_year}` };
    },
  },
  {
    id: 'last-modified', group: 'stale',
    test(a, { today }) {
      if (!a.last_modified) return null;
      const age = yearsBetween(a.last_modified, today);
      if (age < 3) return null;
      return { points: age >= 6 ? 5 : 3, reason: `The home page file was last changed in ${monthYear(a.last_modified)}` };
    },
  },
  {
    id: 'frames', group: 'tech',
    test(a) {
      return a.tech?.frames ? { points: 15, reason: 'The page is built from frames, which phones and search engines handle badly' } : null;
    },
  },
  {
    id: 'flash', group: 'tech',
    test(a) {
      return a.tech?.flash ? { points: 15, reason: 'Part of the page needs Flash, which browsers no longer play' } : null;
    },
  },
  {
    id: 'table-layout', group: 'tech',
    test(a) {
      return a.tech?.table_layout ? { points: 12, reason: 'The page is laid out with tables, the way sites were built before smartphones' } : null;
    },
  },
  {
    id: 'generator', group: 'tech',
    test(a) {
      const g = a.tech?.generator;
      if (!g) return null;
      if (DEAD_EDITORS.test(g)) return { points: 8, reason: `Made with ${g.slice(0, 40)}, a page editor that is no longer made` };
      const wp = g.match(/wordpress\s+(\d+)\.(\d+)/i);
      if (wp && Number(wp[1]) < 5) return { points: 8, reason: `Runs on WordPress ${wp[1]}.${wp[2]}, a version that is several years out of date` };
      if (wp && Number(wp[1]) === 5) return { points: 4, reason: `Runs on WordPress ${wp[1]}.${wp[2]}, which is behind on updates` };
      const joomla = g.match(/joomla!?\s+(\d+)\.(\d+)/i);
      if (joomla && Number(joomla[1]) < 3) return { points: 8, reason: `Runs on Joomla ${joomla[1]}.${joomla[2]}, a version that is several years out of date` };
      return null;
    },
  },
  {
    id: 'old-tags', group: 'tech',
    test(a) {
      const t = a.tech?.old_tags;
      if (!t) return null;
      const names = ['font', 'center', 'marquee', 'blink'].filter((k) => t[k] > 0);
      const total = names.reduce((n, k) => n + t[k], 0);
      if (!total) return null;
      const points = total >= 10 ? 8 : t.marquee || t.blink ? 6 : 4;
      return { points, reason: `The page code uses ${names.join(', ')} tags, which date it to an older way of building sites` };
    },
  },
  {
    id: 'jquery', group: 'tech',
    test(a) {
      const v = a.tech?.jquery;
      const m = v && String(v).match(/^(\d+)\.(\d+)/);
      if (!m || Number(m[1]) > 2) return null;
      const yr = JQUERY_YEARS[`${m[1]}.${m[2]}`];
      const when = yr ? `a ${yr} version of jQuery (${v})` : `an old version of jQuery (${v})`;
      return { points: m[1] === '1' ? 5 : 3, reason: `Its menus and sliders run on ${when}` };
    },
  },
  {
    id: 'doctype', group: 'tech',
    test(a) {
      const d = a.tech?.doctype;
      if (d === undefined || d === 'html5') return null;
      return { points: 3, reason: d === null ? 'The page has no doctype, so browsers fall back to a compatibility mode' : 'The page declares an HTML 4 era doctype' };
    },
  },
  {
    id: 'broken-images', group: 'broken',
    test(a) {
      const n = a.broken_images || 0;
      if (!n) return null;
      return { points: n >= 4 ? 10 : n >= 2 ? 7 : 4, reason: `${plural(n, 'picture')} on the home page ${n === 1 ? 'does' : 'do'} not load` };
    },
  },
  {
    id: 'under-construction', group: 'broken',
    test(a) {
      const p = a.signals?.under_construction;
      return p ? { points: 5, reason: `Part of the site still says "${p}"` } : null;
    },
  },
  {
    id: 'lorem-ipsum', group: 'broken',
    test(a) {
      return a.signals?.lorem_ipsum ? { points: 5, reason: 'Placeholder text ("lorem ipsum") is still showing' } : null;
    },
  },
  {
    id: 'slow', group: 'slow',
    test(a) {
      const secs = Math.round((a.load_ms || 0) / 1000);
      if (a.signals?.load_timeout) return { points: 9, reason: `The home page had not finished loading after ${secs} seconds` };
      if (!(a.load_ms > 6000)) return null;
      return { points: a.load_ms > 10000 ? 9 : 5, reason: `The home page took ${secs} seconds to load when we tested it` };
    },
  },
  {
    id: 'heavy', group: 'slow',
    test(a) {
      if (!(a.bytes > 5_000_000)) return null;
      return { points: 4, reason: `The home page weighs ${(a.bytes / 1e6).toFixed(1)}MB, a lot for a phone on mobile data` };
    },
  },
  {
    id: 'tap-to-call', group: 'contact',
    test(a) {
      const s = a.signals || {};
      if (s.tel_link !== false) return null;
      return (a.phones || []).length
        ? { points: 6, reason: 'The phone number is plain text, not a tap-to-call link' }
        : { points: 6, reason: 'There is no phone number on the page that a visitor can tap or copy' };
    },
  },
  {
    id: 'no-enquiry', group: 'contact',
    test(a) {
      const s = a.signals || {};
      // contact_page null means there is a contact page we could not read: say nothing rather than guess.
      if (a.has_form !== false || s.mailto !== false || (a.emails || []).length || s.contact_page === null) return null;
      return (a.phones || []).length
        ? { points: 6, reason: 'There is no enquiry form and no email address, so the only way to get in touch is to ring' }
        : { points: 6, reason: 'There is no enquiry form, email address or phone number on the site' };
    },
  },
];

/**
 * Score a measured audit. Returns { worn, reasons, parts }:
 * reasons are the owner-facing sentences, heaviest fault first; parts maps
 * each rule that fired to its points (before group caps) for anyone tuning.
 */
export function scoreWorn(audit, { today = new Date().toISOString().slice(0, 10) } = {}) {
  const ctx = { today, year: Number(today.slice(0, 4)) };
  const hits = [];
  for (const rule of RULES) {
    const hit = rule.test(audit, ctx);
    if (hit) hits.push({ id: rule.id, group: rule.group, ...hit });
  }
  const groups = {};
  for (const h of hits) groups[h.group] = (groups[h.group] || 0) + h.points;
  let worn = 0;
  for (const [g, pts] of Object.entries(groups)) worn += Math.min(pts, GROUP_CAPS[g]);
  hits.sort((a, b) => b.points - a.points);
  return {
    worn: Math.min(100, Math.round(worn)),
    reasons: hits.map((h) => h.reason),
    parts: Object.fromEntries(hits.map((h) => [h.id, h.points])),
  };
}

/** The one-line reason for a web presence that is not a site of their own. */
export function kindReason(kind, { label = null, host = '' } = {}) {
  if (kind === 'none') return 'No website on their listing';
  if (kind === 'social') return `The only web address on their listing is a ${label || 'social media page'}`;
  if (kind === 'directory') return `Their listing links to a ${label || 'directory page'}, not a website of their own`;
  if (kind === 'free-builder') return `The site sits on a free ${label || 'site builder'} address (${host}) rather than a domain of their own`;
  return '';
}
