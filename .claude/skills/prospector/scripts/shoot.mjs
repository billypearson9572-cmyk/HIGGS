#!/usr/bin/env node
// shoot.mjs: screenshots of a built site, for the designer to look at before anything goes out.
//   node scripts/shoot.mjs <slug> [--port 4173]   -> $PROSPECTOR_WORK/shots/<slug>/{desktop,desktop-top,phone,phone-top}.png
// Also reports console errors, failed requests and sideways overflow.
import path from 'node:path';
import fs from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { WORK, SKILL_DIR, parseArgs, launchBrowser, sleep } from './lib/common.mjs';
const args = parseArgs(); const slug = args._?.[0]; const port = Number(args.port || 4173);
if (!slug) { console.log('Usage: node scripts/shoot.mjs <slug>'); process.exit(2); }
const out = path.join(WORK, 'shots', slug); await fs.mkdir(out, { recursive: true });
const server = spawn(process.execPath, [path.join(SKILL_DIR, 'scripts', 'serve.mjs'), '--port', String(port)], { stdio: 'ignore' });
await sleep(700);
const browser = await launchBrowser({ proxy: undefined });
const report = { slug, problems: [] };
try {
  for (const [name, vp] of [['desktop', { width: 1440, height: 900 }], ['phone', { width: 390, height: 844 }]]) {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: name === 'phone' ? 2 : 1, isMobile: name === 'phone', hasTouch: name === 'phone' });
    const page = await ctx.newPage();
    page.on('console', (m) => m.type() === 'error' && report.problems.push(`${name} console: ${m.text().slice(0, 160)}`));
    page.on('pageerror', (e) => report.problems.push(`${name} error: ${String(e.message).slice(0, 160)}`));
    page.on('requestfailed', (r) => report.problems.push(`${name} failed: ${r.url().slice(0, 120)}`));
    page.on('response', (r) => r.status() >= 400 && report.problems.push(`${name} ${r.status()}: ${r.url().slice(0, 120)}`));
    await page.goto(`http://localhost:${port}/${slug}`, { waitUntil: 'networkidle' });
    await sleep(1600);
    await page.screenshot({ path: path.join(out, `${name}-top.png`) });
    const over = await page.evaluate(() => { const w = document.documentElement.clientWidth; const bad = [...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > w + 1 && getComputedStyle(e).position !== 'fixed').slice(0, 3).map((e) => e.className || e.tagName); return { scroll: document.documentElement.scrollWidth - w, bad }; });
    if (over.scroll > 1) report.problems.push(`${name} overflows sideways by ${over.scroll}px: ${over.bad.join(', ')}`);
    // Scroll through so every reveal has fired, then take the whole page.
    await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { scrollTo({ top: y, behavior: "instant" }); await new Promise((r) => setTimeout(r, 140)); } scrollTo({ top: 0, behavior: "instant" }); });
    await sleep(900);
    await page.screenshot({ path: path.join(out, `${name}.png`), fullPage: true });
    await ctx.close();
  }
} finally { await browser.close(); server.kill(); }
console.log(JSON.stringify({ out, ...report }, null, 1));
