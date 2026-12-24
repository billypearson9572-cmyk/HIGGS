# Hosting, handover and take-down

Previews appear at `voltaradigital.com/<business>`. No `vercel.app` address is
ever shown to a business.

## How it fits together

```
voltaradigital.com/<slug>
   main site (this repository, Vercel project "voltara")
   next.config.ts: any path the main site does not have falls through to PREVIEWS_ORIGIN
      -> voltara-previews (private GitHub repository, its own Vercel project)
           public/<slug>/           the built site
           public/preview-kit/      Voltara's banner and claim panel
           leads/<slug>/            design files, captured facts, the originals used: the code to hand over
           state/                   rotation.json, seen.jsonl, do-not-contact.txt, tracker.jsonl (never served)
           vercel.json              serves public/ only, noindex on everything
```

Publishing is a commit to the private repository. Vercel deploys each push in
about a minute. No tokens are stored anywhere.

## One-time setup (needs Billy)

1. Create a private GitHub repository called `voltara-previews`.
2. In Vercel: Add New, Project, import `voltara-previews`. No framework, no
   build command. It gets the address `voltara-previews.vercel.app`. If Vercel
   gives it a different address, set `PREVIEWS_ORIGIN` on the main `voltara`
   project to that address.
3. Merge the branch with the `next.config.ts` rewrite into `main`. Until the
   previews project exists the rewrite only produces Vercel's own not-found
   page for unknown paths, so merge after step 2.
4. Give the cloud environment that runs the scheduled jobs access to both
   repositories.

Check: publish one site, wait a minute, open `voltaradigital.com/<slug>`.

## Handover when a business claims its site

```
cp -r $PROSPECTOR_PREVIEWS/leads/<slug> $PROSPECTOR_WORK/leads/<slug>
node scripts/build.mjs <slug> --live        # -> $PROSPECTOR_WORK/export/<slug>/
```

The export is plain HTML, CSS, JavaScript, fonts and pictures: no banner, no
`noindex`, no Voltara scripts, links relative to the domain root. It can be
hosted anywhere, including a Vercel project on the business's own domain.
Before it goes live: turn on the form (`data.form` in `site.json`: provider
and key), add their Stripe payment link (`data.pay.links`), and have them
read every line.

## Taking a preview down

```
node scripts/publish.mjs <slug> --remove --push
```

Then add their email and domain to `state/do-not-contact.txt` and to
Instantly's blocklist. Same hour, no argument.

## Limits worth knowing

- Vercel's Hobby plan is for non-commercial use. This is commercial. Move the
  team to Pro before volume grows.
- Google's terms do not allow automated collection from Maps. `batch.mjs`
  reads it gently, stops for the day if Google objects, and carries on with
  Thomson Local. Expect interruptions at high volume from a cloud address.
- About a third of small-business websites refuse a plain fetch from a cloud
  address. Those businesses are skipped, not retried.
