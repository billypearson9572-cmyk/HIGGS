# Redirect .html duplicates and fix menu links

Not applied. Read the redirects guide in `node_modules/next/dist/docs/` before editing, as AGENTS.md requires, and test on a preview deploy.

## 1. next.config.ts

Add permanent redirects ahead of the existing rewrites, and keep the rewrites for the clean URLs:

```ts
async redirects() {
  if (!newSiteIsLive) return [];
  return [
    { source: "/lead-calculator", destination: "/calculator", permanent: true },
    { source: "/index.html", destination: "/", permanent: true },
    ...redesignPages
      .filter((p) => p !== "index")
      .map((p) => ({ source: `/${p}.html`, destination: `/${p}`, permanent: true })),
  ];
},
```

Then remove the `/:page.html` rewrite. Check that `/v2/services.html` (the rewrite destination) is not itself caught by a redirect.

## 2. public/v2/voltara.js

After the bundle renders, rewrite the menu links so nobody hits the redirect:

```js
whenReady("a[href$='.html'], a[href*='.html#']", function () {
  [].forEach.call(document.querySelectorAll("a[href]"), function (a) {
    var h = a.getAttribute("href");
    if (/^[a-z-]+\.html(#.*)?$/.test(h)) {
      a.setAttribute("href", "/" + h.replace(/^index\.html/, "").replace(/\.html/, ""));
    }
  });
  document.documentElement.lang = "en-GB";
});
```

## Verify

- `curl -sI https://voltaradigital.com/services.html` returns 308 with `location: /services`
- In the browser console, `[...document.links].filter(a => a.href.includes('.html')).length` returns 0
