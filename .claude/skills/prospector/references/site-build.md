# Building a preview site

One self-contained `index.html` per business. No build step, no external
scripts, no trackers, no cookies. It has to load instantly on a phone on a
patchy connection, because that is where the owner will open it.

## Start from the template, then make it theirs

Copy `assets/preview-template/index.html` to `previews/<slug>/index.html`. The
template gives you the parts that must not change (banner, claim dialog,
`noindex`, config block). Everything a visitor would call "the design" is yours
to redo for this business.

The test: put two of your previews side by side. If they look like the same
site with the words swapped, redo one.

Change per business:

- **Palette.** Pick from the trade and the place, not from Voltara. A chimney
  sweep is soot, brick and brass. A dog groomer is not. Set the `--ink`,
  `--paper`, `--accent`, `--accent-ink` variables and check body text contrast
  is at least 4.5:1.
- **Type.** System font stacks only (no font downloads). Choose a serif,
  grotesque or slab stack that suits the trade, and change the heading scale.
- **Hero.** Lead with what the customer wants, in the customer's words, plus the
  town. Then the phone number as a tap-to-call button. Not "Welcome to".
- **Sections and order.** Only sections you have real content for. Typical:
  services, areas covered, hours, reviews summary, how to get in touch.
- **Art.** No photos of their work, premises, van or people, and not their logo:
  we have no rights to any of it. Use type, colour, CSS shapes and simple inline
  SVG. Set their name as a wordmark in the chosen typeface. A line in the claim
  dialog tells them their real photos and logo go in when they claim it.

## Content rules

Rule 2 of the skill, spelled out:

- Every fact comes from a source URL you recorded for this lead.
- Services: only the ones they list. Don't pad the list with plausible extras.
- Reviews: show the rating and count with the source and a link, for example
  "4.8 from 63 Google reviews". Do **not** copy review text and do not write
  testimonials.
- No prices, guarantees, accreditations, insurance claims, "family run",
  "established", team size or response times unless their own listing says so.
- Phone number and hours exactly as listed. If hours are not listed, leave the
  hours section out.
- No enquiry form that collects customer details. A stranger's message must
  never land with us instead of the business. The contact route on a preview is
  tap-to-call on their public number and nothing else.
- Write in plain UK English, short sentences, no em dashes, no agency words
  ("solutions", "bespoke", "passionate").

## The parts that must survive

`scripts/check_preview.py` enforces these. Don't remove them to make it pass.

- `<meta name="robots" content="noindex, nofollow">`
- The concept banner at the top, visible without scrolling, naming the business
  and Voltara, saying it is not the official site, with the takedown email.
- The claim button ("Make this site mine") and its dialog.
- The `VOLTARA_PREVIEW` config block, fully filled in. No `{{TOKENS}}` left.
- A `<title>` that starts with the business name and ends "(concept preview)".

## Config block

```js
window.VOLTARA_PREVIEW = {
  business: "Harbourside Upholstery",   // exactly as they write it
  slug: "harbourside-upholstery",
  claimEmail: "info@voltaradigital.com", // from src/config/site.ts
  web3formsKey: "",                      // optional, see below
  growthUrl: "https://voltaradigital.com/growth"
};
```

With `web3formsKey` empty, the claim dialog opens the owner's email app with a
message to Voltara already written. If Billy has a Web3Forms access key and
wants claims delivered without the owner needing an email app, put the key
there; it is a public client-side key by design. Never put any other key or
secret in a preview.

## Check it like the owner will

1. Run `check_preview.py`. Fix every failure.
2. Screenshot at 390 x 844 and 1280 x 800 in the pre-installed Chromium.
3. Look for: text overflowing its box, the banner covering the hero, a call
   button that isn't obviously a button, low contrast, anything that reads as a
   template.
4. Tap through the claim dialog once: it opens, the fields work, and submitting
   produces the right email.
