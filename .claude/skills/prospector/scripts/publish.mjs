#!/usr/bin/env node
// publish.mjs: put a checked site into the previews repository, which Vercel serves.
//
//   node scripts/publish.mjs <slug> [--push]          add or update a preview
//   node scripts/publish.mjs <slug> --remove [--push]  take a preview down
//
// The previews repository is a private GitHub repository, checked out at $PROSPECTOR_PREVIEWS:
//   public/<slug>/           the built site (what visitors get at voltaradigital.com/<slug>)
//   public/preview-kit/      Voltara's banner and claim panel, shared by every preview
//   leads/<slug>/            the source of each site (design files, captured facts, the originals it uses):
//                            the code to hand over, and enough to rebuild the site anywhere
//   state/                   rotation, seen list, do-not-contact, tracker (never served)
//   vercel.json              serves public/ only, keeps everything out of search engines
// Vercel deploys the repository on every push, so publishing is a commit. Nothing else is needed.
//
// A site is only published if check.mjs passes. --push runs git add, commit and push in that checkout.
import fs from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { WORK, SKILL_DIR, exists, log, parseArgs, readJson, writeJson } from './lib/common.mjs';

const pexec = promisify(execFile);
const args = parseArgs(); const slug = args._?.[0];
const repo = process.env.PROSPECTOR_PREVIEWS;
if (!slug || !repo) { console.log('Usage: PROSPECTOR_PREVIEWS=<checkout of the previews repo> node scripts/publish.mjs <slug> [--remove] [--push]'); process.exit(2); }
if (!/^[a-z0-9][a-z0-9-]{1,60}$/.test(slug)) { console.error('That is not a usable slug.'); process.exit(2); }
const config = await readJson(path.join(SKILL_DIR, 'config.json'));
const git = (...a) => pexec('git', ['-C', repo, ...a], { maxBuffer: 16e6 });
const pub = path.join(repo, 'public'); const dest = path.join(pub, slug); const src = path.join(WORK, 'sites', slug);
const track = async (event, note = '') => fs.appendFile(path.join(repo, 'state', 'tracker.jsonl'), `${JSON.stringify({ slug, event, at: new Date().toISOString(), ...(note ? { note } : {}) })}\n`);

await fs.mkdir(path.join(repo, 'state'), { recursive: true });
await fs.mkdir(pub, { recursive: true });
// The parts every preview shares, refreshed on each publish so a fix reaches all of them.
await fs.cp(path.join(SKILL_DIR, 'hosting', 'preview-kit'), path.join(pub, 'preview-kit'), { recursive: true });
await fs.copyFile(path.join(SKILL_DIR, 'hosting', 'vercel.json'), path.join(repo, 'vercel.json'));
await fs.copyFile(path.join(SKILL_DIR, 'hosting', '404.html'), path.join(pub, '404.html'));

if (args.remove) {
  await fs.rm(dest, { recursive: true, force: true });
  await fs.rm(path.join(repo, 'leads', slug), { recursive: true, force: true });
  await track('removed');
  log(`publish: removed ${slug}`);
} else {
  if (!(await exists(path.join(src, 'index.html')))) { console.error(`No built site for ${slug}. Run build.mjs first.`); process.exit(1); }
  try { await pexec(process.execPath, [path.join(SKILL_DIR, 'scripts', 'check.mjs'), slug], { env: process.env }); }
  catch (e) { console.error(`Not published: ${slug} does not pass the check.\n${e.stdout || e.message}`); process.exit(1); }
  await fs.rm(dest, { recursive: true, force: true });
  await fs.cp(src, dest, { recursive: true });
  // The source travels with it: design files and the captured facts, without the raw downloads.
  const lead = path.join(WORK, 'leads', slug);
  const d = path.join(repo, 'leads', slug);
  await fs.rm(d, { recursive: true, force: true });
  await fs.cp(path.join(lead, 'design'), path.join(d, 'design'), { recursive: true });
  await fs.copyFile(path.join(lead, 'research.json'), path.join(d, 'research.json'));
  // Only the originals the site uses, so the folder can be rebuilt anywhere: copy it back to
  // $PROSPECTOR_WORK/leads/<slug> and run build.mjs (add --live for the handover version).
  const site = await readJson(path.join(lead, 'design', 'site.json'));
  for (const f of [site.logo, ...(site.photos || []).map((x) => x.file)].filter(Boolean)) {
    await fs.mkdir(path.dirname(path.join(d, f)), { recursive: true });
    await fs.copyFile(path.join(lead, f), path.join(d, f));
  }
  await track('published');
  log(`publish: ${slug} copied into ${repo}`);
}
const url = `${config.hosting.publicOrigin}/${slug}`;
if (args.push) {
  await git('add', '-A');
  const { stdout } = await git('status', '--porcelain');
  if (stdout.trim()) {
    await git('commit', '-q', '-m', `${args.remove ? 'Remove' : 'Publish'} ${slug}`);
    let pushed = false; let last = '';
    for (const wait of [0, 2000, 4000, 8000, 16000]) {
      if (wait) await new Promise((r) => setTimeout(r, wait));
      try { await git('push', '-q', 'origin', 'HEAD'); pushed = true; break; } catch (e) { last = String(e.stderr || e.message).slice(0, 300); }
    }
    if (!pushed) { console.error(`Committed but not pushed: ${last}`); process.exit(1); }
  }
}
console.log(JSON.stringify({ slug, action: args.remove ? 'removed' : 'published', pushed: Boolean(args.push), url, live_after: 'about a minute, once Vercel has deployed the push' }));
