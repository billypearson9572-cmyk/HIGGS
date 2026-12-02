# Outreach: Sellbird config for Voltara

`sellbird.local.yaml` configures [Sellbird](https://github.com/ethanplusai/sellbird)
(open-source cold outreach, AGPL-3.0) to sell the Voltara lead system. It holds
no secrets: credentials go in Sellbird's own `.env`, never here.

## Use

On your own machine (it needs your Claude login, a mailbox and a normal
internet connection, none of which a cloud session has):

```bash
git clone https://github.com/ethanplusai/sellbird.git && cd sellbird
python3.13 -m venv .venv && source .venv/bin/activate && pip install -e .
cp /path/to/HIGGS/scripts/outreach/sellbird.local.yaml .
cp .env.example .env            # add a mailbox and an address checker
sellbird signals --confirm free
sellbird discover               # free, OpenStreetMap
sellbird dashboard              # review; nothing sends until you approve it
```

## What is set, and what to check before sending

- **Selling:** the lead system from `/leads`. First-email offer is the free
  audit; the goal is a reply, not a booked call.
- **Targets:** roofers, plumbers, electricians, builders and dentists in
  Manchester, Leeds, Birmingham and Bristol. A first guess: edit `icp`.
- **Sender:** Billy Pearson, `info@voltaradigital.com`. Cold email from the
  main domain puts its reputation at risk; a separate sending domain is safer.
- **Postal address:** blank. Fill in `compliance.postal_address`.
- **UK law:** PECR treats sole traders and most partnerships as individuals,
  who cannot be cold-emailed without consent. Many trades are sole traders.
  The Precleared check is switched on to hold those back; it sends each new
  address to precleared.dev when a first email is about to go.
- **Limits:** 20 emails a day, approval required for every one.
