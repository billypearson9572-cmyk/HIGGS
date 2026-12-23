// Shared helpers for every prospector script. Frozen interface: add new helpers
// in your own module under scripts/lib/ rather than editing this file.
import { createRequire } from 'node:module';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs/promises';
import path from 'node:path';

const require = createRequire(import.meta.url);
const pexec = promisify(execFile);

/** Absolute path of the skill folder (.claude/skills/prospector). */
export const SKILL_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

/** Where a run keeps its working files. Never inside the repository. */
export const WORK = process.env.PROSPECTOR_WORK || '/tmp/voltara-prospector';

export const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const log = (...a) => console.error('[prospector]', ...a);

/** "Joe's Roofing & Sons Ltd", "Ilkley" -> "joes-roofing-and-sons-ilkley" (max 48 chars). */
export function slugify(name, town = '') {
  const clean = (s) =>
    String(s || '')
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/&/g, ' and ')
      .replace(/['’`]/g, '')
      .toLowerCase()
      .replace(/\b(ltd|limited|llp|plc)\b\.?/g, ' ')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  let base = clean(name);
  const t = clean(town);
  if (t && !base.split('-').includes(t.split('-')[0])) base = `${base}-${t}`;
  return base.slice(0, 48).replace(/-+$/g, '') || 'business';
}

export async function readJson(file, fallback = undefined) {
  try {
    return JSON.parse(await fs.readFile(file, 'utf8'));
  } catch (e) {
    if (fallback !== undefined) return fallback;
    throw e;
  }
}

export async function writeJson(file, data) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, JSON.stringify(data, null, 2) + '\n');
}

export async function exists(file) {
  try {
    await fs.access(file);
    return true;
  } catch {
    return false;
  }
}

/** Minimal flag parser: --key value, --flag, and positional args in `_`. */
export function parseArgs(argv = process.argv.slice(2)) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next === undefined || next.startsWith('--')) out[key] = true;
      else {
        out[key] = next;
        i++;
      }
    } else out._.push(a);
  }
  return out;
}

/**
 * Playwright's Chromium, already pointed at the session proxy when there is one.
 * Uses the pre-installed Playwright; never install another copy.
 */
export async function launchBrowser(opts = {}) {
  const { chromium } = require('playwright');
  const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
  return chromium.launch({ ...(proxy ? { proxy: { server: proxy } } : {}), ...opts });
}

/** A browser context that looks like a UK desktop visitor. Override anything via opts. */
export async function newContext(browser, opts = {}) {
  return browser.newContext({
    locale: 'en-GB',
    timezoneId: 'Europe/London',
    userAgent: UA,
    viewport: { width: 1280, height: 900 },
    ...opts,
  });
}

/**
 * HTTP through curl, which already honours the proxy and CA settings.
 * Returns { status, headers, body }. With `out`, the body is written to that file
 * and `body` is ''. Never throws on HTTP errors; status 0 means the request failed.
 */
export async function curl(url, { method = 'GET', headers = {}, body, bodyFile, out, timeout = 60, follow = true } = {}) {
  const args = ['-sS', '--max-time', String(timeout), '-X', method, '-A', headers['User-Agent'] || UA, '-D', '-'];
  if (follow) args.push('-L');
  for (const [k, v] of Object.entries(headers)) if (k !== 'User-Agent') args.push('-H', `${k}: ${v}`);
  if (bodyFile) args.push('--data-binary', `@${bodyFile}`);
  else if (body !== undefined) args.push('--data-binary', typeof body === 'string' ? body : JSON.stringify(body));
  if (out) {
    await fs.mkdir(path.dirname(out), { recursive: true });
    args.push('-o', out);
  }
  args.push(url);
  try {
    const { stdout } = await pexec('curl', args, { maxBuffer: 256 * 1024 * 1024, encoding: 'buffer' });
    // -D - puts every response's headers (one block per redirect hop) before the body.
    let rest = stdout;
    let head = '';
    for (;;) {
      const text = rest.subarray(0, Math.min(rest.length, 65536)).toString('latin1');
      if (!/^HTTP\/[\d.]+ \d{3}/.test(text)) break;
      const end = text.indexOf('\r\n\r\n');
      if (end === -1) break;
      head = text.slice(0, end);
      rest = rest.subarray(end + 4);
    }
    const status = Number((head.match(/^HTTP\/[\d.]+ (\d{3})/) || [])[1] || 0);
    const hdrs = {};
    for (const line of head.split('\r\n').slice(1)) {
      const i = line.indexOf(':');
      if (i > 0) hdrs[line.slice(0, i).trim().toLowerCase()] = line.slice(i + 1).trim();
    }
    return { status, headers: hdrs, body: out ? '' : rest.toString('utf8') };
  } catch (e) {
    return { status: 0, headers: {}, body: '', error: String(e.stderr || e.message || e).slice(0, 400) };
  }
}

/** Download a URL to a file. Returns { ok, status, bytes, contentType }. */
export async function download(url, file, opts = {}) {
  const r = await curl(url, { ...opts, out: file });
  let bytes = 0;
  try {
    bytes = (await fs.stat(file)).size;
  } catch {}
  const ok = r.status >= 200 && r.status < 300 && bytes > 0;
  if (!ok) await fs.rm(file, { force: true });
  return { ok, status: r.status, bytes, contentType: r.headers['content-type'] || '' };
}

/** UK phone -> { e164: "+447974135352", display: "07974 135352", mobile: true } or null. */
export function ukPhone(raw) {
  if (!raw) return null;
  let d = String(raw).replace(/[^\d+]/g, '');
  if (d.startsWith('+44')) d = '0' + d.slice(3);
  else if (d.startsWith('0044')) d = '0' + d.slice(4);
  else if (d.startsWith('44') && d.length >= 12) d = '0' + d.slice(2);
  d = d.replace(/^00+/, '0');
  if (!/^0\d{9,10}$/.test(d)) return null;
  const mobile = /^07[1-9]/.test(d);
  let display;
  if (mobile || /^0[358]\d{9}$/.test(d)) display = `${d.slice(0, 5)} ${d.slice(5)}`;
  else if (/^02\d/.test(d)) display = `${d.slice(0, 3)} ${d.slice(3, 7)} ${d.slice(7)}`;
  else if (/^01\d1|^011\d/.test(d)) display = `${d.slice(0, 4)} ${d.slice(4, 7)} ${d.slice(7)}`;
  else display = `${d.slice(0, 5)} ${d.slice(5)}`;
  return { e164: '+44' + d.slice(1), display, mobile };
}
