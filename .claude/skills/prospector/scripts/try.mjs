#!/usr/bin/env node
// try.mjs: press the working parts of a built site and report what happened.
//   node scripts/try.mjs <slug>    exit 1 if any check fails
import path from 'node:path';
import { spawn } from 'node:child_process';
import { SKILL_DIR, parseArgs, launchBrowser, sleep } from './lib/common.mjs';
const args = parseArgs(); const slug = args._?.[0]; const port = Number(args.port || 4174);
if (!slug) { console.log('Usage: node scripts/try.mjs <slug>'); process.exit(2); }
const server = spawn(process.execPath, [path.join(SKILL_DIR, 'scripts', 'serve.mjs'), '--port', String(port)], { stdio: 'ignore' });
await sleep(700);
const browser = await launchBrowser({ proxy: undefined });
const checks = [];
const check = (name, ok, note = '') => checks.push({ name, ok: Boolean(ok), ...(note ? { note } : {}) });
try {
  const url = `http://localhost:${port}/${slug}`;
  // Phone
  let ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  let page = await ctx.newPage();
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url, { waitUntil: 'networkidle' }); await sleep(1200);
  const toggle = page.locator('[data-nav-toggle]').first();
  if (await toggle.count()) {
    await toggle.click(); await sleep(350);
    check('phone menu opens', await page.evaluate(() => document.documentElement.classList.contains('nav-open') && getComputedStyle(document.querySelector('[data-nav]')).visibility === 'visible'));
    await page.locator('[data-nav] a').first().click(); await sleep(500);
    check('phone menu closes on a link', await page.evaluate(() => !document.documentElement.classList.contains('nav-open')));
  }
  const tel = await page.locator('a[href^="tel:"]').evaluateAll((a) => a.map((x) => x.getAttribute('href')));
  check('tap-to-call links', tel.length > 0 && tel.every((t) => /^tel:\+44\d{9,10}$/.test(t)), tel.slice(0, 3).join(' '));
  if (await page.locator('[data-callbar]').count()) {
    await page.evaluate(() => scrollTo(0, innerHeight * 2)); await sleep(700);
    check('call bar shows after the first screen', await page.evaluate(() => document.querySelector('[data-callbar]').classList.contains('is-shown')));
  }
  check('nothing hidden once scrolled', await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 400) { scrollTo({ top: y, behavior: "instant" }); await new Promise((r) => setTimeout(r, 90)); } await new Promise((r) => setTimeout(r, 900)); return [...document.querySelectorAll('[data-reveal]')].every((e) => e.classList.contains('is-in')); }));
  await ctx.close();
  // Desktop
  ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  page = await ctx.newPage(); page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url, { waitUntil: 'networkidle' }); await sleep(2600);
  const ba = page.locator('[data-ba] input[type=range]').first();
  if (await ba.count()) {
    await ba.focus(); for (let i = 0; i < 10; i++) await page.keyboard.press('ArrowRight');
    const pos = await page.evaluate(() => document.querySelector('[data-ba] .ba__frame').style.getPropertyValue('--pos'));
    check('before/after slider moves', pos === '60%', pos);
  }
  const form = page.locator('form[data-form]').first();
  if (await form.count()) {
    await form.scrollIntoViewIfNeeded();
    await form.locator('[type=submit]').click(); await sleep(300);
    check('form refuses an empty send', (await form.locator('[aria-invalid="true"]').count()) > 0);
    for (const el of await form.locator('input[required], textarea[required]').all()) {
      const type = (await el.getAttribute('type')) || ''; const v = await el.getAttribute('data-validate');
      await el.fill(type === 'tel' || v === 'phone' ? '07700 900123' : type === 'email' || v === 'email' ? 'test@example.com' : 'Test Person');
    }
    await form.locator('[type=submit]').click(); await sleep(900);
    check('form shows its thank-you (nothing sent on a preview)', await form.locator('[data-form-success]').isVisible());
  }
  const pay = page.locator('[data-pay]').first();
  if (await pay.count()) {
    await pay.scrollIntoViewIfNeeded(); await pay.click(); await sleep(400);
    check('pay button explains card payments', await page.locator('dialog.vd-panel[open] .vd-panel__note').count());
    await page.keyboard.press('Escape'); await sleep(200);
  }
  await page.evaluate(() => scrollTo(0, 0));
  await page.locator('.vd-banner [data-vd-open="owner"]').click(); await sleep(300);
  check('"Is this your business?" opens the claim panel', await page.locator('dialog.vd-panel[open]').count());
  check('claim panel has the claim and take-down links', (await page.locator('dialog.vd-panel a[href^="mailto:"]').count()) >= 2);
  check('marked as a preview and kept out of search', await page.evaluate(() => /noindex/.test(document.querySelector('meta[name=robots]')?.content || '') && !!document.querySelector('.vd-banner')));
  check('no script errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  await ctx.close();
} finally { await browser.close(); server.kill(); }
const failed = checks.filter((c) => !c.ok);
console.log(JSON.stringify({ slug, passed: checks.length - failed.length, failed: failed.length, checks }, null, 1));
process.exit(failed.length ? 1 : 0);
