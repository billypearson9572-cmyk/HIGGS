# 06 — UK compliance checklist

> This is not legal or tax advice. Have an accountant and a solicitor (or a legal-docs service) check these points before launch. The figures below are correct as far as we know, but confirm them on gov.uk.

## Business and tax

- [ ] **Company structure.** A Ltd company limits personal liability. That matters when you're handling other people's sales.
- [ ] **VAT.**
  - You must register once your taxable turnover goes over the threshold (**£90,000** since April 2024).
  - For a marketplace, your turnover is **your fees**, not the total value of goods sold. For house stock, it's the full sale price.
  - Collectible cards bought from the public may qualify for the **second-hand margin scheme**. Ask an accountant.
- [ ] **Online marketplace VAT rules.**
  - If **overseas sellers** sell goods already in the UK, or consignments of £135 or less are sent into the UK, the marketplace may have to account for the VAT itself.
  - **Simplest at launch: allow UK-based sellers only.**
- [ ] **HMRC digital platform reporting (the UK version of the OECD model rules, in force since 1 January 2024).**
  - Platforms must collect seller details: name, address, date of birth, NI number or UTR/CRN (tax ID), and for businesses, company details.
  - They must report each seller's income to HMRC every year, by **31 January**.
  - There is an exemption for sellers with **fewer than 30 sales and under about €2,000** a year. Check the current figures.
  - We build this into seller onboarding and the `sellers` table (see doc 04).

## Data protection (UK GDPR / Data Protection Act 2018 / PECR)

- [ ] **Register and pay the ICO data protection fee** (around £40–£60 a year for a small business).
- [ ] Privacy policy covering what data is collected and why, plus who processes it: Supabase, Stripe, Vercel, Resend and Royal Mail. Data transfers outside the UK need cover through the UK IDTA or addendum, or adequacy rules. Supabase can host in an **EU region** (eu-west-2 London if available, or Frankfurt).
- [ ] **Cookie banner.** Only strictly necessary cookies run without consent. Analytics and marketing cookies need opt-in.
- [ ] Users can **export their data and delete their account**.
- [ ] Marketing email needs opt-in (PECR).

## Consumer law

- [ ] **Consumer Contracts Regulations.** Buyers get a **14-day cooling-off period** on purchases from **traders**: the house stock and business sellers.
  - **Private sellers** don't owe this right.
  - Each listing must show whether the seller is a private seller or a trader. **This is a legal requirement for online marketplaces.**
- [ ] **Consumer Rights Act 2015.** Goods sold by traders must be as described, so condition grading matters.
- [ ] **DMCC Act 2024.**
  - Price transparency: no hidden fees. Any buyer service fee must be included in the headline price or clearly shown up front.
  - No fake reviews.
  - Subscription rules, if seller subscriptions are added.
- [ ] Clear **Terms of Service**, a **Seller Agreement** (fees, payment hold, banned items, counterfeit policy) and a **Buyer Protection Policy**.

## Online Safety Act 2023

- [ ] User-to-user features (listings, messages, reviews) bring the site into scope.
- [ ] Small services still need:
  - A written **illegal content risk assessment**
  - A way to **report** content
  - Processes to **remove** illegal content
- [ ] Keep it in proportion. Ofcom has guidance for small, low-risk services.

## Trademarks and IP

- [ ] Don't use Pokémon or One Piece logos in our branding. Card names and set names used to describe items are fine.
- [ ] Footer notice: "Pokémon is a trademark of Nintendo / Creatures / GAME FREAK / The Pokémon Company. One Piece is a trademark of Shueisha / Toei / Bandai. [Brand] is not affiliated with or endorsed by them."
- [ ] Counterfeits:
  - Banned
  - Report button on every listing
  - Repeat offenders are banned
  - Photos required for expensive listings

## Pages needed at launch

- Terms of Service
- Seller Agreement
- Buyer Protection
- Privacy Policy
- Cookie Policy
- Returns and Refunds
- Shipping
- Fees
- Prohibited Items
- Contact (with a company address, which is required)
- Accessibility statement (nice to have)
