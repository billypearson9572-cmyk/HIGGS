# Outreach

Channel today: email through Instantly (ten sending accounts, 30 a day each,
300 a day). The lead rows carry a phone number as well, so a text-message
channel (GoHighLevel) can be added later without changing the finder.

## Status of the wording

**DRAFT. Not approved. Nothing below may be sent until Billy has approved it.**
When he approves, change this line to "Approved by Billy on <date>" and do not
edit the templates afterwards without asking him again.

Variables: `{{companyName}}`, `{{opening}}`, `{{town}}`, `{{trade}}`, `{{rating}}`,
`{{reviews}}`, `{{previewUrl}}` (custom variables set by `batch.mjs` in `instantly.json`).

## The opening line

`{{opening}}` is written by `batch.mjs` for each business from what was read on
the day: the rating and review count on their Google listing, and what is wrong
with their website. It is assembled from fixed phrases only, so the approved
wording is all that is ever sent:

| What was measured | What the email says |
|---|---|
| rating 4.0 or more with 3 or more reviews | "<name> has <rating> stars from <n> Google reviews, but the website ..." |
| no rating, or a low one | "I had a look at the <name> website. It ..." |
| the page has no phone layout | "isn't built for phones" |
| copyright year four or more years old | "still shows a <year> copyright date" |
| home page file unchanged for four or more years | "has a home page that hasn't changed since <year>" |
| the site ends on http, not https | 'shows as "not secure" in the browser' |
| a free site-builder address | "is on a free site-builder address rather than your own domain" |
| tables, 2000s markup, Flash, an old builder | "runs on very old code" |
| no website on the Google listing | "..., and no website on the Google listing for people to click through to." |

At most two faults are named. A rating is never mentioned unless Google showed it.

## Template 1: the opener (day 0)

Subject: `{{companyName}} website`

```
Hi,

{{opening}}

I've made a new website for {{companyName}}, built around your own logo, colours and photos.

Reply "yes" and I'll send you the link. Nothing to pay to look at it.

Billy Pearson
Voltara Digital, voltaradigital.com

Not for you? Reply "no thanks" and I won't email again.
```

A note on this wording, once: the site is built when they reply, not before,
so "I've made" is not yet true when the email is sent. Billy chose this
wording. An opener that is true at the moment of sending, if he prefers it:

```
{{opening}}

I'd like to show you a new website for {{companyName}}, built around your own logo, colours and photos.

Reply "yes" and you'll have the link within the hour. Nothing to pay to look at it.
```

## Two kinds of lead

- **Worn website, email printed on it.** These are the ones the campaign emails.
- **No website on their Google listing.** A Google listing never shows an email
  (the one attached to it is the owner's login). `lib/emails.mjs` looks for one
  printed elsewhere, such as a Facebook page or a trade-body listing, and
  accepts it only when it sits beside the business's own phone number or has
  the business's name in the address. Those are emailed like any other lead.
  The rest are in the spreadsheet as "phone only", for a text or a call. When
  one says yes, `place.mjs` captures the listing (photos, reviews, hours,
  rating) and the site is built from that.

## Template 2: follow-up (day 6, same thread)

```
Hi,

Still happy to send over the new {{companyName}} website if you want to see it.

Just reply "yes".

Billy
```

## Template 3: last one (day 10, same thread)

```
Hi,

Last one from me. The offer of a new website for {{companyName}} stands if you ever want a look. Reply "yes" any time.

Billy
```

## Template 4: the reply to a "yes" (sent once the site is live)

```
Here it is:

{{previewUrl}}

Open it on your phone too. Everything on it came from your current site, so if anything is wrong or out of date, tell me and I'll change it today.

If you want it as your real website, it's £300 a month. No setup fee, no contract, and you keep your domain. That also gets you an AI receptionist that answers enquiries day and night, and a text back to every call you miss.

Reply "live" and I'll get it moving, or tell me what you'd change first.

Billy Pearson
Voltara Digital
```

For a business with no website the third sentence reads "Everything on it came
from your Google listing" in place of "from your current site". Nothing else
changes.

## Reading replies

| They say | Meaning | Action |
|---|---|---|
| yes / yeah / go on then / send it / ok / sure / interested / please do | yes | build, publish, Template 4 |
| live / let's do it / how do I pay / I want it | claim | tell Billy at once; do not reply |
| no / no thanks / not interested / stop / remove / unsubscribe / take me off | no | blocklist, do-not-contact, take any preview down; no reply |
| auto-reply, out of office | nothing | leave |
| anything else: a question, a price query, "who are you", a complaint | unsure | draft an answer, leave it unsent for Billy |

When in doubt it is "unsure". A wrong automatic reply costs more than a slow one.

## The Instantly campaign

One campaign, named as in `config.json`, which also holds its id. Created 25
December 2026. Text only, no open or link tracking (there is no link in the
opener, which also helps it land). Three steps: Template 1, then 2 after 6
days, then 3 after 4 more. Stop on reply. Monday to Friday, 09:00 to 17:00 UK
time. At most 50 a day to begin with. Nine of the ten sending accounts: the
tenth showed a warm-up error and is left out until that clears.

Only Billy can turn the campaign on: Instantly asks him to confirm it on its
own page. He launched it on 29 December 2026.

Leads can only be added to the campaign while it is a draft or paused. While
it is running, the daily job puts the checked email leads in the Instantly
lead list "Prospector: checked, waiting to go into the campaign", and Billy
moves them into the campaign himself (select all in the list, move to
campaign). Nothing in that list is emailed until he does.

The workspace's plan holds 1,000 contacts in total. Before adding leads, read
`remaining_in_plan` from the last add (65 on 25 December 2026) and add no more
than that.

## The two scheduled jobs (created 29 December 2026)

Both fire into the long-running session that built the system, because the
skill is not on `main` yet. Once it is, they can be recreated to start a fresh
session each time.

**Daily batch**, weekdays 07:40 UK time:

> Run the prospector's daily batch: set up the session as SKILL.md says, run
> `node scripts/batch.mjs --target 300 --searches 30 --lookups 150`, read through the email leads and
> drop any that are not a real prospect, add the rest to the Instantly
> waiting list (the campaign itself while it is a draft) skipping anyone
> already in the workspace and never more than the plan has room for, add the new rows to the
> lead spreadsheet, commit and push the previews repository's state folder,
> and report the counts. Send nothing yourself and do not change the
> campaign's settings.

**Reply handler**, hourly from 09:00 to 18:00 UK time on weekdays:

> Check the prospector's replies: follow "Job 2" in SKILL.md and "Reading
> replies" in references/outreach.md. For each clear yes, build and publish
> the site. Send Template 4 only if the wording in outreach.md is marked
> approved and `voltaradigital.com/<slug>` answers 200; otherwise send nothing
> and tell Billy what is waiting. Handle each no. Leave anything unsure as a
> draft for Billy and list those at the end.

## What it costs to run

- Finding, checking and loading 300 leads: scripts. No AI beyond the few
  thousand tokens of the session that runs them.
- Each "yes": one site designed and built. An estimate from the two example
  sites, not a measurement: about 15,000 tokens written (the page, its styles,
  one round of fixes), about 50,000 read fresh (their site's text, the
  screenshots, these guides) and a few hundred thousand of cheap cached
  re-reading across the steps. Ten to fifteen sites a day is therefore in the
  low millions of tokens a day, nearly all of it cached reading. Record the
  real figure from the first week here.

## Text messages (GoHighLevel)

**DRAFT. Not approved. Nothing below may be sent until Billy has approved it.**

`batch.mjs` writes `runs/<date>/sms.csv`: every lead with a UK mobile number,
with columns that GoHighLevel's contact import maps straight to a contact
(Phone, Company Name, Tags) and to custom fields (Opening line, Town, Trade,
Google rating, Google reviews, Old website, Preview link). Landlines are left
out: they cannot take a text.

Text 1 (the opener):

```
Hi, Billy from Voltara Digital here. {{contact.opening_line}} So I've built you a new website. Want the link? Reply YES. Reply STOP and I won't text again.
```

Text 2 (two days later, only if no reply):

```
Billy again. The website I made for {{contact.company_name}} is still here if you want a look. Reply YES and I'll send it.
```

Text 3 (the reply to a yes, once the site is live):

```
Here it is: {{contact.preview_link}} Have a look on your phone. If you want it as your real site it's £300 a month, no setup fee, no contract. Reply or call me on this number.
```

Notes:

- The opening line for a no-website business reads "<name> has <rating> stars
  from <n> Google reviews, and no website on the Google listing for people to
  click through to." With Text 1 around it that is two message segments.
- The same "already made" point applies as for the email opener.
- A reply of STOP, or anything like it, ends it: mark the contact Do Not
  Disturb in GoHighLevel and add the number to `state/do-not-contact.txt`.
- The rule that covers email covers texts too: limited companies may be
  texted cold, sole traders are treated as individuals. Most businesses with no
  website are sole traders. `sms.csv` carries the "Limited company" column so
  the list can be narrowed.
- Send in working hours, a few dozen a day from one number to begin with.

## The law, briefly (not legal advice)

UK rules (PECR) allow marketing email to limited companies and LLPs without
prior consent, provided the sender is identified and there is a working
opt-out. Sole traders and ordinary partnerships count as individuals, who
need to have agreed first. `batch.mjs` marks each lead `ltd: true/false`
from the name and the site; `config.json` has `outreach.ltdOnly` to send to
limited companies only. In the first test half the leads were limited
companies. Every email carries who it is from and an opt-out, and opt-outs
are honoured within the hour.
