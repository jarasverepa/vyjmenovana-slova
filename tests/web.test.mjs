// Webová verze pro iPhone: instalace na plochu (manifest, ikony) a běh bez internetu (offline zásobník).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { startServer } from './pomocnik.mjs';

const APP = fileURLToPath(new URL('../app/', import.meta.url));
const read = (f) => readFileSync(join(APP, f), 'utf8');
const pngSize = (f) => { const b = readFileSync(join(APP, f)); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

test('manifest: název YPSILAND, celá obrazovka, ikony existují ve správné velikosti', () => {
  const m = JSON.parse(read('manifest.webmanifest'));
  assert.equal(m.name, 'YPSILAND');
  assert.equal(m.display, 'standalone');
  assert.equal(m.start_url, './');
  assert.ok(m.icons.length >= 3);
  for (const ic of m.icons) {
    const [w, h] = pngSize(ic.src);
    assert.equal(`${w}x${h}`, ic.sizes, ic.src);
  }
  assert.deepEqual(pngSize('ikony/ikona-180.png'), [180, 180], 'ikona pro plochu iPhonu');
});

test('index.html: odkazy pro instalaci na plochu iPhonu', () => {
  const html = read('index.html');
  for (const s of ['rel="manifest"', 'rel="apple-touch-icon"', 'apple-mobile-web-app-capable', 'viewport-fit=cover', 'apple-mobile-web-app-title" content="YPSILAND"']) {
    assert.ok(html.includes(s), s);
  }
});

test('offline zásobník obsahuje přesně všechny soubory hry', () => {
  const files = [];
  (function walk(dir, rel) {
    for (const n of readdirSync(dir)) {
      const r = rel ? rel + '/' + n : n;
      if (statSync(join(dir, n)).isDirectory()) walk(join(dir, n), r); else if (r !== 'sw.js') files.push(r);
    }
  })(APP, '');
  const list = JSON.parse(read('sw.js').match(/const FILES = (\[[\s\S]*?\]);/)[1]);
  assert.deepEqual(list.filter((f) => f !== './').sort(), files.sort());
  // každý skript, který index.html načítá, je v zásobníku
  for (const [, src] of read('index.html').matchAll(/<script src="([^"]+)"/g)) assert.ok(list.includes(src), src);
});

let server, browser;
before(async () => {
  server = await startServer();
  browser = await chromium.launch({ headless: true, ...(process.env.CI ? {} : { channel: 'msedge' }) });
});
after(async () => { await browser?.close(); await server?.close(); });

test('bez internetu: po prvním otevření se hra spustí i offline a data zůstanou', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(server.url + '/app/');
  await page.evaluate(() => navigator.serviceWorker.ready); // zásobník je nainstalovaný (soubory uložené)
  if (!(await page.evaluate(() => !!navigator.serviceWorker.controller))) await page.reload();
  assert.ok(await page.evaluate(() => !!navigator.serviceWorker.controller), 'offline zásobník převzal stránku');
  // hráč si nastaví přezdívku
  await page.fill('#name-input', 'Offline');
  await page.click('#name-form button[type=submit]');
  // vypnout internet a hru znovu otevřít
  await context.setOffline(true);
  await page.reload();
  await page.waitForSelector('#scr-home.active', { timeout: 10000 });
  assert.equal(await page.textContent('#scr-home h1'), 'YPSILAND');
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('vs.player'))), 'Offline');
  // obrázky a skripty sportů jsou také k dispozici
  assert.ok(await page.evaluate(() => Anim.sports.length) >= 10, 'všechny sporty načtené offline');
  assert.deepEqual(errors, []);
  await context.close();
});
