# 05 — Payments and marketplace fees

## Model: Stripe Connect, Express accounts, "separate charges and transfers"

1. Each seller creates a **Stripe Express** account from inside our site. Stripe runs the screens for ID checks, bank details and tax info. We never see or store their bank details.
2. The buyer checks out **once** for a basket with several sellers. We create **one PaymentIntent** on the platform account, linked to the order with a `transfer_group`.
3. The money sits in the platform's Stripe balance. It belongs to the platform until it is transferred, and Stripe holds it, not our bank.
4. The seller ships. A tracking number is required for Tracked services.
5. **Release rule**, whichever comes first:
   - Delivered, plus a **3-day** dispute window
   - **14 days** after dispatch with no dispute (longer for new sellers)

   When it fires, a cron job creates a **Transfer** to the seller of `subtotal + shipping − platform fee`.
6. The seller is then paid out to their bank on Stripe's normal payout schedule.

**Why this way rather than "destination charges"?**
- It handles **baskets with several sellers** in a single payment.
- It lets us **hold the money until delivery**, which protects buyers.
- Note: Stripe limits how long funds can wait between a charge and a transfer. Check the current rules for UK accounts. Our 14–21 day window is well within them.

## Fee structure — DECIDED (draft)

### What the UK competition charges (check before launch; these change)
- **eBay UK:** no selling fees for **private** sellers since late 2024. The **buyer** pays a "Buyer Protection" fee instead. Business sellers pay about 12–13% plus a fixed fee.
- **Vinted:** free for sellers. The buyer pays about £0.70 + 5% protection.
- **Cardmarket:** about 5% from the seller. It's the European standard, but UK use is awkward since Brexit.
- **TCGplayer:** US only. About 10–13% from the seller.

The UK norm is that **private sellers expect to pay little or nothing**. A fee near eBay business rates won't attract sellers. Something around Cardmarket's level will.

### Our fees

| | Fee | Notes |
|---|---|---|
| **Seller fee: singles and sealed** | **5% of the item price** | Minimum 25p per order part. Shipping is not charged |
| **Graded and high-value items** | 5%, **capped at £25 per item** | Keeps £500+ slabs here rather than on eBay |
| **Buyer fee** | **None at launch** | Possible later: a Vinted-style protection fee, shown up front (DMCC Act) |
| **Launch offer** | **0% for the first 3 months** (or the first 100 sellers) | Brings in listings. A marketplace with nothing listed is dead |
| **Minimum basket** | £3 | Stops 50p orders that lose money on card fees |
| **House stock (our own)** | No fee | We earn the full margin. Stripe fees only |

Stripe processing (about 1.5% + 20p on UK cards) is **paid by the platform** out of the 5%.

### Worked examples (estimated Stripe UK rates)

| Order | Seller fee | Stripe fee (approx.) | **Platform net** | Seller receives |
|---|---|---|---|---|
| £3 card + £1 shipping (minimum basket) | 25p (minimum) | about 26p | **about 0p** | £3.75 |
| £10 card + £1.50 shipping | 50p | about 37p | **about 13p** | £11.00 |
| £40 card + £2.50 shipping | £2.00 | about 84p | **about £1.10** | £40.50 |
| £150 booster box + £4 shipping | £7.50 | about £2.51 | **about £5.00** | £146.50 |
| £800 PSA 10 + £8 Special Delivery | £25 (cap) | about £12.32 | **about £12.70** | £783.00 |

**Takeaways:**
- At 5%, the platform keeps roughly **2.5–3.5%** of the order value on mid-sized orders.
- Cheap singles barely break even. That's fine: they bring traffic, and the margin comes from mid-value cards and **our own stock**.
- **We can raise fees later; lowering them is the easy direction.** Start at 5% and review at 6 months against real sales data.
- Possible later: a **Pro seller plan** (for example £9.99/mo for a 3.5% fee, bulk tools and a shop page).

## Refunds and disputes

- **Before the money is released:**
  1. Refund the buyer from the platform balance.
  2. Skip the transfer to the seller.
  3. Return the platform fee as well, as goodwill, or keep it if the seller was at fault.
- **After the money is released:**
  1. Refund the buyer.
  2. Use **Transfer Reversal** to take the money back from the seller's Stripe balance.
- **Chargebacks:** the platform pays first, then recovers the money from the seller through a reversal.
- **Keep evidence for every order:** tracking number, delivery confirmation and photos. Upload them to Stripe disputes.

## Implementation checklist (🤖)

- [ ] `lib/stripe.ts`: server-only client, with keys kept as Vercel environment variables.
- [ ] Onboarding: `accounts.create({type:'express', country:'GB'})`, then `accountLinks.create`. Handle the return and refresh URLs.
- [ ] Webhooks: `account.updated`, `payment_intent.succeeded`, `charge.refunded`, `charge.dispute.created`, `transfer.*`, `payout.failed`.
- [ ] Idempotency keys on every Transfer.
- [ ] Release cron: `api/cron/release-payouts`. It runs hourly, finds `order_parts` past `payout_release_at` with no open dispute, and transfers the money.
- [ ] Seller dashboard: Express dashboard login link, plus our own fee and payout history.
- [ ] Use test mode for everything, and test the Stripe CLI webhook forwarding locally.
