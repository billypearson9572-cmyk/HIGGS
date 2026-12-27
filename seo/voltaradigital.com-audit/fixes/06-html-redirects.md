# Redirect .html duplicates and fix menu links

Applied on 27 December 2026.

- `next.config.ts`: `/index.html` and each `/<page>.html` now 308 to the clean URL.
- `public/v2/*.html`: every internal link uses the clean URL (`/services`, not `services.html`).

## Verify after deploy

- `curl -sI https://voltaradigital.com/services.html` returns 308 with `location: /services`
- In the browser console, `[...document.links].filter(a => a.href.includes('.html')).length` returns 0
