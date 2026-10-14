# 02 — Roadmap (shop-first)

> **Update:** the back end is now **Shopify**. The front end is Next.js on Vercel, using the Shopify Storefront API (see README).
> Shopify takes over these parts of the original plan:
> - **Database, logins, cart and checkout:** Supabase and Stripe are no longer needed.
> - **Payments:** Shopify Payments.
> - **Product photos:** Shopify media.
> - **Royal Mail labels:** the Click & Drop app.
>
> Phase 1 (storefront) is built. The remaining work is mainly connecting the store, the price sync for One Piece, graded and sealed (JustTCG), and emailing buylist submissions.

**Decision (Oct 2026):** launch as a **shop** that sells the owner's own stock, as Trio TCG does. It will have live market pricing and a proper "Sell to us" buylist.

The **marketplace** (other sellers listing their own cards) is **parked** until the shop has real traffic. The data model already supports it, so it can be switched on later without a rebuild.

**Who does what:**
- 🤖 = Claude builds it in code
- 👤 = the owner does it (accounts, legal, money, decisions)

---

## Phase 0 — Foundations (about 1 week, mostly 👤)

- [ ] 👤 Choose the brand name, buy the domain, and get a logo and colours. The demo site has placeholders for all of these.
- [ ] 👤 Set up the business: sole trader or Ltd company. Open a business bank account.
- [ ] 👤 Create accounts:
  - GitHub
  - Vercel (Pro plan)
  - Supabase
  - Stripe (UK)
  - Resend
  - Royal Mail Click & Drop
  - Pokémon TCG API and JustTCG keys
- [ ] 👤 Register with the ICO.
- [ ] 🤖 Set up the repo: Next.js, TypeScript, Tailwind, and CI.
- [ ] 🤖 Set up the Supabase project and database migrations.
- [ ] 🤖 Deploy a placeholder site to Vercel.
- [x] 🤖 **Clickable demo** (`demo/index.html`) for walking through the pages and placing the brand.

## Phase 1 — Catalogue and storefront (2–3 weeks, 🤖)

- [ ] **Card catalogue import:** Pokémon (English and Japanese), then One Piece.
- [ ] **Three product types:**
  - **Singles:** condition NM, LP, MP or HP
  - **Graded slabs:** PSA, BGS, CGC or ACE, with grade and cert number
  - **Sealed:** booster packs, boxes, ETBs, tins
- [ ] **Home page:** hero, live stock counts, Just Listed, Popular groups, trust badges, "Sell to us" call to action.
- [ ] **Shop pages:**
  - Filters with counts: game, type, set, rarity, condition, language, grader and grade, price
  - Sorting and pagination
- [ ] "Shop by set" index, and search with typo tolerance.
- [ ] **Product page:**
  - Front and back photos with zoom
  - Card details
  - Market price compared with our price
  - Price history chart
- [ ] **Mobile:** bottom bar, dark mode, SEO, legal pages.

## Phase 2 — Accounts (1 week, 🤖)

- [ ] **Sign-in with Supabase:** email, magic link, Google.
- [ ] **Customer account:** profile, addresses, order history, wishlist.
- [ ] **Admin panel:**
  - Add and edit stock
  - Bulk upload by CSV
  - Photo upload for front and back
  - Orders

## Phase 3 — Cart and checkout (1–2 weeks, 🤖 + 👤 Stripe)

- [ ] **Cart:** guest and logged-in carts, with stock reserved during checkout.
- [ ] **Stripe Checkout:** card, Apple Pay, Google Pay, PayPal.
- [ ] **Royal Mail shipping options:**
  - 2nd Class Large Letter
  - Tracked 48 and Tracked 24
  - Special Delivery for high-value items
  - Free tracked shipping over £X
- [ ] **Orders:** webhooks create the order, the order moves through statuses, and Click & Drop produces labels and tracking.
- [ ] **Emails:** confirmation, dispatched, delivered.

**Milestone: the shop is live and taking money.**

## Phase 4 — Live prices and buylist (2 weeks, 🤖 + 👤 API keys)

- [ ] **Price sync:** a scheduled job pulls market prices several times a day, converts them to GBP, and stores the history.
- [ ] **Live updates on screen:** prices and stock update on open pages without a refresh (Supabase Realtime).
- [ ] **Auto-pricing for house stock:**
  - Our price = market × X%, within a floor and a ceiling.
  - Expensive cards changed by more than Y% go to a review queue instead of updating automatically.
- [ ] **Price Guide pages:** top movers, set values, charts.
- [ ] **Price alerts and wishlist notifications** by email.
- [ ] **"Sell to us" buylist:**
  - Search for a card and pick its condition.
  - Get an **instant quote**: a cash offer at A% of market, or store credit at B%.
  - Submit the list. The owner reviews it, the customer posts the cards, and the owner pays by bank transfer or store credit.
  - This replaces Trio's Google Form and feeds house stock.
- [ ] **Store credit balance** on customer accounts.

**Milestone: a full Trio-style shop, plus live prices and an automated buylist (about 8–9 weeks total).**

## Phase 5 — Growth (ongoing)

- [ ] Pre-orders for new sets.
- [ ] Discount codes.
- [ ] Bundles and lots.
- [ ] Google Merchant Center feed.
- [ ] Optional eBay sync for house stock.
- [ ] More games: MTG, Lorcana, Yu-Gi-Oh!
- [ ] Collection tracker and portfolio value.
- [ ] Mobile app.

## Phase 6 — Marketplace (parked)

Only if the shop has steady traffic and sellers are asking for it. Plan and fees are in [doc 05](05-PAYMENTS-AND-FEES.md):
- Stripe Connect Express
- 5% seller fee
- Payment held until delivery

This is about 4 weeks of work, and brings extra compliance (see doc 06: HMRC seller reporting, the Online Safety Act).
