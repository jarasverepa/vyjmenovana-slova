// Přehled snímků animací (každý sport × výsledek × okamžik) do jednoho obrázku.
// Spuštění: node nastroje/snimky-sportu.mjs [cílový soubor.png] [sporty oddělené čárkou]
import { chromium } from 'playwright-core';
import { pathToFileURL, fileURLToPath } from 'node:url';

const out = process.argv[2] || fileURLToPath(new URL('../test-results/snimky-sportu.png', import.meta.url));
const only = process.argv[3] ? process.argv[3].split(',') : null;
const PAGE = pathToFileURL(fileURLToPath(new URL('../nahledy/sporty.html', import.meta.url))).href;
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage({ viewport: { width: 1500, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(PAGE);
const html = await page.evaluate((only) => {
  Sound.setEnabled(false);
  const c = document.getElementById('stage');
  c.style.width = '360px';
  const sports = only || Anim.sports.slice(3);
  const times = [-1, 0.2, 0.45, 0.8, 1.2, 1.9];
  let h = '<table style="background:#000;color:#fff;font:12px sans-serif">';
  for (const s of sports) for (const o of Anim.outcomes) {
    h += `<tr><td>${s}<br>${o}</td>`;
    for (const t of times) { Anim.frame(s, o, t); h += `<td><img src="${c.toDataURL()}" width="240"><br>${t}</td>`; }
    h += '</tr>';
  }
  return h + '</table>';
}, only);
await page.setContent(html);
await page.screenshot({ path: out, fullPage: true });
await browser.close();
console.log(errors.length ? 'CHYBY: ' + errors.join('\n') : 'bez chyb', out);
