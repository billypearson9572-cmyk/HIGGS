# Finding and qualifying leads

## Who we want

Owner-run local service businesses that already have customers and a
reputation, and are losing new ones online. Trades, home services, health and
beauty, independent food, local professional services. Real reviews plus a weak
web presence is the sweet spot: the business is clearly good, and the gap is
clearly fixable.

Skip: chains and franchises, anyone with a recently built decent site, anyone
whose listing looks closed or dormant, regulated sectors where site claims carry
legal weight (solicitors, financial advice, medical clinics) unless Billy asks,
and anything already in the tracker.

## Pulling candidates

Use whichever of these the session has, in this order.

1. **Instantly local business search** (free to search).
   `local_business_places` to resolve the town, `local_business_ai_filters` for
   the category, then `local_business_search`. Use `max_locations: 1` to drop
   chains and `min_reviews` around 5 so the business is real. The search returns
   a small sample and a total; run it per category and per nearby town to widen.
   **Do not call `local_business_convert`**, and do not create leads, lists or
   campaigns in Instantly. Those spend credits or start outreach, and both are
   Billy's call.
2. **Web search.** Queries like `<trade> <town>`, `<trade> near <town>
   facebook`, `<trade> <town> checkatrade`, `<trade> <town> yell`. Directory and
   Facebook-only results are the signal: a business whose top result is a
   directory page usually has no site of its own.

Aim for 20 to 30 candidates to qualify down to the batch size.

## Qualifying: actually look

For each candidate, find out what a customer finds. Search the exact business
name and town, and if a website exists, fetch it.

| What you find | Verdict |
|---|---|
| No website. Only a maps listing, Facebook page or directory entry | Strong lead |
| Domain is dead, parked, expired certificate, or "site coming soon" | Strong lead |
| Site exists but is not usable on a phone (fixed width, tiny text, Flash-era) | Strong lead |
| Site is a free-builder page with the builder's branding and one paragraph | Good lead |
| Site works but has no way to enquire, or the phone number is an image | Good lead |
| Site is visibly years stale (dead offers, old copyright year, broken images) | Fair lead |
| Site is modern, fast and has a clear enquiry route | Not a lead. Drop it |

Check mobile for real: load the site in Chromium with a 390px viewport and
screenshot it. Don't guess from the HTML.

Write down, per lead, exactly what you saw and where. That sentence becomes the
"why they need this" line in the report and the hook of the pitch, so it has to
be true and specific: "your Facebook page is the only thing that comes up, and
it hasn't been posted on since March" beats "your online presence could be
stronger".

## What to collect (public sources only)

- Business name exactly as they write it
- Trade and the services they actually list
- Town and the areas they say they cover
- Phone number as publicly listed
- Opening hours, if listed
- Review rating and count, with the source and the date you read it
- Public business email, if one is published
- Legal form if you can tell: Ltd / LLP / sole trader / partnership / unknown.
  A "Ltd" in the name or a Companies House hit settles it; otherwise `unknown`
- The URL of every source

Never collect personal mobile numbers from personal profiles, home addresses
that are not published as the business address, or anything about the owner as
a private person.

## Scoring (0 to 10)

| Signal | Points |
|---|---|
| No working website at all | 4 |
| Website exists but fails on a phone or has no enquiry route | 3 |
| 20+ reviews at 4.3 or above (proven business, worth winning) | 2 |
| 5 to 19 reviews at 4.0 or above | 1 |
| Trade where one job is worth £300+ (the plan pays for itself in one job) | 2 |
| Clear lawful contact route (see below) | 1 |
| Listing active in the last 6 months | 1 |

Rank by score, break ties by review count. Build the top of the list.

## Contact routes and UK marketing rules

This is a working rule of thumb, not legal advice. Billy decides.

- **Limited companies and LLPs**: cold email to a business address is allowed
  under PECR, as long as the email says who it is from and gives a simple way to
  opt out. Email is the default route.
- **Sole traders and ordinary partnerships** count as individuals under PECR.
  Unsolicited marketing email or text to them needs consent we don't have. For
  these, do not create an email draft. Write the call opener and a short
  letter/drop-in note instead, and flag it in the report so Billy chooses.
- **Unknown legal form**: treat as sole trader.
- **Phone**: live calls to a published business number are allowed unless the
  number is on the TPS/CTPS. We cannot check that from here, so say so in the
  report.
- Any reply that says no, stop or remove me: mark `do-not-contact` in the
  tracker immediately and take the preview down.
- Outside the UK the rules differ. If Billy prospects another country, say that
  these notes do not cover it.
