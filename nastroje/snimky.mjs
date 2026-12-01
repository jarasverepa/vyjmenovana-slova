// Snímky obrazovek ve velikosti telefonu pro kontrolu vzhledu.
// Spuštění: node nastroje/snimky.mjs [cílová složka]
import { chromium } from 'playwright-core';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const out = process.argv[2] || fileURLToPath(new URL('../test-results/snimky', import.meta.url));
mkdirSync(out, { recursive: true });
const APP = pathToFileURL(fileURLToPath(new URL('../app/index.html', import.meta.url))).href + '?test';

const now = Date.now();
const demo = {
  player: 'Kanonýr', sound: false, points: 137,
  stickers: { 'být': 3, 'bydlit': 3, 'byt': 3, 'bylina': 2, 'kobyla': 3, 'býk': 1, 'Zbyněk': 3 },
  medals: { football: { easy: { c60: 6, c80: 5, c100: 3 }, medium: { c60: 3, c80: 1, c100: 0 } } },
  records: [
    { date: now - 864e5, points: 38, correct: 33, total: 35, level: 'hard', letters: 'BLM', sport: 'football', player: 'Kanonýr' },
    { date: now - 2 * 864e5, points: 21, correct: 16, total: 16, level: 'medium', letters: 'S', sport: 'hockey', player: 'Kanonýr' },
    { date: now, points: 10, correct: 5, total: 5, level: 'easy', letters: 'Z', sport: 'football', player: 'Kanonýr' },
  ],
};

const browser = await chromium.launch({ channel: 'msedge', headless: true });
for (const theme of ['owl', 'unicorn']) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  await ctx.addInitScript((d) => { if (!localStorage.getItem('__s')) { localStorage.clear(); localStorage.setItem('__s', 1); for (const [k, v] of Object.entries(d)) localStorage.setItem('vs.' + k, JSON.stringify(v)); } }, { ...demo, theme });
  const page = await ctx.newPage();
  await page.goto(APP);
  const shot = (name) => page.screenshot({ path: join(out, `${theme}-${name}.png`) });
  await shot('domu');
  if (await page.isVisible('[data-go=album]')) {
    await page.click('[data-go=album]'); await shot('album');
    await page.click('#scr-album [data-go=home]');
  }
  await page.click('[data-go=records]'); await shot('rekordy');
  await page.click('#scr-records [data-go=home]');
  await page.click('[data-go=medals]'); await shot('medaile');
  await page.click('#scr-medals [data-go=home]');
  await page.click('[data-go=setup]'); await shot('trenink');
  await ctx.close();
}
await browser.close();
console.log('Snímky uloženy do', out);
