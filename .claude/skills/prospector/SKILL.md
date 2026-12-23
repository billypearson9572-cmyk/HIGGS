---
name: prospector
description: Voltara Digital's client-getting system. Finds local businesses with no website (or one that is broken, dated or unusable on a phone), builds each one a bespoke preview site, deploys it, drafts the outreach that carries the preview link, and keeps the tracker. Use when Billy says "run the prospector", "find me leads", "build preview sites", "who should I pitch today", names a trade and a town to prospect, asks for follow-ups on earlier pitches, or wants a claimed preview taken live or taken down.
---

# Voltara Prospector

Public listings in, growth-plan clients out. One run takes a trade and a town,
finds the businesses losing customers because of their web presence, builds each
a real preview site, and hands Billy a ranked pitch list with every message
already written.

The pitch is never "do you want a website". It is "I built you one, here it is".
The preview is the proof, and the offer behind it is the growth plan in
`references/offer.md`.

## Three rules that do not bend

1. **Nothing is ever sent.** Emails are saved as Gmail drafts. WhatsApp, text
   and call scripts are written out for Billy to send himself. He reads the
   final wording and approves before anything leaves, every time. Never call a
   send tool, never add leads to a live Instantly campaign, never activate one.
2. **Nothing is invented about a real business.** Every fact on a preview comes
   from a public listing you actually read this run. No made-up reviews,
   testimonials, prices, accreditations, staff names, "est. 1998", awards or
   guarantees. If you don't know it, the section doesn't exist.
3. **Every preview is labelled and removable.** It carries the concept banner,
   is `noindex`, and comes down the same day anyone asks.

## Modes

| Billy says | Do |
|---|---|
| "run the prospector for roofers in Leeds" / "run my day" | Full run, steps 1 to 7 |
| "just find leads" | Steps 1 to 3, stop at the ranked list |
| "follow-ups" | Step 8 |
| "X claimed their site" / "take X live" | `references/deploy.md`, go-live section |
| "take X down" | `references/deploy.md`, takedown section. Do it first, talk after |

If the trade or the town is missing, ask once, both in one question. Default
batch is **5 previews per run**. Quality beats volume here: one site that looks
made for them out-converts twenty that look stamped out. Go above 10 only when
Billy asks for a number.

## The run

### 1. Load the tracker
Follow `references/tracker.md`. Read the tracker before anything else so nobody
already in it is researched, built or pitched twice.

### 2. Find
Follow `references/leads.md`. Pull candidates for the trade and town, then
qualify each one by actually looking at its web presence. A lead is only a lead
if you can say in one sentence why its current presence is costing it customers.

### 3. Rank and confirm
Score with the rubric in `references/leads.md`. Show Billy the ranked shortlist
as a tight table: business, why they need this, score, contact route. Then carry
straight on to building the top 5 unless he asked for leads only.

### 4. Build
Follow `references/site-build.md`. Start each site from
`assets/preview-template/index.html`, then redesign it for that business:
palette, type, hero, section order and copy. Work in the scratchpad at
`previews/<slug>/index.html`, never in the repository (it is public, and lead
data does not belong in it).

Before a preview may be deployed it must pass:

```bash
python3 .claude/skills/prospector/scripts/check_preview.py <path>/previews/<slug>/index.html
```

Then open it in the pre-installed Chromium at 390px and 1280px wide and look at
the screenshots. Fix anything you would be embarrassed to send.

### 5. Deploy
Follow `references/deploy.md`. One Vercel project per business, named
`<slug>-preview`. Fetch the live URL and confirm it returns the page before the
URL goes into any message.

### 6. Write the outreach
Follow `references/outreach.md`. For each lead: one email saved as a Gmail
draft where email is allowed, plus a WhatsApp/text version and a 30-second call
opener. Each carries that business's preview link.

### 7. Record and report
Update the tracker (`references/tracker.md`), then give Billy the pitch report
in chat:

- Ranked list: business, one-line reason, preview URL, best contact route
- Where each draft is (Gmail draft link) and the WhatsApp/call text inline
- Anything skipped and why (already pitched, no contact route, sole trader with
  no lawful email route, site turned out fine)
- Who to contact first, and why

Keep the report tight and scannable. No padding.

### 8. Follow-ups
Read the tracker, find everyone whose next-touch date is today or earlier and
whose status is still `pitched` or `followed-up`. Write the next message in the
sequence from `references/outreach.md` as a draft. Three touches, then stop and
mark `closed-no-reply`. Anyone who said no or asked to be left alone is marked
`do-not-contact` and is never drafted for again.

## When a tool is missing

The run degrades, it doesn't stop:

- No Instantly local search: use web search and the maps listings it surfaces.
- No Gmail: write the emails into the report for Billy to paste.
- No Google Drive: keep the tracker as a CSV in the scratchpad, send it to
  Billy as a file at the end, and tell him it has not been saved anywhere
  durable.
- No Vercel: build and check the previews, send the HTML files to Billy, and
  say plainly that nothing is live so no pitch has a link yet.

Say which fallback you used in the report. Never claim a draft, deployment or
tracker update that you did not see succeed.
