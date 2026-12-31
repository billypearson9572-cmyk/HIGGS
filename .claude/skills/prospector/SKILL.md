---
name: prospector
description: Voltara Digital's client-getting system. Finds UK trades with a worn-out website for free, emails 300 a day through Instantly offering a new site, and when one replies yes it captures their brand, designs and builds a site from it, publishes it at voltaradigital.com/<business> and replies with the link. Use when Billy says "run the prospector", "find me leads", "build a site for <business>", "run today's batch", "check the replies", asks for a preview to be taken down, or wants a claimed site handed over.
---

# Voltara Prospector

Worn-out trade websites in, growth-plan clients out.

```
find (free, no AI)         batch.mjs     Google Maps + Thomson Local, 28 trades x ~190 UK towns
  -> email (Instantly)     300 a day, templates Billy approved once
     -> they reply "yes"   the only point where AI is spent
        -> brand.mjs       their logo, colours, lettering, photos and words, off their current site
        -> design          one site, designed for that business (references/build.md)
        -> build / try / check / publish
        -> reply           "here it is: voltaradigital.com/<business>"
           -> they claim   growth plan, £300 a month (references/offer.md)
```

## Rules that do not bend

1. **Only approved wording is sent.** The opener, the follow-ups and the "here
   is your site" reply are in `references/outreach.md`. Billy approved them
   once; they go out with the business's details filled in and nothing else
   changed. Any reply that is not one of those templates (a question, a
   complaint, a price query) is drafted and left for Billy. Never improvise a
   send.
2. **Nothing is invented about a real business.** Every fact, number, review
   and photograph on a site was captured from that business by `brand.mjs`.
   `check.mjs` enforces it and a site that fails is not published.
3. **Every preview is labelled and removable.** Concept banner first, kept out
   of search engines, a take-down link on the page. "No", "stop", "remove" or
   "unsubscribe" in any reply: take the preview down, add them to
   `state/do-not-contact.txt` and Instantly's blocklist, the same hour.
4. **No templates.** Each site is designed from its brand (`references/design.md`,
   `references/type.md`). Two sites should not look related.
5. **No lead data in this repository.** It is public. Leads, captures and built
   sites live under `$PROSPECTOR_WORK` and in the private previews repository.

## Setting up a session

```
export PROSPECTOR_WORK=/tmp/voltara-prospector        # scratch space
export PROSPECTOR_PREVIEWS=<checkout of the private voltara-previews repo>
export PROSPECTOR_STATE=$PROSPECTOR_PREVIEWS/state    # rotation, seen list, do-not-contact, tracker
cd .claude/skills/prospector
```

One-time setup of the previews repository and Vercel is in `references/hosting.md`.

## Job 1: the daily batch (no AI needed to find leads)

```
node scripts/batch.mjs --target 300 --searches 30 --lookups 150   # writes runs/<date>/leads.json, leads.csv, instantly.json, sms.csv, later.json
```

Then load `runs/<date>/instantly.json` into the campaign named in
`config.json` (`outreach.campaignName`) with Instantly's bulk add, skipping
duplicates, and commit the state folder. Report the counts from the script's
last line.

Two kinds of lead are kept: a worn website with an email printed on it (these
are emailed), and no website on the Google listing (phone only: they go in the
spreadsheet for a text or a call). Every lead carries its Google rating and
review count where Google showed them, and an `opening` line built from fixed
phrases about what was actually seen (references/outreach.md lists them).
`leads.csv` is the spreadsheet: business, old website, new website, rating,
reviews, what we noticed, the opening line, status. Each run also appends to
`$PROSPECTOR_STATE/leads.csv`, the running sheet. `later.json` holds the rest
(site refused the visit, or no email on it).

Honest numbers (measured 24 December 2026, six searches): 529 businesses
found in under four minutes; 192 had no website, 113 websites refused a plain
fetch from a cloud address, 77 printed no email, 93 had an email but a site in
reasonable shape, 8 had an email and a worn site. So a worn-site-only batch
gives roughly one or two leads a search. `--min-worn 0` takes every business
with a published email (about 17 a search). The threshold is Billy's call.

A second run the same day (eight searches, 5.1 minutes): 707 found, 7 worn-site
email leads, 74 no-website leads with a phone number (66 of the 81 with a Google
rating). Google showed its "unusual traffic" page on the eighth search; the
script stopped using it and carried on with Thomson Local. So from one cloud
address, expect about eight Google searches a run before it objects, and
roughly nine no-website leads for every worn-site lead.

A third run (29 December 2026, thirty searches, 13.8 minutes, then 150 email
lookups): 1,801 businesses found and Google did not object once. 21 worn-site
email leads, 192 no-website leads, 9 of those with an email found elsewhere,
144 mobile numbers. So one run of thirty searches clears 100 qualified leads a
day, about one in eight of them reachable by email and the rest by text or a
call. The daily job runs `--searches 30 --lookups 150`.

Do not push past that. On 30 December 2026 a second run of ninety searches
followed the morning's thirty (120 in the day, 3,500 businesses, 44 more
worn-site email leads). Google did not object that day, but it showed its
"unusual traffic" page on the first search the next morning, and Thomson Local
refused after six. The batch now ends the run when every source has stopped,
so the towns and trades it did not search are not used up; run it again once
Google's six-hour rest is over.

The first real sends (29 December 2026): 32 openers, 2 bounced. Both bounced
addresses were on domains that still take mail, so the
batch's free mail-server check (it drops an address whose domain has no mail
server) would not have caught them. Expect a few bounces in a hundred.

## Job 2: replies (the only job that spends AI)

Every hour in sending hours: read unread replies in Instantly, and for each:

| The reply | What to do |
|---|---|
| yes, send it, go on then, ok, sure, interested | Build and send (below) |
| no, not interested, stop, remove, unsubscribe | Rule 3. No reply |
| out of office, auto-reply | Nothing |
| anything else | Draft an answer, leave it for Billy, mark the thread |

Build and send, for a "yes":

```
node scripts/brand.mjs --url <their website> --slug <slug>     # capture (worn website)
node scripts/place.mjs --maps-url <listing> --slug <slug>      # capture (no website: from the Google listing)
# design the site: read references/build.md, then write leads/<slug>/design/
node scripts/build.mjs <slug>
node scripts/shoot.mjs <slug>      # then LOOK at the screenshots, fix, rebuild
node scripts/try.mjs <slug>        # presses the menu, form, call links, slider, pay button
node scripts/check.mjs <slug>      # honest, labelled, not generated-looking
node scripts/publish.mjs <slug> --push
```

When Vercel has deployed (about a minute; fetch the URL and expect 200), reply
in the same thread with the "here is your site" template and the link. If any
step fails twice, stop, leave the thread unanswered and tell Billy which
business and why. A late site is better than a wrong one.

## Other requests

- **"Build one for <business>"**: the build-and-send steps without the reply.
- **"Take <business> down"**: `node scripts/publish.mjs <slug> --remove --push`.
- **"They want it" (claim)**: `node scripts/build.mjs <slug> --live` writes the
  handover version with every Voltara layer removed. The source is in the
  previews repository under `leads/<slug>/`. Stripe: put their payment link in
  `site.json` under `data.pay.links` and every pay button works.
- **Look at a site locally**: `node scripts/serve.mjs`, then `localhost:4173/<slug>`.

## Files

| | |
|---|---|
| `scripts/batch.mjs` | the day's leads |
| `scripts/audit.mjs` | a fuller look at one website, in a browser, with screenshots |
| `scripts/brand.mjs` | capture a business's brand and content |
| `scripts/place.mjs` | capture a business with no website from its Google listing |
| `scripts/lib/emails.mjs` | find a published email for a no-website business (used by the batch) |
| `scripts/bundle.mjs` | one built site as a single file that opens anywhere, for showing Billy |
| `scripts/build.mjs` | design files -> hosted folder (fonts, colours, pictures, banner) |
| `scripts/shoot.mjs`, `try.mjs`, `check.mjs` | look, press, gate |
| `scripts/publish.mjs` | into the previews repository; `--remove` to take down |
| `kit/` | shared behaviour and base styles every site gets |
| `hosting/` | Voltara's banner and claim panel, `vercel.json`, the 404 page |
| `references/` | `build.md` (how to design one), `design.md`, `type.md`, `outreach.md`, `hosting.md`, `offer.md` |
