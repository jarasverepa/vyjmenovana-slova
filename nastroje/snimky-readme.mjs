// Snímky obrazovek pro README a dokumentaci (docs/obrazky). Spuštění: node nastroje/snimky-readme.mjs
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { startServer, launch } from '../tests/pomocnik.mjs';

const out = fileURLToPath(new URL('../docs/obrazky', import.meta.url));
mkdirSync(out, { recursive: true });
const now = Date.now();
const demo = {
  player: 'Kanonýr', sound: false, points: 1340,
  medals: { football: { easy: { c60: 6, c80: 5, c100: 3 }, medium: { c60: 4, c80: 2, c100: 0 } }, hockey: { easy: { c60: 3, c80: 1, c100: 0 } } },
  records: [{ date: now - 864e5, points: 38, correct: 33, total: 35, level: 'hard', letters: 'BLM', sport: 'billiards', player: 'Kanonýr' }],
};
const server = await startServer();
const browser = await launch();
for (const theme of ['owl', 'unicorn']) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 1 });
  await ctx.addInitScript((d) => { if (!localStorage.getItem('__s')) { localStorage.clear(); localStorage.setItem('__s', 1); for (const [k, v] of Object.entries(d)) localStorage.setItem('vs.' + k, JSON.stringify(v)); } }, { ...demo, theme });
  const page = await ctx.newPage();
  await page.goto(server.url + '/app/index.html?test');
  const shot = (name) => page.screenshot({ path: join(out, `${name}.png`) });
  if (theme === 'unicorn') { await shot('domu-jednorozec'); await ctx.close(); continue; }
  await shot('domu');
  await page.click('[data-go=medals]'); await shot('medaile'); await page.click('#scr-medals [data-go=home]');
  await page.click('[data-go=setup]');
  await page.$eval('#sport-grid', (el) => el.scrollIntoView({ block: 'center' })); await shot('trenink');
  for (const L of ['B', 'L', 'M']) if (!(await page.$eval(`.letter[data-l=${L}]`, (e) => e.classList.contains('on')))) await page.click(`.letter[data-l=${L}]`);
  await page.click('.level[data-level=medium]'); await page.click('.sport[data-s=bowling]'); await page.click('#btn-start');
  await page.evaluate(() => Anim.frame('bowling', 'goal', 1.4));
  await shot('hra');
  await ctx.close();
}
await browser.close(); await server.close();
console.log('Snímky uloženy do', out);
