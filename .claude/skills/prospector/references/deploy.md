# Deploying, taking live, taking down

Previews live on Billy's Vercel account, one project per business. They are
never committed to the repository.

## Deploy a preview

1. Project name: `<slug>-preview`, lowercase, hyphens only, under 50 characters.
   Use `list_teams` once per run to get the team, and reuse it.
2. Call the Vercel `create_deployment` tool with:
   - `name` and `project`: the project name
   - `target`: `production` (the production URL of a project is public; the
     per-deployment URLs sit behind Vercel login by default)
   - `projectSettings`: `{ "framework": null }`
   - `files`: one inlined file, `index.html`, `encoding: "utf-8"`
   - `skipAutoDetectionConfirmation`: `"1"`
3. Poll `get_deployment` until the state is `READY`.
4. The public URL is the project's production alias, normally
   `https://<slug>-preview.vercel.app`. Read it from the deployment's aliases
   rather than assuming: if the name was taken, Vercel adds a suffix.
5. Fetch that URL without credentials and confirm the business name is in the
   response. If you get a Vercel login page instead, the project has deployment
   protection covering production: tell Billy and stop for that lead rather than
   switching protection off yourself.

Only a URL that passed step 5 goes into a message or the tracker.

If the first deployment in a run fails for a reason that will hit every lead
(auth, plan limit, policy), stop deploying, finish the rest of the run with the
previews as files, and report it.

## Take a preview down

Do this the moment anyone asks, or when a lead is marked `do-not-contact`.

1. Find the project (`get_project` with `<slug>-preview`).
2. Deleting a project cannot be undone, and the Vercel connector hands back a
   confirmation link rather than deleting silently. Give Billy that link, or if
   he would rather keep the project, deploy a one-line `index.html` saying the
   page has been removed so the URL stops showing the preview straight away.
3. Mark the tracker `taken-down` with today's date.

## Take a claimed preview live

When an owner claims their site and Billy says go:

1. Get the real material from the owner: logo, photos, the exact services and
   wording they want, and their domain (or agree a new one).
2. Rebuild from the preview as the real site: swap the art for their photos,
   remove the concept banner and the claim dialog, remove `noindex`, set a
   proper title and description, add their real enquiry route (this is where
   the growth plan's form, chat and text-back go in).
3. Deploy to a new project named for the business, without `-preview`.
4. Add their domain with `add_project_domain` and give Billy the DNS records to
   pass on. The domain stays in the owner's name; that is part of the offer.
5. Retire the `-preview` project as in "take down".
6. Tracker status: `live`.

Buying a domain, changing DNS on a domain that already serves a site, and
anything that costs money are Billy's decisions. Ask before each.
