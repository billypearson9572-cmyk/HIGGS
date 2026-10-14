# 03 — Architecture

## How the parts connect

```
               ┌──────────────── Vercel ────────────────┐
 Browser ────► │ Next.js (App Router)                   │
  (Realtime ◄──┤  • Server Components: catalogue, SEO   │
   websocket)  │  • Server Actions: cart, listings      │
      │        │  • Route handlers: Stripe/RM webhooks  │
      │        │  • Vercel Cron: price sync, payouts    │
      │        └───────┬───────────────┬────────────────┘
      │                │               │
      ▼                ▼               ▼
 ┌─────────── Supabase ─────────┐   ┌──────── Stripe ────────┐
 │ Postgres (+ RLS, pg_trgm)    │   │ Checkout / Payments    │
 │ Auth (email, Google, Apple)  │   │ Connect Express sellers│
 │ Storage (card photos)        │   │ Transfers, refunds     │
 │ Realtime (price/stock push)  │   └────────────────────────┘
 └──────────────────────────────┘
         ▲                         Resend (email) · Royal Mail Click & Drop (labels)
         │                         Price API (JustTCG / pokemontcg.io) · FX rates API
   Price sync job ────────────────────────────────┘
```

## Why each choice

| Need | Choice | Why |
|---|---|---|
| Frontend and server | **Next.js** on **Vercel** | You already use it. Server rendering helps SEO on thousands of card pages. Cron and webhooks are built in. |
| Database | **Supabase Postgres** | Relational data (cards, listings, orders) fits SQL. Row-level security protects data between users. The free tier is enough to start. |
| Logins | **Supabase Auth** | Same platform as the database. Handles email and password, magic links and social sign-in. Users link to the rest of the data directly. |
| Image storage | **Supabase Storage** (with image transformations) | Seller photos, resized automatically. Cloudinary is the alternative. |
| Live updates | **Supabase Realtime** | Pushes price and stock changes to open pages. No extra service needed. |
| Payments | **Stripe Connect Express** | The standard way to run a UK marketplace. Stripe handles seller ID checks, regulation and payouts, so we never hold customer money ourselves. |
| Email | **Resend** + React Email | Simple to use, with a decent free tier. |
| Shipping | **Royal Mail Click & Drop API** | The UK default. Optionally add Evri or DPD through Packlink or EasyPost later. |
| Search | Postgres `pg_trgm` first, then **Meilisearch** or **Algolia** | Free to start. Upgrade once there are more than about 100k listings. |
| Error tracking and analytics | Sentry, Vercel Analytics, PostHog | Errors, page speed, and the sales funnel. |

Other stacks also work, for example Neon + Clerk + Drizzle, or Shopify with a marketplace app. We recommend Supabase because one service covers the database, logins, storage and live updates. That's the least work to set up and maintain.

**Why not Shopify, as Trio uses?**
- Shopify is good for a single seller.
- Marketplaces on Shopify need paid apps (Multi Vendor Marketplace, Webkul and similar), which are clumsy to use and take their own cut.
- Shopify can't easily do a page per printed card with many sellers' listings, or live market pricing.
- Building our own is more work, but it's the only way to get the marketplace we want.

## Live price data: the realistic options

"Live" here means a few levels:

1. **Market reference price**, from an outside source, refreshed daily or several times a day.
2. **Our own marketplace prices**, from our own data: lowest listing and last sold. These update instantly.
3. **Live on screen**, pushed to open pages with Realtime, so nobody has to refresh.

### Outside price sources

| Source | Games | UK relevance | Access |
|---|---|---|---|
| **Pokémon TCG API** (pokemontcg.io) | Pokémon (English) | Includes **Cardmarket (EUR)** prices, which suit the UK and EU market, plus TCGplayer USD | Free API key. Great card data and images |
| **JustTCG** | Pokémon, One Piece, MTG, Yu-Gi-Oh!, Lorcana and others | USD, prices by condition | Paid plans with a free tier. **Best single source for several games, including One Piece** |
| **Scryfall** | MTG | EUR and USD | Free |
| **PriceCharting** | Many, including graded | USD | Paid API |
| **Cardmarket API** | Many | **The** EU/UK price source | Restricted. Generally limited to approved professional sellers, so not something to count on |
| **TCGplayer API** | Many | US only | Closed to new developers |
| **eBay Browse API** (sold or active listings) | All | **Real UK prices** | Free with an eBay developer account. Filtering the data is messy, but useful for checking prices |

**Recommendation:**
- Start with the **Pokémon TCG API** for the Pokémon catalogue and images, and **JustTCG** for prices across games (including One Piece and Japanese cards). Convert to GBP with a daily exchange rate from exchangerate.host, Frankfurter or similar.
- Show it on the site as "Market price (est.)".
- Once the marketplace has enough sales, show **our own UK sold prices** as the main figure. That's the long-term edge: UK prices, in pounds, from real sales.

**Japanese cards:** outside data is thinner. Use JustTCG where it covers them, or show only our own marketplace prices.

### How the sync job works

1. A Vercel Cron job runs several times a day. This needs the Pro plan; Hobby allows one run a day.
2. It fetches prices in batches, staying under each provider's rate limit.
3. It writes the results to `card_prices` (current) and `card_price_history` (one row per day).
4. A database trigger recalculates `market_price_gbp` for affected listings.
5. Realtime pushes the change to any open page for those cards.

## Repo layout (planned)

```
app/
  (shop)/            home, shop, sets, card/[slug], listing/[id], search
  (account)/         login, profile, orders, addresses, wantlist
  (seller)/          sell, dashboard, listings, orders, payouts
  (admin)/           admin panel
  api/webhooks/      stripe, royal-mail
  api/cron/          sync-prices, release-payouts, expire-reservations
components/
lib/                 supabase, stripe, pricing, shipping, fx
supabase/migrations/
scripts/             catalogue import, price backfill
```

Note: this repo's Next.js version may have APIs that differ from older docs. Before writing code, check `node_modules/next/dist/docs/`.
