# Designing and building one site

You are designing a website for one real business from what `brand.mjs`
captured. Read `design.md` and `type.md` first. Budget: one careful pass and
one round of fixes after looking at the screenshots.

## 1. Look before you write

In `$PROSPECTOR_WORK/leads/<slug>/`:

- `raw/shots/home-desktop.png`, `home-phone.png`, `header-crop.png`: their
  site as it is. **Look at these.** The logo, the colours and the lettering are
  the brief.
- `raw/logo/`: logo candidates with colour analysis. On table-era sites the
  logo is baked into a header picture: crop it from `header-crop.png` and save
  it as `raw/logo/logo.png`. On site-builder sites fetch the original (drop
  the resize part of the address).
- `raw/photos/`: their photographs. Look at a contact sheet before choosing.
  Captions and file names say which are before and after pairs: check, never
  guess a pairing.
- `research.json`: `pages[].text` is their wording, `contacts` their numbers.

Decide, in this order: the ground (the colour their logo sits on), the brand
colour and one accent (exact values from the logo analysis), the lettering
genre of the logo and a face to match it, and the one true thing the page is
built around (`design.md` section 3).

## 2. Write four files in `leads/<slug>/design/`

`site.json`
```jsonc
{ "slug": "...", "name": "...", "title": "... | ...", "description": "...",
  "palette": { "brand": "#292a54", "accent": "#76c242", "paper": "white" },
  "fonts": { "display": { "id": "rokkitt", "weights": "variable" },
             "text": { "id": "archivo", "weights": "variable" },
             "fallback": { "display": "Rockwell, Georgia, serif", "text": "Arial, sans-serif" } },
  "logo": "raw/logo/logo.png", "og": "p02",
  "photos": [{ "name": "p01", "file": "raw/photos/p01.jpg" }],
  "data": { "phone": { "e164": "+441274611180", "display": "01274 611180" }, "email": "...",
            "hours": null, "pay": { "links": [] },
            "chat": [{ "k": ["price", "cost"], "a": "..." }] } }
```

`page.html`: everything inside `<body>`, header to footer. `style.css`: this
site's look. `script.js`: optional, only for behaviour the kit lacks.

Placeholders: `{{base}}`, `{{logo}}` `{{logo:w}}` `{{logo:h}}`, `{{img:name}}`
`{{img:name:small}}` `{{img:name:w}}` `{{img:name:h}}`, `{{srcset:name}}`.

Colour tokens you get: `--brand --brand-ink --brand-deep --brand-tint
--accent --accent-ink --ink --ink-2 --paper --paper-2 --rule`, and
`--font-display --font-text`. Spacing and type steps: `--space-xs` to
`--space-3xl`, `--step--1` to `--step-6`, `--gutter`, `--ease`.

## 3. Behaviour the kit already gives you (attributes, no script needed)

| Attribute | What it does |
|---|---|
| `data-header` | sticky header, `.is-stuck` after scrolling |
| `data-nav` + `data-nav-toggle aria-controls="nav"` | phone menu: overlay, Escape, focus trap |
| `data-reveal` (`up`, `fade`, `clip`, `left`, `right`), `data-reveal-group` | scroll-in motion, staggered in a group |
| `html.is-ready` | set when fonts are in: key the hero entrance off it |
| `data-lightbox` on a group of `<a href="big.jpg" data-caption>` | gallery with keys, swipe, counter |
| `form[data-form]`, `required`, `data-validate="phone|email|postcode"`, `[data-hp]`, `[data-form-success]` | validation and sending; on a preview nothing is sent |
| `data-pay` | Stripe payment link from `data.pay.links`; on a preview it explains itself |
| `data-callbar` | call bar on phones after the first screen |
| `data-open-now`, `data-hours-row="mon"` | open or closed now, today's row (needs `data.hours`) |
| `data-count="20"`, `data-accordion`, `data-marquee`, `data-parallax="0.08"`, `data-year` | as named |

Everything must read with JavaScript off: hide-before-animate rules go under
`html.js`.

## 4. What every page has

A skip link, one `<h1>`, the logo on the ground it was drawn for, a call
action reachable by thumb, their services in their words, proof (work,
reviews, accreditations: whichever they really have), contact details, a
working enquiry form, a footer with `class="site-footer"`, the credit link
`<a data-vd="credit" href="https://voltaradigital.com">Concept by Voltara
Digital</a>`, and a quiet `data-pay` link such as "Pay an invoice by card".
Every picture has a real `alt`.

## 5. Wording

Use their sentences, tightened. You may cut, reorder and fix spelling. You may
not add a claim, a number, a place, a promise or a review that is not in
`research.json`. Reviews may be trimmed to whole sentences, never reworded,
and keep the name and date they were given. No star rows: a rating is numerals
and only when captured. No em dashes, no emoji, no agency words.

## 6. Build, look, fix

```
node scripts/build.mjs <slug> && node scripts/shoot.mjs <slug>
```

Open `shots/<slug>/desktop-top.png`, `phone-top.png` and the two full pages.
Ask the questions in `design.md` section 4. The usual faults: a headline that
wraps badly, heading lines touching, a photograph cropped on the wrong part,
small spaced-out capital labels everywhere, two sections that look like the
same card grid. Fix and rebuild once. Then `try.mjs` and `check.mjs` must both
pass.

## 7. The two worked examples (do not copy them, learn the method)

- A damp-proofing and cellar-conversion firm whose header was a navy bar with
  fat green slab letters: navy ground, slab display face, and because their
  gallery was before and after pairs, a draggable before/after slider became
  the hero and the main device.
- A chimney sweep whose mark was two blues in a heavy condensed gothic on
  white, with a slogan on the van: white ground, the same kind of lettering
  very large, the van slogan as the headline, their own dated customer
  reviews carrying the proof.

## Reviews

Reviews are the first thing people check and the first thing a fake site gets
wrong. Use only reviews found on their own website or their Google listing
(`place.mjs` captures up to five with the reviewer's name), word for word, with
the name as shown. If there are none, do not write any. Put a reviews section in
the page inside `<!--preview-only-->` with a short note to the owner saying that
none were found and that the growth plan's review requests will fill it. The
handover build drops the note.
