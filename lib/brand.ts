/**
 * Everything brand-specific lives here. Fill in the `null`s when the brand is decided.
 * Any value left as `null` renders as a clearly marked placeholder on the site,
 * and is listed on the /brand checklist page.
 */
export const brand = {
  name: null as string | null, // e.g. "Mint Condition"
  shortName: "BN", // letters used in the stand-in monogram until a logo exists
  logo: null as string | null, // put the file in /public and set e.g. "/logo.svg"
  tagline: null as string | null, // homepage headline, e.g. "Every card, priced live."
  heroIntro:
    "Pokémon and One Piece singles, graded slabs and sealed product. Every card photographed front and back and posted by Royal Mail.",
  aboutShort: null as string | null, // 2–3 sentences for the footer: who you are, where you're based
  postedFrom: null as string | null, // town, e.g. "Leeds"
  email: null as string | null,
  instagram: null as string | null, // handle without @
  tiktok: null as string | null,
  ebayStore: null as string | null, // full URL if you sell on eBay too
  companyName: null as string | null, // legal name, required in the footer for UK businesses
  companyNumber: null as string | null, // only if Ltd
  address: null as string | null,
  dispatchCutoff: null as string | null, // e.g. "2pm"
  reviews: null as { rating: string; count: string; source: string } | null,

  // Colours: change these three and the whole site follows.
  colors: {
    primary: "#0D5C4A", // deep card-table green
    primaryDark: "#08402F",
    highlight: "#FFD23F", // sell-to-us band, badges
  },

  // Shop rules
  currency: "GBP",
  freeShippingOver: 30,
  buylist: { cashPct: 60, creditPct: 72 }, // % of market price offered for trade-ins
  autoPricePct: 95, // price sync sets your price at this % of market
} as const;

export const brandName = brand.name ?? "Brand Name";
