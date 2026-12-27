# Fix kit

| File | Where it goes | Ready to paste |
|---|---|---|
| 01-organization-schema.jsonld | Homepage head and `src/lib/seo.ts` | No: `sameAs` is empty until profiles exist |
| 02-service-schema.jsonld | `/services` head, inside a `<script type="application/ld+json">` tag | Yes |
| 03-llms.txt | Replace `public/llms.txt` | Yes |
| 04-titles-and-descriptions.csv | Head of each page in `public/v2` | Yes, once you approve the wording |
| 05-copy-and-offsite.md | `/services` FAQ and external profiles | No: see TO CONFIRM |
| 06-html-redirects.md | `next.config.ts` and `public/v2/voltara.js` | Yes, test on a preview deploy |

All facts in these files were read from the live site on 2026-12-27. Nothing else was assumed.

## TO CONFIRM

- live social and directory profile URLs for sameAs (none are published on the site)
- registered company name, number and address, if incorporated
- founder name and role as they should appear publicly on /about and as post author
- FAQ answers on website ownership after cancelling and any call or usage limits

## Verify after deploying

- `curl -s https://voltaradigital.com/ | wc -c` is under 2000000
- `curl -s https://voltaradigital.com/llms.txt` shows Markdown links
- Google Rich Results Test on `/` and `/services`
- Re-run `/seo audit https://voltaradigital.com` on 2027-01-26
