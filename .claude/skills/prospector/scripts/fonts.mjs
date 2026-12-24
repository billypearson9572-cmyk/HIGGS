#!/usr/bin/env node
// Self-hosted fonts from Fontsource. Metadata comes from the API, files from
// the CDN, and both are cached under WORK/cache/fonts, so a day's run downloads
// each family once and a later run still works if the network does not.
//
//   node scripts/fonts.mjs --family fraunces [--family figtree] --out DIR
//                          [--weights 400,600] [--italic] [--axes wght] [--static]
//                          [--prefix fonts/] [--refresh]
//   -> { files: [{ file, id, family, style, weight, variable, bytes }],
//        css: "@font-face{...}", families: [{ id, family, variable, category }], warnings: [] }
//
// Where the files come from (worked out from the API on 2026-12-23):
//
//   metadata   https://api.fontsource.org/v1/fonts/<id>
//              -> { family, weights, styles, subsets, variable, npmVersion, category, unicodeRange }
//   axes       https://api.fontsource.org/v1/variable/<id>      (404 for a static family)
//              -> { axes: { wght: { min, max }, opsz: {...}, wdth: {...} } }
//   variable   https://cdn.jsdelivr.net/fontsource/fonts/<id>:vf@<version>/latin-<axes>-<style>.woff2
//              <axes> is wght (weight only, the smallest), wdth, opsz, standard or full
//   static     https://cdn.jsdelivr.net/fontsource/fonts/<id>@<version>/latin-<weight>-<style>.woff2
//
// Only the latin subset is fetched. Every rule carries font-display: swap and
// the latin unicode-range, so text shows at once in the fallback face and the
// file is only requested by a page that needs it.
//
// fonts.json, one per direction
// -----------------------------
// Names the families a direction is drawn with. Each role becomes a CSS
// variable: --font-display, --font-text, and --font-<role> for any other role
// a direction adds (for example "mono").
//
//   {
//     "display":  { "id": "fraunces", "weights": "variable", "italic": true, "axes": "opsz" },
//     "text":     { "id": "barlow", "weights": [400, 600] },
//     "fallback": { "display": "Georgia, 'Times New Roman', serif", "text": "'Segoe UI', sans-serif" }
//   }
//
//   id        Fontsource id, the last part of https://fontsource.org/fonts/<id>.
//   weights   "variable", or the list of weights the CSS uses. The first weight
//             listed is the one that is preloaded. A family that has a variable
//             file is always served as that one file, because it covers every
//             weight; the list is what a static family downloads.
//   italic    true to fetch the italic as well. Default false.
//   axes      which variable file: "wght" (default), "wdth", "opsz", "standard"
//             or "full". Bigger files, more control. Ignored for static families.
//   static    true to use static files even when a variable one exists. Worth
//             it when the design uses a single weight.
//   fallback  the rest of the font-family value for each role. Left out, it is
//             chosen from the family's category.
//
// "display" and "text" are required. brief.design.fonts can swap the id of
// either role; the direction's weights, italic and axes still apply, and the
// fallback is chosen again to suit the new family.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WORK, curl, download, exists, log, parseArgs, readJson } from './lib/common.mjs';

const API = 'https://api.fontsource.org/v1';
const CDN = 'https://cdn.jsdelivr.net/fontsource/fonts';
const SUBSET = 'latin';
const META_DAYS = 30;
const AXES = ['wght', 'wdth', 'opsz', 'standard', 'full'];
const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
// What Google and Fontsource both use for "latin". Used when the API gives no range.
const LATIN_RANGE =
  'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD';
// No "system-ui", "Arial" or "Roboto" here: the design lint bans them as a
// display face and should never trip over a fallback.
const FALLBACK = {
  serif: "Georgia, 'Times New Roman', serif",
  'sans-serif': "'Segoe UI', 'Helvetica Neue', Helvetica, sans-serif",
  monospace: "ui-monospace, 'SF Mono', Menlo, Consolas, monospace",
  handwriting: 'cursive',
};

export const defaultCacheDir = () => path.join(WORK, 'cache', 'fonts');

const HELP = `fonts.mjs: fetch self-hostable fonts from Fontsource (latin subset, WOFF2).

Usage:
  node scripts/fonts.mjs --family ID [--family ID ...] --out DIR [options]

Options:
  --family ID        Fontsource id, for example fraunces. Repeat it, or separate ids with commas.
  --out DIR          Where the .woff2 files are copied to.
  --weights 400,600  Weights to fetch for a static family. The first is treated as the main one.
                     Default 400,700. A family with a variable file is fetched as that one file.
  --italic           Fetch the italic as well.
  --axes NAME        Which variable file: wght (default), wdth, opsz, standard, full.
  --static           Use static files even when the family has a variable one.
  --prefix fonts/    What goes in front of each file name in the CSS url(). Default "fonts/".
  --refresh          Ask the API again instead of trusting cached metadata.
  --help             This text.

Prints one JSON document: { files, css, families, warnings }.
Downloads are cached under ${defaultCacheDir()}.
The format of a direction's fonts.json is described at the top of this file.`;

// ---------- metadata ----------

function explainFailure(what, host, r) {
  if (r.status === 404) return `${what}: not found on Fontsource. Check the id at https://fontsource.org/fonts.`;
  if (r.status === 403 || r.status === 407) {
    return `${what}: ${host} answered ${r.status}. If that came from the session proxy it is a policy decision: report it, do not retry.`;
  }
  if (r.status === 0) return `${what}: could not reach ${host} (${r.error || 'no response'}). Check the network, then run it again.`;
  return `${what}: ${host} answered ${r.status}. Try again later.`;
}

async function writeAtomic(file, data) {
  // Several builds may share the cache: never leave a half-written file where another can read it.
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${Math.random().toString(36).slice(2)}.part`;
  await fs.writeFile(tmp, data);
  await fs.rename(tmp, file);
}

/** Everything fonts.mjs needs to know about one family, cached for META_DAYS. */
async function loadMeta(id, { cacheDir, refresh, warnings }) {
  const file = path.join(cacheDir, id, 'meta.json');
  const cached = await readJson(file, null);
  const ageDays = cached ? (Date.now() - Date.parse(cached.fetched_at)) / 864e5 : Infinity;
  if (cached && !refresh && ageDays < META_DAYS) return cached;

  const r = await curl(`${API}/fonts/${id}`, { timeout: 30 });
  let font = null;
  if (r.status === 200) {
    try {
      font = JSON.parse(r.body);
    } catch {
      font = null;
    }
  }
  if (!font || font.id !== id) {
    if (cached) {
      warnings.push(`Could not refresh the details of "${id}" (status ${r.status}). Using the copy cached on ${cached.fetched_at.slice(0, 10)}.`);
      return cached;
    }
    throw new Error(explainFailure(`Font "${id}"`, 'api.fontsource.org', r));
  }
  if (!/^[\w .'&-]{1,80}$/.test(String(font.family))) throw new Error(`Font "${id}": the family name ${JSON.stringify(font.family)} is not safe to put in a stylesheet.`);
  if (!Array.isArray(font.subsets) || !font.subsets.includes(SUBSET)) throw new Error(`Font "${id}" has no latin subset, so it cannot be used for an English site. Choose another family.`);

  let axes = null;
  if (font.variable) {
    const v = await curl(`${API}/variable/${id}`, { timeout: 30 });
    try {
      axes = v.status === 200 ? JSON.parse(v.body).axes || null : null;
    } catch {
      axes = null;
    }
  }
  const range = font.unicodeRange && font.unicodeRange[SUBSET];
  const meta = {
    fetched_at: new Date().toISOString(),
    id,
    family: font.family,
    category: font.category || 'sans-serif',
    version: /^[\w.-]+$/.test(String(font.npmVersion)) ? font.npmVersion : 'latest',
    weights: (font.weights || []).map(Number).filter(Boolean),
    styles: font.styles || ['normal'],
    // "variable" here means: there is a variable file with a weight axis we can use.
    variable: Boolean(font.variable && axes && axes.wght),
    axes,
    range: /^[U+0-9A-Fa-f,\- ]+$/.test(String(range)) ? range : LATIN_RANGE,
  };
  await writeAtomic(file, JSON.stringify(meta, null, 2) + '\n');
  return meta;
}

// ---------- which files a family needs ----------

const nearest = (want, have) => have.reduce((best, w) => (Math.abs(w - want) < Math.abs(best - want) ? w : best), have[0]);

/** A spec from fonts.json (or the command line) -> the files to fetch for that family. */
function planFiles(spec, meta, warnings) {
  const styles = ['normal'];
  if (spec.italic) {
    if (meta.styles.includes('italic')) styles.push('italic');
    else warnings.push(`${meta.family} has no italic. Browsers will slant the upright instead, so avoid italics with it or choose another family.`);
  }

  if (meta.variable && !spec.static) {
    const axes = AXES.includes(spec.axes) ? spec.axes : 'wght';
    if (spec.axes && axes !== spec.axes) warnings.push(`${meta.family}: unknown axes "${spec.axes}", using wght. Choose from ${AXES.join(', ')}.`);
    const wght = meta.axes.wght;
    const wdth = meta.axes.wdth;
    const stretch = wdth && ['wdth', 'standard', 'full'].includes(axes) ? `${Number(wdth.min)}% ${Number(wdth.max)}%` : null;
    return styles.map((style) => ({ key: axes, style, variable: true, weight: `${Number(wght.min)} ${Number(wght.max)}`, stretch }));
  }

  let weights = Array.isArray(spec.weights) ? spec.weights.map(Number).filter(Boolean) : [];
  if (!weights.length) {
    weights = [400, 700];
    if (spec.weights === 'variable') warnings.push(`${meta.family} has no variable file, so the static 400 and 700 are used. List the weights you need in fonts.json.`);
  }
  if (!meta.weights.length) throw new Error(`Font "${meta.id}" lists no weights. Choose another family.`);
  const snapped = [];
  for (const w of weights) {
    const got = nearest(w, meta.weights);
    if (got !== w) warnings.push(`${meta.family} has no weight ${w}. Using ${got}, the nearest it has (${meta.weights.join(', ')}).`);
    if (!snapped.includes(got)) snapped.push(got);
  }
  return styles.flatMap((style) => snapped.map((weight) => ({ key: String(weight), style, variable: false, weight: String(weight), stretch: null })));
}

// ---------- download ----------

async function isWoff2(file) {
  const fh = await fs.open(file, 'r');
  try {
    const { buffer } = await fh.read(Buffer.alloc(4), 0, 4, 0);
    return buffer.toString('latin1') === 'wOF2';
  } finally {
    await fh.close();
  }
}

/** Fetch one URL into the cache. Returns the status: 200 when the file is there (fresh or cached). */
async function fetchInto(url, dest) {
  if (await exists(dest)) return { status: 200, cached: true };
  const tmp = `${dest}.${process.pid}.${Math.random().toString(36).slice(2)}.part`;
  const r = await download(url, tmp, { timeout: 60 });
  if (!r.ok) return { status: r.status, cached: false };
  // An error page saved with a .woff2 name would break every site that used it.
  if (!(await isWoff2(tmp))) {
    await fs.rm(tmp, { force: true });
    return { status: -1, cached: false };
  }
  await fs.rename(tmp, dest);
  return { status: 200, cached: false };
}

/** Get one planned file into the cache, falling back where Fontsource has gaps. Returns its cache path or null. */
async function fetchPlanned(meta, f, cacheDir, warnings) {
  const dir = path.join(cacheDir, meta.id, meta.version);
  const attempts = [];
  if (f.variable) {
    const name = (key) => `${SUBSET}-${key}-${f.style}.woff2`;
    attempts.push({ url: `${CDN}/${meta.id}:vf@${meta.version}/${name(f.key)}`, cache: `vf-${name(f.key)}`, key: f.key });
    // The variable package can lag the static one by a release.
    attempts.push({ url: `${CDN}/${meta.id}:vf@latest/${name(f.key)}`, cache: `vf-${name(f.key)}`, key: f.key });
    if (f.key !== 'wght') attempts.push({ url: `${CDN}/${meta.id}:vf@latest/${name('wght')}`, cache: `vf-${name('wght')}`, key: 'wght' });
  } else {
    const name = `${SUBSET}-${f.key}-${f.style}.woff2`;
    attempts.push({ url: `${CDN}/${meta.id}@${meta.version}/${name}`, cache: name, key: f.key });
    attempts.push({ url: `${CDN}/${meta.id}@latest/${name}`, cache: name, key: f.key });
  }
  let last = null;
  for (const a of attempts) {
    const dest = path.join(dir, a.cache);
    last = await fetchInto(a.url, dest);
    if (last.status === 200) {
      if (a.key !== f.key) {
        warnings.push(`${meta.family} has no "${f.key}" ${f.style} file. Using the weight-only file instead.`);
        f.key = a.key;
        f.stretch = null;
      }
      if (!last.cached) log(`fonts: fetched ${meta.id} ${a.cache}`);
      return dest;
    }
    // A refusal is a policy answer, not a missing file: stop asking.
    if (last.status === 403 || last.status === 407 || last.status === 0) break;
  }
  if (f.style === 'italic' && (last.status === 404 || last.status === -1)) {
    warnings.push(`${meta.family}: the italic file could not be fetched, so italics will be slanted by the browser.`);
    return null;
  }
  const what = `Font file ${meta.id} ${f.key} ${f.style}`;
  if (last.status === -1) throw new Error(`${what}: the download was not a WOFF2 file. Try again later.`);
  throw new Error(explainFailure(what, 'cdn.jsdelivr.net', last));
}

// ---------- the library ----------

const siteFileName = (meta, f) => `${meta.id}-${SUBSET}-${f.key}-${f.style}.woff2`;

function fontFace(meta, f, prefix) {
  return (
    `@font-face{font-family:"${meta.family}";font-style:${f.style};font-weight:${f.weight};` +
    (f.stretch ? `font-stretch:${f.stretch};` : '') +
    `font-display:swap;src:url("${prefix}${f.file}") format("woff2");unicode-range:${meta.range}}`
  );
}

/**
 * Fetch the families in `specs` and copy their files into `outDir`.
 *
 * specs: [{ id, weights, italic, axes, static }]. Two specs with the same id are merged.
 * Returns { files, css, families, warnings }. `files` is in spec order, the
 * upright of each family first, so files[0] is the first family's main file.
 */
export async function fetchFonts(specs, { outDir, prefix = 'fonts/', cacheDir = defaultCacheDir(), refresh = false } = {}) {
  const warnings = [];
  const merged = [];
  for (const s of specs) {
    const id = String(s.id || '').trim().toLowerCase();
    if (!ID.test(id)) throw new Error(`"${s.id}" is not a Fontsource id. Ids look like "fraunces" or "ibm-plex-sans".`);
    const seen = merged.find((m) => m.id === id);
    if (!seen) merged.push({ ...s, id });
    else {
      // The same family in two roles: one download that covers both.
      seen.italic = seen.italic || s.italic;
      if (Array.isArray(seen.weights) && Array.isArray(s.weights)) seen.weights = [...new Set([...seen.weights, ...s.weights])];
      else if (s.weights === 'variable') seen.weights = 'variable';
    }
  }
  if (!merged.length) throw new Error('No font family was named. Pass --family ID, or list the families in fonts.json.');
  if (outDir) await fs.mkdir(outDir, { recursive: true });

  const perFamily = await Promise.all(
    merged.map(async (spec) => {
      const meta = await loadMeta(spec.id, { cacheDir, refresh, warnings });
      const files = [];
      for (const f of planFiles(spec, meta, warnings)) {
        const cached = await fetchPlanned(meta, f, cacheDir, warnings);
        if (!cached) continue;
        const file = siteFileName(meta, f);
        if (outDir) await fs.copyFile(cached, path.join(outDir, file));
        const { size } = await fs.stat(cached);
        files.push({ file, id: meta.id, family: meta.family, style: f.style, weight: f.weight, variable: f.variable, stretch: f.stretch, bytes: size });
      }
      return { meta, files };
    }),
  );

  const files = perFamily.flatMap((p) => p.files);
  const metaById = new Map(perFamily.map((p) => [p.meta.id, p.meta]));
  return {
    files: files.map(({ stretch, ...f }) => f),
    css: files.map((f) => fontFace(metaById.get(f.id), f, prefix)).join('\n'),
    families: perFamily.map((p) => ({ id: p.meta.id, family: p.meta.family, variable: p.files.some((f) => f.variable), category: p.meta.category })),
    warnings,
  };
}

/**
 * Everything newsite.mjs needs for one site: the direction's fonts.json with
 * the brief's overrides applied.
 *
 * Returns { css, vars, files, families, preload, warnings }: `css` is the
 * @font-face rules, `vars` is ":root{--font-display:...;--font-text:...}", and
 * `preload` names the two files worth a <link rel="preload">.
 */
export async function fontsForSite(fontsJson, { overrides = {}, outDir, prefix = 'fonts/', cacheDir, refresh = false } = {}) {
  const cfg = fontsJson && typeof fontsJson === 'object' ? fontsJson : {};
  const roles = Object.keys(cfg).filter((k) => k !== 'fallback' && cfg[k] && typeof cfg[k] === 'object');
  for (const need of ['display', 'text']) {
    if (!roles.includes(need) || !cfg[need].id) throw new Error(`fonts.json has no "${need}" family. It needs { "display": { "id": ... }, "text": { "id": ... } } (see the top of scripts/fonts.mjs).`);
  }
  const fallbacks = cfg.fallback && typeof cfg.fallback === 'object' ? cfg.fallback : {};
  const specs = roles.map((role) => {
    const swap = typeof overrides[role] === 'string' && overrides[role].trim() ? overrides[role].trim().toLowerCase() : null;
    return { role, swapped: Boolean(swap) && swap !== cfg[role].id, ...cfg[role], id: swap || cfg[role].id };
  });

  const got = await fetchFonts(specs, { outDir, prefix, cacheDir: cacheDir || defaultCacheDir(), refresh });
  const family = (id) => got.families.find((f) => f.id === String(id).toLowerCase());

  const vars = specs.map((s) => {
    const fam = family(s.id);
    // A swapped family may be a serif where the direction expected a sans: pick the tail again.
    const tail = !s.swapped && typeof fallbacks[s.role] === 'string' ? fallbacks[s.role] : FALLBACK[fam.category] || FALLBACK['sans-serif'];
    if (/[;{}<>]/.test(tail)) throw new Error(`fonts.json: the fallback for "${s.role}" contains characters that would break the stylesheet.`);
    if (!/^[a-z][a-z0-9-]*$/.test(s.role)) throw new Error(`fonts.json: "${s.role}" is not a usable role name. Use lowercase letters, for example "mono".`);
    return `--font-${s.role}:"${fam.family}", ${tail}`;
  });

  // The two files nearly every page paints with first: the upright display face and the upright text face.
  const preload = [];
  for (const role of ['display', 'text']) {
    const id = specs.find((s) => s.role === role).id.toLowerCase();
    const main = got.files.find((f) => f.id === id && f.style === 'normal');
    if (main && !preload.includes(main.file)) preload.push(main.file);
  }
  return { ...got, vars: `:root{${vars.join(';')}}`, preload };
}

// ---------- command line ----------

/** Every value given for a flag that may be repeated ("--family a --family b,c"). */
function repeated(argv, flag) {
  const out = [];
  argv.forEach((a, i) => {
    if (a === flag && argv[i + 1] && !argv[i + 1].startsWith('--')) out.push(...argv[i + 1].split(','));
  });
  return out.map((s) => s.trim()).filter(Boolean);
}

async function main() {
  const argv = process.argv.slice(2);
  const args = parseArgs(argv);
  if (args.help || args._.includes('-h')) {
    console.log(HELP);
    return;
  }
  const ids = repeated(argv, '--family');
  if (!ids.length) throw new Error('Name at least one family: --family fraunces. Run with --help for the options.');
  if (typeof args.out !== 'string') throw new Error('Say where the files go: --out DIR. Run with --help for the options.');
  const weights = typeof args.weights === 'string' ? args.weights.split(',').map(Number).filter(Boolean) : undefined;
  const specs = ids.map((id) => ({ id, weights, italic: Boolean(args.italic), axes: typeof args.axes === 'string' ? args.axes : undefined, static: Boolean(args.static) }));
  const result = await fetchFonts(specs, {
    outDir: path.resolve(args.out),
    prefix: typeof args.prefix === 'string' ? args.prefix : 'fonts/',
    refresh: Boolean(args.refresh),
  });
  console.log(JSON.stringify(result, null, 2));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.log(JSON.stringify({ error: e.message }));
    process.exit(1);
  });
}
