# 07 — Running costs and accounts to set up

## Monthly running costs (estimates; check current pricing)

| Service | Launch | Growing (~10k listings, ~1k orders/mo) |
|---|---|---|
| Vercel | **Pro, about $20/mo**. The Hobby plan doesn't allow commercial use | Pro + usage, about $20–50 |
| Supabase | Free (the project pauses after a week without traffic, so go Pro before launch) | **Pro, about $25/mo** |
| Stripe | No monthly fee. About 1.5% + 20p per UK card payment | Plus Connect: about £2 per active seller per month, plus a small charge per payout |
| Price API (JustTCG or similar) | Free tier | About $20–100/mo depending on the number of calls |
| Pokémon TCG API | Free | Free |
| Resend (email) | Free (3k emails/mo) | About $20/mo |
| Royal Mail Click & Drop | Free to use. Pay per label | Pay per label (a business account gets cheaper rates) |
| Domain | About £10–20 a year | — |
| Search (Meilisearch Cloud or Algolia) | Not needed | About $0–30/mo |
| Sentry and PostHog | Free tiers | Free or low cost |
| ICO fee | About £40–60 a year | — |
| Accountant, legal templates | One-off, about £200–£1,000 | — |
| **Total** | **About £40–60/mo** | **About £120–250/mo** |

## Accounts the owner (👤) needs to create

These are in the business's name, not mine. I'll walk you through each one.

1. **GitHub.** Repository access for the code.
2. **Vercel.** Connect the GitHub repo and add the domain.
3. **Supabase.** Create the project, and choose a London or EU region.
4. **Stripe.** UK business account, then **enable Connect** and fill in the platform profile (marketplace). Approval can take a few days.
5. **Resend.** Verify the domain (DNS records).
6. **Royal Mail Click & Drop.** Business account, plus API key.
7. **Pokémon TCG API key** and **JustTCG API key** (or another price provider).
8. **Domain registrar** (Cloudflare, Namecheap or similar).
9. Later: Google Merchant Center, Meta and TikTok shops, Trustpilot.

API keys go into **Vercel environment variables**. They never go in the code or in chat.

## What I (🤖) can do vs. what I can't

| I can | You need to |
|---|---|
| Write all the code: frontend, backend, database migrations, Stripe integration, cron jobs, emails | Create and own the accounts above, and pass the KYC checks |
| Set up the repo, CI, Supabase schema, environment variable templates | Add secrets to Vercel and Supabase |
| Draft legal page wording and policies | Get it checked by a professional |
| Import card catalogues and build price syncing | Pay for API plans if the free tiers aren't enough |
| Design the UI in the brand's colours | Supply the brand name, logo and photos |
| Write tests, check deploys and fix bugs | Do the real-money test (one live payment and refund) and decide the fee level |
