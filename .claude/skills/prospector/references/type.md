# Type

How a typeface is chosen for a business, and the library to choose from.
Every id below is a Fontsource id that was checked to exist; fonts are
downloaded and self-hosted by `scripts/fonts.mjs`, never loaded from a font
service.

## 1. Order of choice

1. **Their own face.** If `research.json` shows their current site sets its
   headings in a real typeface that Fontsource carries, and it was a choice
   rather than a theme default, keep it: it is their brand. Put its id in
   `site.json` under `fonts.display`. A theme default is not a choice: Arial, Helvetica,
   Roboto, Open Sans, Lato and system fonts came with the template, so ignore
   them. Montserrat or Poppins only count when their logo is set in it too.
2. **Their logo's lettering.** Look at the logo. Do not hunt for the exact
   font: match the genre from the table in section 2, so the page and the logo
   look like the same hand.
3. **Their trade and their age.** With no logo to go on, choose from the
   table for what their signage would be: a sweep trading since the 1980s is
   not a geometric sans.

Choose a face with a point of view. A page set in a neutral sans with a bold
heading is what every generated site looks like. The display face should be
recognisably the same kind of lettering as the logo, used large enough to
matter. `check.mjs` refuses the faces every generated site uses.

Never imitate a script or hand-lettered logo with a script web font. Let the
logo be the only script on the page and set everything else in a quiet face.

A display face needs a text face that stays out of its way: one with some
history in common with it (a slab with a grotesque of the same era, a
condensed gothic with a Franklin), never a second display face.

To use a face that is not listed, check it exists first:
`curl -s https://api.fontsource.org/v1/fonts/<id>` returns its weights and
whether it is variable.

## 2. Library, by the kind of lettering

Pick by what their logo or signage looks like.

| Their lettering | Display candidates | Notes |
|---|---|---|
| Slab or Clarendon (pub signs, old shopfronts, butchers, hardware) | `besley`, `zilla-slab`, `bitter`, `rokkitt`, `arvo`, `alfa-slab-one` | `alfa-slab-one` is one heavy weight: headlines only |
| Bookish serif (heritage, restoration, stone, family firms) | `vollkorn`, `literata`, `newsreader`, `eb-garamond`, `libre-caslon-text`, `baskervville`, `source-serif-4`, `crimson-pro`, `alegreya` | `baskervville` and `libre-caslon-text` are the genteel end |
| High-contrast serif (salons, bridal, boutiques, restaurants) | `bodoni-moda`, `playfair`, `playfair-display`, `cormorant-garamond`, `dm-serif-display`, `prata` | Needs size and air. Never for small text |
| Soft or characterful serif (florists, cafes, crafts, children) | `fraunces`, `young-serif`, `gloock` | Use sparingly: easy to overdo |
| Roman capitals (memorials, stonemasons, solicitors) | `marcellus`, `cinzel`, `forum` | Capitals only |
| Condensed capitals (builders, roofers, scaffolders, garages, gyms) | `archivo` (width axis), `big-shoulders-display`, `league-gothic`, `sofia-sans-extra-condensed`, `anton`, `oswald`, `antonio`, `bebas-neue` | Always capitals, always tight leading |
| Technical or DIN-like (electrical, heating, security, engineering) | `barlow`, `barlow-semi-condensed`, `barlow-condensed`, `sofia-sans`, `saira`, `titillium-web`, `overpass` | Pair with a mono for figures |
| Plain grotesque (most modern trade logos) | `work-sans`, `libre-franklin`, `archivo`, `chivo`, `schibsted-grotesk`, `hanken-grotesk`, `public-sans`, `ibm-plex-sans`, `familjen-grotesk` | Heavy weights for display |
| Geometric (logos with perfect round Os: fitness, beauty, tech repair, estate agents) | `jost`, `outfit`, `figtree`, `gabarito`, `lexend`, `urbanist`, `josefin-sans` | `josefin-sans` is the art deco one |
| Humanist (gardeners, care, education, churches, charities) | `source-sans-3`, `cabin`, `alegreya-sans`, `fira-sans`, `nunito-sans`, `ysabeau` | |
| Rounded and friendly (nurseries, dog groomers, soft play, ice cream) | `rubik`, `nunito`, `quicksand`, `fredoka` | Only when their own logo is rounded. Rounded type is not an excuse for rounded boxes |
| Typewriter or stencil feel (antiques, records, repairs) | `courier-prime`, `ibm-plex-mono`, `dm-mono`, `chivo-mono` | For details, rarely for a headline |

Faces that are on Fontsource but are never chosen by us, because they are
what every generated site uses: `inter`, `roboto`, `open-sans`, `lato`,
`poppins`, `montserrat`, `dm-sans`, `manrope`, `space-grotesk`,
`plus-jakarta-sans`, `instrument-serif`. They are allowed only under rule 1.

## 3. Setting it

- One type idea per site, carried through (see `design.md`). Do not mix three
  families because three are available.
- Weights: the site's CSS asks for particular weights. A face with a single
  weight is used at that weight everywhere; faux bold and faux italic are
  switched off, so asking for a weight a face lacks never produces a smeared
  imitation.
- Figures: phone numbers, prices and hours are set with tabular figures.
- Budget: all font files for a page stay under 250KB. A variable file with an
  italic companion and a text face is typically 110 to 140KB.
