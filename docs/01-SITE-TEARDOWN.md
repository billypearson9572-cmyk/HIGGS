# 01 — Site teardown: triotcg.com.au

Reviewed October 2026.

## What it is

- A **single-seller shop** (three owners, based in Sydney) selling Pokémon and One Piece singles.
- Probably built on **Shopify**: it uses `/collections/`, `/products/` and `/policies/` URLs, the Shopify CDN and Shop Pay.
- It is **not a marketplace.** All stock is theirs. They also sell on eBay and buy collections through a Google Form.
- It has **no live pricing.** Prices are fixed, sometimes with a "5% off" badge and a struck-through original price.

## Page by page, and what we'd do

| Area | Trio TCG has | Our version |
|---|---|---|
| **Header** | Home, Shop, Shop by set, Pokémon Singles, One Piece Singles, Sell to Us, search, account, cart | Same layout, plus **Sell** (create a listing) and **Price Guide** |
| **Mobile bottom bar** | Home / Pokémon / Sell / One Piece / Cart | Same idea. It works well on phones |
| **Hero** | "Find the card you're missing", live stock counts, quick links (Pokémon, One Piece, Japanese, Chase cards) | Our own wording, live listing counts, quick links |
| **Card gallery** | Page-turn binder animation of sold cards | A binder-style carousel of recent sales or trending cards (our own build) |
| **Trust badges** | eBay feedback %, cards sold, secure checkout, ships from Sydney | Platform stats: cards sold, verified sellers, buyer protection, tracked Royal Mail |
| **Just listed** | Newest stock | Newest marketplace listings |
| **Popular cards** | Fixed groups (Charizard, Pikachu, Eevee, Mewtwo) | Fixed groups, plus **Trending** based on price moves and views |
| **Reviews** | Copied in from eBay | Our own seller ratings and platform reviews (Trustpilot later) |
| **How orders are handled** | Front and back scans, condition checked by hand, sleeved and toploaded | A **seller listing standard**: front and back photos required, condition guide, packaging rules |
| **Sell to us** | Google Form, paid in cash or store credit | **Sell on our marketplace** as the main route. Optional "sell to us" buylist later |
| **Footer** | Socials, policies, payment logos, trademark notice | Same, plus UK legal pages (see doc 06) |

### Collection page (`/collections/pokemon-singles`)

- **Filters:** price range, set (with counts), rarity, condition (NM, LP, MP, HP), language (EN, JP, CN).
- **Sort:** featured, relevance, best selling, A–Z, price, date.
- **Product card:** image, discount badge, language tag, set, title, condition, rarity, price, Add button.
- 198 pages of results, about 4,750 cards.

**We add:** filters by seller, by graded/raw (and grader and grade), and "price below market". Each card shows its **market price** next to the asking price.

### Product page

- **Fields:** title, set, number, rarity, condition, language, year, price, stock ("Last one").
- Front and back images with zoom.
- Packaging options: Standard, Tracked, Extra Protection.
- Free tracked shipping over $50.

**We split this into two levels:**

1. A **card page** for each printed card. It shows the price history chart and every listing for that card from every seller.
2. A **listing page** for one seller's copy. It shows that seller's photos, the condition and the seller's rating.

This is how Cardmarket and TCGplayer work, and it's what a marketplace needs.

## Keep, change, add

**Keep**
- Clean, card-first design
- Mobile bottom bar
- Front and back photos
- Filters with counts
- Trust signals

**Change**
- Single seller becomes many sellers
- Fixed prices get a live market price shown alongside
- AUD becomes GBP
- Australia Post becomes Royal Mail

**Add**
- Seller accounts and onboarding
- Listing tool
- Price guide and price charts
- Seller payouts
- Platform fees
- Order tracking
- Disputes
- Ratings
- Want lists and price alerts

## IP note

We copy the **structure and features**. We do not copy Trio's logo, wording, photos or code.

- Pokémon, One Piece and similar names and logos are trademarks of their owners.
- We describe cards by name, but we don't use the game logos as our branding.
- The footer needs a "not affiliated with" notice.
