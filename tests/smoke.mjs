// End-to-end smoke test for Night Sky Habits, in headless Chromium.
//   1. Serve the folder:  python3 -m http.server 8765
//   2. Run:               node tests/smoke.mjs   (or BASE_URL=https://… node tests/smoke.mjs)        (needs: npm i -D playwright, then npx playwright install chromium)
// Prints one line per check and exits non-zero if any fail.

import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE_URL || 'http://localhost:8765/';
const tmp = mkdtempSync(join(tmpdir(), 'nsh-'));
let failed = 0;
const check = (ok, name, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`); if (!ok) failed++; };

const browser = await chromium.launch();
async function open({ viewport = { width: 1180, height: 820 }, seed, time = new Date(2026, 11, 9, 14, 10), reducedMotion = 'no-preference', sw = 'block' } = {}) {
  const ctx = await browser.newContext({ viewport, reducedMotion, serviceWorkers: sw, acceptDownloads: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  await page.clock.install({ time });
  if (seed !== undefined) await page.addInitScript(s => { if (!sessionStorage.seeded) { localStorage.setItem('nightsky-v1', s); sessionStorage.seeded = 1; } }, seed);
  await page.goto(BASE);
  await page.waitForTimeout(500);
  return { ctx, page, errors };
}
const state = page => page.evaluate(() => JSON.parse(localStorage.getItem('nightsky-v1') || 'null'));

// ---------- 1. first open ----------
{
  const { ctx, page, errors } = await open();
  check(await page.locator('.welcome-panel').isVisible(), 'first open shows the welcome');
  check(await page.locator('#wl-install').isVisible(), 'welcome shows how to install on this device');
  await page.click('#wl-start');
  await page.waitForTimeout(600);
  const s = await state(page);
  check(s?.settings.welcomed === true && s.habits.length === 5, 'examples saved after "Start with example habits"');
  check(!(await page.locator('.welcome').count()), 'welcome closes');
  check(!errors.length, 'no console errors on first open', errors.join(' | '));
  await ctx.close();
}

const habits = [
  { id: 'h1', name: 'Workout', time: '07:00' }, { id: 'h2', name: 'Yoga asanas', time: '07:30' },
  { id: 'h3', name: 'Drink 8 glasses of water', time: '13:00' }, { id: 'h4', name: 'Read 10 pages', time: '22:30' },
  { id: 'h5', name: 'Phone down by midnight', time: '23:45' }].map(h => ({ ...h, archived: false }));
const seedState = (log = {}, extra = {}) => JSON.stringify({ schemaVersion: 2, habits, log, settings: { music: false, tilt: null, welcomed: true }, lastExport: null, ...extra });

// ---------- 2. Tonight: light, undo, full moon ----------
{
  const { ctx, page, errors } = await open({ seed: seedState({ '2026-12-08': ['h1', 'h2'] }) });
  await page.click('.hab[data-id="h2"]');
  await page.waitForTimeout(300);
  check((await page.textContent('#count')).startsWith('1'), 'lighting a habit counts 1/5');
  check(await page.locator('#sky .hs.on[data-id="h2"]').count() === 1, 'its star lights in the sky');
  check((await state(page)).log['2026-12-09']?.includes('h2'), 'tick saved for tonight');
  await page.click('.hab[data-id="h2"]');
  await page.waitForTimeout(300);
  check((await page.textContent('#count')).startsWith('0'), 'tapping again puts the star out');
  for (const id of ['h1', 'h2', 'h3', 'h4', 'h5']) { await page.click(`.hab[data-id="${id}"]`); await page.waitForTimeout(150); }
  await page.locator('.fullmoon .fm-panel').waitFor({ timeout: 6000 });
  const box = await page.locator('.fm-panel').boundingBox();
  check(box.x >= 0 && box.x + box.width <= 1180 && box.y >= 0, 'full-moon panel sits fully on screen');
  await page.mouse.click(10, 10);
  await page.waitForTimeout(800);
  check(!(await page.locator('.fullmoon').count()), 'full-moon panel closes on tap');
  check(!errors.length, 'no console errors on Tonight', errors.join(' | '));
  await ctx.close();
}

// ---------- 3. labels: never cut, never on the moon's path or each other ----------
for (const viewport of [{ width: 360, height: 780 }, { width: 820, height: 1180 }, { width: 1440, height: 900 }]) {
  const long = [...habits, { id: 'h6', name: 'Stretch for ten minutes before bed', time: '22:00', archived: false },
    { id: 'h7', name: 'Journal', time: '22:15', archived: false }, { id: 'h8', name: 'Call family', time: '19:00', archived: false }];
  const { ctx, page } = await open({ viewport, seed: JSON.stringify({ schemaVersion: 2, habits: long, log: {}, settings: { welcomed: true }, lastExport: null }) });
  await page.waitForTimeout(400);
  const r = await page.evaluate(() => {
    const svg = document.getElementById('sky');
    const labels = [...svg.querySelectorAll('.hs-label')].map(t => ({ text: [...t.querySelectorAll('tspan')].map(s => s.textContent).join(' '), b: t.getBoundingClientRect() }));
    const names = [...svg.querySelectorAll('.hs title')].map(t => t.textContent);
    const sb = svg.getBoundingClientRect();
    let overlaps = 0, outside = 0;
    labels.forEach((a, i) => {
      if (a.b.left < sb.left || a.b.right > sb.right || a.b.top < sb.top) outside++;
      labels.slice(i + 1).forEach(c => { if (a.b.left < c.b.right && c.b.left < a.b.right && a.b.top < c.b.bottom && c.b.top < a.b.bottom) overlaps++; });
    });
    return { cut: labels.filter((l, i) => l.text !== names[i] || l.text.includes('…')).length, overlaps, outside, lines: Math.max(...[...svg.querySelectorAll('.hs-label')].map(t => t.childElementCount)) };
  });
  check(r.cut === 0, `labels never cut off (${viewport.width}px)`);
  check(r.overlaps === 0 && r.outside === 0, `labels don't overlap or leave the sky (${viewport.width}px)`, JSON.stringify(r));
  check(r.lines <= 2, `labels use at most two lines (${viewport.width}px)`);
  await ctx.close();
}

// ---------- 4. Week: fix a past day ----------
{
  const { ctx, page } = await open({ seed: seedState() });
  await page.click('.wk-cell[data-id="h3"][data-day="2026-12-06"]');
  check((await state(page)).log['2026-12-06']?.includes('h3'), 'tapping a past night in Week saves it');
  check(await page.locator('.wk-cell.on[data-id="h3"][data-day="2026-12-06"]').count() === 1, 'the cell lights up');
  check((await page.textContent('#stats')).includes('1'), 'lifetime count updates');
  await ctx.close();
}

// ---------- 5. Habits: add, rename, retime, reorder, archive, restore, delete + undo ----------
{
  const { ctx, page } = await open({ seed: seedState({ '2026-12-01': ['h5'] }) });
  await page.click('#add-habit');
  const input = page.locator('#editor .ed-row').last().locator('input[data-f=name]');
  check(await input.evaluate(el => el === document.activeElement), 'new habit name is focused');
  await input.fill('Meditate');
  await input.press('Enter');
  await page.waitForTimeout(200);
  check((await page.textContent('#list')).includes('Meditate'), 'renamed habit appears on Tonight');
  await page.locator('#editor .ed-row').last().locator('input[type=time]').fill('06:15');
  await page.locator('#editor .ed-row').last().locator('input[type=time]').dispatchEvent('change');
  check((await state(page)).habits.at(-1).time === '06:15', 'time change saved');
  await page.locator('#editor .ed-row').last().locator('[data-act=up]').click();
  const order = (await state(page)).habits.map(h => h.name);
  check(order.at(-2) === 'Meditate', 'move up reorders');
  await page.locator('#editor .ed-row[data-id="h5"] [data-act=archive]').click();
  check((await state(page)).habits.find(h => h.id === 'h5').archived, 'archive works');
  check(await page.locator('#archived').isVisible(), 'archived section appears');
  check((await page.textContent('#stats')).includes('1'), 'archived habit stars still count');
  await page.click('#archived summary');
  await page.locator('#archived-list [data-act=restore]').click();
  check(!(await state(page)).habits.find(h => h.id === 'h5').archived, 'restore works');
  await page.locator('#editor .ed-row[data-id="h1"] [data-act=delete]').click();
  check(!(await state(page)).habits.some(h => h.id === 'h1'), 'delete works');
  await page.locator('.toast:not(.out) button').click();
  check((await state(page)).habits.some(h => h.id === 'h1'), 'undo brings it back');
  await ctx.close();
}

// ---------- 6. Backup: export, then import (and a bad file) ----------
{
  const { ctx, page } = await open({ seed: seedState({ '2026-12-07': ['h1', 'h2', 'h3'], '2026-12-08': ['h4'] }) });
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#export')]);
  const file = join(tmp, dl.suggestedFilename());
  await dl.saveAs(file);
  const data = JSON.parse(readFileSync(file, 'utf8'));
  check(dl.suggestedFilename() === 'night-sky-backup-2026-12-09.json', 'export file name', dl.suggestedFilename());
  check(data.app === 'night-sky-habits' && data.habits.length === 5 && data.log['2026-12-07'].length === 3, 'export holds habits and stars');
  check(!!(await state(page)).lastExport, 'last backup time recorded');

  // wipe some data, then restore it
  await page.locator('#editor .ed-row[data-id="h2"] [data-act=delete]').click();
  await page.locator('.wk-cell[data-id="h4"][data-day="2026-12-08"]').click();
  let [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.click('#import')]);
  await chooser.setFiles(file);
  await page.locator('dialog.dlg').waitFor();
  const text = await page.textContent('dialog.dlg');
  check(text.includes('5 habits') && text.includes('4 stars'), 'import shows a summary first', text.replace(/\s+/g, ' ').slice(0, 120));
  await page.click('dialog.dlg [value=ok]');
  await page.waitForTimeout(300);
  const after = await state(page);
  check(after.habits.length === 5 && after.log['2026-12-08']?.includes('h4'), 'import restores everything');

  const bad = join(tmp, 'bad.json');
  writeFileSync(bad, '{"hello":"world"}');
  [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.click('#import')]);
  await chooser.setFiles(bad);
  await page.locator('dialog.dlg').waitFor();
  check((await page.textContent('dialog.dlg')).includes("isn't a Night Sky Habits backup"), 'a wrong file is refused kindly');
  await page.click('dialog.dlg [value=ok]');
  check((await state(page)).habits.length === 5, 'a wrong file changes nothing');
  await ctx.close();
}

// ---------- 7. Music ----------
{
  const { ctx, page, errors } = await open({ seed: seedState() });
  const audio = page.waitForResponse(r => r.url().endsWith('audio/moonrise.mp3'));
  await page.click('#music');
  const res = await audio;
  await page.waitForTimeout(1500);
  check(res.ok(), 'music file loads on tap');
  check(await page.getAttribute('#music', 'aria-pressed') === 'true' && await page.getAttribute('#music-switch', 'aria-checked') === 'true', 'sky button and settings switch both show on');
  check((await state(page)).settings.music === true, 'music choice remembered');
  await page.click('#music-switch');
  check((await state(page)).settings.music === false, 'switch turns it off');
  check(!errors.length, 'no audio errors', errors.join(' | '));
  await ctx.close();
}
{
  const { ctx, page } = await open({ seed: seedState({}, { settings: { music: true, welcomed: true } }) });
  let requested = false;
  page.on('request', r => { if (r.url().endsWith('.mp3')) requested = true; });
  await page.waitForTimeout(1500);
  check(!requested, 'music never autoplays on open, even if left on');
  await ctx.close();
}

// ---------- 8. Old data, day boundary, reduced motion ----------
{
  const old = JSON.stringify({ habits: [{ id: 'h1', name: 'Workout', time: '07:00' }], log: { '2026-12-05': ['h1'] } });
  const { ctx, page } = await open({ seed: old });
  const s = await state(page);
  check(s.schemaVersion === 2 && s.log['2026-12-05'][0] === 'h1' && !(await page.locator('.welcome').count()), 'old single-page data migrates without a welcome');
  check(!!(await page.evaluate(() => localStorage.getItem('nightsky-legacy-backup'))), 'an untouched copy of old data is kept');
  await ctx.close();
}
{
  const { ctx, page } = await open({ seed: seedState(), time: new Date(2026, 11, 10, 1, 30) });
  await page.click('.hab[data-id="h5"]');
  check((await state(page)).log['2026-12-09']?.includes('h5'), '1:30 am still counts for the night before');
  await ctx.close();
}
{
  const { ctx, page, errors } = await open({ seed: seedState(), reducedMotion: 'reduce' });
  for (const id of ['h1', 'h2', 'h3', 'h4', 'h5']) await page.click(`.hab[data-id="${id}"]`);
  await page.waitForTimeout(1200);
  check(!errors.length && (await page.textContent('#count')).startsWith('5'), 'reduced motion works without errors');
  await ctx.close();
}

// ---------- 9. Install and offline ----------
{
  const { ctx, page } = await open({ seed: seedState(), sw: 'allow' });
  const manifest = await page.evaluate(async () => (await fetch('manifest.webmanifest')).json());
  check(manifest.display === 'standalone' && manifest.icons.some(i => i.purpose === 'maskable'), 'manifest is installable');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.waitForTimeout(500);
  await ctx.setOffline(true);
  await page.reload();
  await page.waitForTimeout(800);
  check(await page.locator('.hab').count() === 5, 'opens offline');
  const audioOk = await page.evaluate(async () => (await fetch('audio/moonrise.mp3')).ok);
  check(audioOk, 'music is available offline');
  await ctx.close();
}

// ---------- 10. versions in step ----------
{
  const cfg = readFileSync(new URL('../js/config.js', import.meta.url), 'utf8').match(/APP_VERSION = '([^']+)'/)[1];
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8').match(/VERSION = '([^']+)'/)[1];
  check(cfg === sw, 'APP_VERSION matches the service worker VERSION', `${cfg} / ${sw}`);
  const listed = [...readFileSync(new URL('../sw.js', import.meta.url), 'utf8').matchAll(/'(js\/[a-z]+\.js)'/g)].map(m => m[1]).sort();
  const { readdirSync } = await import('node:fs');
  const actual = readdirSync(new URL('../js/', import.meta.url)).filter(f => f.endsWith('.js')).map(f => 'js/' + f).sort();
  check(JSON.stringify(listed) === JSON.stringify(actual), 'service worker caches every module');
}

await browser.close();
console.log(failed ? `\n${failed} check(s) failed` : '\nAll checks passed');
process.exit(failed ? 1 : 0);
