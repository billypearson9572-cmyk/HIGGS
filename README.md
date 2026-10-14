# UK TCG Shop

A Pokémon and One Piece card shop for the UK. It sells singles, graded slabs and sealed product.

- **Front end:** Next.js, hosted on **Vercel**.
- **Back end:** **Shopify** handles products, photos, stock, checkout, payments, orders and Royal Mail labels.

The layout follows triotcg.com.au, but the design and wording are our own.

Planning docs are in [`docs/`](docs). The current plan is in [docs/02-ROADMAP.md](docs/02-ROADMAP.md).

## How it fits together

```
Customer ──► Next.js on Vercel (this repo)
               │  reads products, photos and prices ─► Shopify Storefront API
               │  basket → "Checkout" ───────────────► Shopify Checkout (cards, Apple/Google Pay, PayPal, Shop Pay)
               └─ cron every 4h: /api/cron/sync-prices
                      Pokémon TCG API (Cardmarket €) → £ → updates Shopify prices + market_price
Owner ──► Shopify admin / phone app: add stock, upload front + back photos, ship orders (Royal Mail Click & Drop)
```

Until Shopify is connected, the site runs on **sample stock**. Cards show labelled photo slots instead of photos.

## Brand

**All branding lives in one file: [`lib/brand.ts`](lib/brand.ts).** This covers the name, logo, headline, colours, contact details, company details, the free-shipping threshold and the buylist percentages.

- Anything left as `null` shows on the site with a dashed orange outline.
- Everything still missing is listed at **`/brand`**.

## Set up (one-off)

### 1. Shopify

1. Create the store. The Basic plan is enough. Set currency to **GBP** and the shipping zone to **UK**.
2. Go to **Settings → Custom data → Products** and add these metafield definitions. Every namespace is `custom`.

   | Key | Type |
   |---|---|
   | `game` | Single line text (`Pokémon` / `One Piece`) |
   | `set_name` | Single line text |
   | `card_number` | Single line text |
   | `rarity` | Single line text |
   | `condition` | Single line text (`NM` / `LP` / `MP` / `HP`) |
   | `language` | Single line text (`EN` / `JP`) |
   | `grader` | Single line text |
   | `grade` | Single line text |
   | `cert_number` | Single line text |
   | `sealed_kind` | Single line text |
   | `market_price` | Decimal |
   | `tcg_api_id` | Single line text (e.g. `swsh8-271`, used by the price sync) |

   Expose the first eleven to the Storefront API. `tcg_api_id` is only read by the price sync, through the Admin API.
3. Set **Product type** to `Single`, `Graded` or `Sealed`.
4. Upload photos: **front first, back second.**
5. Add the **Headless** sales channel (or create a custom app). From it, copy:
   - the **Storefront API token**
   - an **Admin API token** with `read_products` and `write_products`
6. Install **Royal Mail Click & Drop**, and set your shipping rates (Large Letter, Tracked 48, Tracked 24, Special Delivery).
7. Write your policies under **Settings → Policies**: refunds, privacy, terms and shipping.

### 2. Vercel

1. Import this GitHub repo into Vercel.
2. Add the environment variables from [`.env.example`](.env.example).
3. Deploy. The price-sync cron in `vercel.json` needs the Vercel **Pro** plan, which commercial sites need anyway.

### 3. Local development

```bash
npm install
cp .env.example .env.local   # leave blank to use sample stock
npm run dev
```

## Pages

| Route | What it is |
|---|---|
| `/` | Hero with search and "fresh in the binder", trust strip, Just listed, Popular, Graded, Sealed, "Sell to us" band |
| `/collections/[handle]` | `all`, `pokemon-singles`, `one-piece-singles`, `japanese`, `graded`, `sealed`, `chase`, `new`. Filters with counts, sorting and pagination |
| `/products/[handle]` | Front/back photo gallery, live price against market, stock, add to basket, shipping info |
| `/search?q=` | Search across name, set, number and grade |
| `/cart` | Basket, then Shopify checkout |
| `/sell` | "Sell to us" instant quote: cash or store credit as a % of market |
| `/brand` | Brand checklist (not indexed) |
| `/api/prices` | Current price for live updates on product pages |
| `/api/cron/sync-prices` | Price sync (protected by `CRON_SECRET`) |
