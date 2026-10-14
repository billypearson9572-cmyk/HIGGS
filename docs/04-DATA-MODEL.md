# 04 — Data model (first draft)

The database is Postgres on Supabase. All money is stored as **integer pence** (`int`) to avoid rounding errors.

## Catalogue (reference data, the same for everyone)

```
games            id, slug ('pokemon','one-piece'), name
sets             id, game_id, code, name, series, release_date, language, logo_url, total_cards
cards            id, set_id, number, name, rarity, variant ('holo','reverse','1st-ed'...),
                 language, image_url, external_ids jsonb (pokemontcg/justtcg ids), slug
```

## Prices

```
card_prices          card_id, condition, source ('justtcg','cardmarket','marketplace'),
                     price_gbp_pence, raw_price, raw_currency, fx_rate, updated_at
card_price_history   card_id, condition, source, date, price_gbp_pence      -- one row per day
marketplace_stats    card_id, condition, lowest_listing_pence, last_sold_pence,
                     avg_7d_pence, avg_30d_pence, sales_30d               -- calculated
```

## Users and sellers

```
profiles         id (= auth.users.id), username, display_name, avatar_url, role, created_at
addresses        id, user_id, name, line1, line2, city, postcode, country ('GB'), is_default
sellers          user_id, stripe_account_id, charges_enabled, payouts_enabled,
                 tier ('new','standard','pro'), fee_bps, rating_avg, rating_count,
                 dispatch_days, holiday_mode, hmrc_tin, hmrc_dob ... (DAC7/HMRC fields)
```

## Listings

```
listings         id, seller_id, card_id, condition ('NM','LP','MP','HP','DMG'),
                 language, is_graded, grader ('PSA','BGS','CGC','ACE'), grade, cert_number,
                 price_pence, quantity, status ('draft','active','reserved','sold','removed'),
                 notes, created_at, updated_at
listing_photos   id, listing_id, path, kind ('front','back','extra'), position
```

## Cart and orders

```
carts            id, user_id (nullable for guests), session_token
cart_items       cart_id, listing_id, quantity, reserved_until

orders           id, buyer_id, status, subtotal_pence, shipping_pence, total_pence,
                 stripe_payment_intent_id, stripe_charge_id, created_at
order_parts      id, order_id, seller_id, status ('paid','shipped','delivered',
                 'disputed','completed','refunded'), subtotal_pence, shipping_pence,
                 platform_fee_pence, seller_net_pence, shipping_method, tracking_number,
                 shipped_at, delivered_at, payout_release_at, stripe_transfer_id
order_items      id, order_part_id, listing_id, card_id, condition, price_pence, quantity
```

The buyer pays once for the whole `order`. Each seller gets their own `order_part`, which carries its own shipping, fee and payout.

## Trust and other features

```
reviews          id, order_part_id, buyer_id, seller_id, rating 1-5, comment
disputes         id, order_part_id, opened_by, reason, status, resolution, refund_pence
messages         id, order_part_id, sender_id, body, created_at
reports          id, reporter_id, listing_id/user_id, reason, status
wantlist_items   user_id, card_id, max_price_pence, condition_min
price_alerts     user_id, card_id, target_pence, triggered_at
collections      user_id, card_id, condition, quantity, purchase_price_pence  (phase 6)
```

## Row-level security, in short

- Catalogue and prices can be read by anyone.
- Anyone can read `active` listings. Only the owning seller can write their listings.
- Orders can be read by the buyer, the seller (for their own part only) and admins.
- Messages can be read by the two people in the order.
- `sellers.hmrc_*` and Stripe fields can be read only by that seller and admins.
