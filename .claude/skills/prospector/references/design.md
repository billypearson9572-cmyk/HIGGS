# Design standard

Every preview has one job: the owner opens it on their phone and thinks
"that is us, and it is better than what we have". It has to look like a
studio made it for them, not like a template had their name pasted in.

The bar was set by the person who sells these. His words:

> You didn't use their real logo. Is it actually a functional website? Does it
> have animations? Get rid of the clear giveaways that it's vibe coded: the
> round pills and stuff like this. Choose fonts that actually represent the
> brand, and an actual colour.

So: their real logo, their real colour, type chosen for them, real motion,
things that work, and none of the tells below.

## 1. The tells (never ship these)

Rules marked **[lint]** are enforced by `check.mjs`. The rest are judged from
screenshots by whoever reviews the build, and a build that shows them fails.

Shape and surface
- **[lint]** No pills. No `border-radius` above 6px on buttons, inputs, tags,
  cards or images, and no `999px` / `9999px` / `50%` capsules. Square or barely
  softened corners. The only circles allowed are true circles that mean
  something (a person's portrait), and those are rare.
- **[lint]** No gradient text (`background-clip: text`).
- **[lint]** No glass (`backdrop-filter`), no glow shadows, no large soft
  drop shadows. If something needs separating, use a rule, a colour change or
  space. One hard-edged shadow is the most a direction may use.
- **[lint]** No purple-to-blue or purple-to-pink gradients, and none of the
  default indigo/violet palette (`#6366f1 #4f46e5 #8b5cf6 #7c3aed #a855f7
  #9333ea #ec4899`). Gradients in general are suspect: a photograph needs a
  scrim, a page does not need a gradient.
- No blobs, no mesh backgrounds, no dot grids, no floating decorative shapes.
- No cards for the sake of cards. Three boxes in a row, each with an icon, a
  title and two lines, is the most recognisable generated layout there is.
  Services are a typeset list, a table, or photographs with captions.

Type
- **[lint]** The display face is self-hosted and chosen for the business. It is
  never the system font, Inter, Roboto, Open Sans, Lato, Poppins, Montserrat or
  Arial, unless that is genuinely the face the business already uses.
- **[lint]** No emoji anywhere. No icon-font, no decorative icon set. The only
  icons are functional and drawn as one small consistent set: phone, arrow,
  close, menu, plus/minus.
- **[lint]** At most two small uppercase "eyebrow" labels on a page. A label
  above every heading is a tell.
- No centred everything. Text is left-aligned and set on a grid. Centre only
  what is truly a centrepiece.
- One type idea per site, carried through: scale contrast, a real italic, a
  condensed width, tabular figures for phone numbers and hours.

Words (**[lint]** for the listed phrases)
- None of: "Welcome to", "Your trusted", "trusted partner", "we pride
  ourselves", "second to none", "look no further", "one-stop shop", "elevate",
  "seamless", "unlock", "transform your", "take your X to the next level",
  "cutting-edge", "state-of-the-art", "tailored solutions", "passionate about",
  "hassle-free", "peace of mind", "quality you can trust", "why choose us",
  "get started today", "lorem".
- No em dashes. No exclamation marks. No "Whether you are X or Y".
- Write the way a good tradesperson talks to a customer: plain, specific,
  short. Name the town. Name the job. Say what happens next.

Content
- **[lint]** No invented numbers: no "500+ happy customers", no "10 years of
  experience", no star rating, price, phone, date or accreditation that is not
  in the brief.
- No stock photography and no generated pictures passed off as their work.
  Their photos, or none.
- No invented logo. A real logo, or the name set as a wordmark in the display
  face.
- No fake testimonial cards (initial in a circle, five stars, a friendly
  sentence). Real reviews are quoted exactly, attributed, and linked to where
  they were left.
- No links to pages that do not exist, no social icons that go nowhere, no
  "Privacy Policy" that is not there.

Motion
- Not everything fades up. Not everything scales on hover.
- No bouncing, no typewriter headline, no cursor trails, no parallax on text.

## 2. What good looks like

Brand first
- The real logo, shown properly: trimmed, on the background it was drawn for
  (`brand.logo.bg` and `ink` tell you which), at a size where it reads. If the
  logo sits on white, the header is white. Never drop a white-boxed logo on a
  dark bar.
- The brand colour comes from their logo, their van, their sign or their
  existing site, in that order, and it is used with confidence: big flat areas,
  not a thin accent line. Everything else is neutral. One accent at most.
- Type that suits what they do and how they present themselves. If their
  existing site uses a decent face that Fontsource carries, keep it: it is
  their brand. Otherwise the direction's pairing, or a closer match you can
  justify in `design.why`.

Layout
- A grid you can feel. Strong left edge. Generous but uneven space: tight where
  things belong together, wide where the page changes subject.
- Structure shown honestly: hairline rules, numbered items, real tables for
  hours and prices, the phone number set large as a piece of typography.
- Photographs used like a magazine uses them: full-bleed, tall, cropped hard on
  the interesting part (`focus`), with real captions. Never a row of small
  rounded thumbnails.
- Works with nothing: no logo, no photos, no reviews. The type-led version of
  each direction must stand on its own, because many of the best leads have
  nothing but a name and a phone number.
- Designed at 390px first. On a phone the call action is always one thumb away.

Motion (real, and restrained)
- A composed entrance for the hero once fonts are in: headline lines rise out
  of their own clip, the photograph wipes in. About 600 to 900ms in total.
- Sections reveal as they arrive, with different treatments for different
  things: text rises a few pixels, images unmask, rules draw across. Stagger
  lists by 60 to 90ms.
- Small, exact interactions: underlines that draw, buttons that invert, the
  header that tightens when the page scrolls, numbers that count once.
- Easing `cubic-bezier(.2,.7,.2,1)` or similar. Nothing longer than 900ms.
  Everything off under `prefers-reduced-motion`, and nothing hidden when
  JavaScript is off.

Things that work
- Tap to call, and WhatsApp when the number is a mobile.
- Live "Open now, closes 6pm" from their real hours, and a proper hours table
  with today marked.
- An enquiry form with real validation and a clear result.
- A gallery that opens, swipes and closes properly.
- "Pay a deposit" / "Pay an invoice" wired for Stripe Payment Links
  (`references/payments.md`).
- A sticky call bar on small screens.
- Fast: under 1.5MB for the whole page, fonts under 250KB, hero image
  preloaded, everything else lazy.

Honesty built in
- The concept banner is always first, and the page is `noindex`.
- Every fact is in the brief. If the brief does not say it, the page does not
  say it. A shorter true page beats a longer invented one.

## 3. Directions

A direction is a complete, opinionated design language: its own type pairing,
grid, way with photographs, way with colour and motion. Every direction
consumes the same brief (see `contracts.md`), so a business can be rendered in
any of them and the best one chosen by looking.

| Direction | For | Character |
|---|---|---|
| `ledger` | sweeps, joiners, stonemasons, restorers, upholsterers, butchers, bakers | Editorial serif on warm paper, ruled like a ledger, numbered. Craft and continuity |
| `works` | roofers, builders, scaffolders, groundworks, driveways, fencing, skip and plant hire, garages | Condensed grotesque capitals, a hard grid, big numerals, flat blocks of brand colour. Site-board confidence |
| `signal` | electricians, heating and gas engineers, plumbers, locksmiths, alarms and CCTV, EV chargers | Precise sans with mono details, spec-sheet tables, thin rules. Competence you can check |
| `grove` | landscapers, gardeners, tree surgeons, florists, dog groomers, farm shops | Humanist serif and sans, earth tones, full-bleed photographs, slow motion. Outdoors |
| `parlour` | salons, barbers, beauty, cafes, restaurants, B&Bs, boutiques, photographers | High-contrast display serif, fine sans, lots of air, careful italics. Hospitality |
| `bright` | cleaners, window cleaners, removals, driving instructors, tutors, mobile valeting, pest control | Friendly sturdy sans, big flat colour fields, large plain words. Approachable and quick |

The trade suggests a direction (`config.json: trades`), but the brand decides.
A roofer with a heritage logo and a slate-and-lead portfolio may belong in
`ledger`. Record the reason in `design.why`.

Each direction folder holds:

- `direction.md`: when to use it, the type and colour rules, the layout
  grammar, the motion, what it must never do.
- `fonts.json`: the Fontsource families and weights it loads.
- `template.html`: the page (see `contracts.md` section 5).
- `direction.css`, and `direction.js` only if it needs behaviour the kit lacks.

## 4. Reviewing a build

Look at the screenshots `check.mjs` takes (390, 768 and 1440 wide, plus
JavaScript off and reduced motion) and answer honestly:

1. Would the owner recognise this as theirs at a glance: logo, colour, place?
2. Cover the logo. Could this be any business, or only this one?
3. Is there one clear type idea, and is the brand colour used with confidence?
4. Does any part look generated: pills, cards-with-icons, centred stacks,
   eyebrow labels, soft shadows, filler copy?
5. Is every photograph earning its place, cropped on purpose?
6. At 390px: is the first screen strong, is calling one tap, does anything
   overflow, wrap badly or crowd?
7. Does the page still hold together where facts were missing?
8. Read every sentence aloud. Would the owner say it? Is each one true?

Any "no" is a fix, not a note.
