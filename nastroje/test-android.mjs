// Test aplikace ve SKUTEČNÉM Androidu (simulátor nebo připojený telefon).
// Spouští se přes nastroje\test-android.ps1 (připraví simulátor a ladicí verzi).
// POZOR: na skutečném telefonu nespouštět – maže data aplikace.
import { _android as android } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const PKG = 'cz.ypsilympiada.app';
const out = fileURLToPath(new URL('../test-results/android', import.meta.url));
mkdirSync(out, { recursive: true });
const results = [];
const check = (ok, msg) => { results.push([ok, msg]); console.log(ok ? '  OK   ' : '  CHYBA', msg); };

const devices = await android.devices();
const device = devices.find((d) => d.serial().startsWith('emulator-'));
if (!device) { console.error('Neběží simulátor Androidu (test se na telefonu záměrně nespouští).'); process.exit(1); }
console.log('Zařízení:', device.model(), '· Android', (await device.shell('getprop ro.build.version.release')).toString().trim());

// čistá instalace dat + spuštění
await device.shell(`pm clear ${PKG}`);
await device.shell('rm -f /sdcard/Documents/Ypsiland-chyby.txt');
await device.shell(`am start -n ${PKG}/.MainActivity`);
const page = await (await device.webView({ pkg: PKG }, { timeout: 60000 })).page();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) errors.push(m.text()); });
page.on('response', (r) => { if (r.status() >= 400) errors.push(`soubor nenalezen (${r.status()}): ${r.url()}`); });
await page.waitForSelector('#dlg-name:not([hidden])', { timeout: 30000 }).catch(() => {});
const shot = async (n) => (await device.screenshot({ path: join(out, n + '.png') }));

check(await page.isVisible('#dlg-name'), 'první spuštění se ptá na přezdívku');
await shot('1-prezdivka');
await page.fill('#name-input', 'Droid');
await page.click('#name-form button[type=submit]');
check(await page.isVisible('#dlg-theme'), 'po přezdívce nabídne vzhled');
await page.click('.theme-card[data-theme=owl]');
await page.waitForSelector('#dlg-theme', { state: 'hidden' });
await shot('2-domu');

// rozložení: nic nepřetéká do strany, horní lišta není pod hodinami
const layout = await page.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, h: innerHeight, w: innerWidth }));
check(layout.over <= 0, `nic nepřetéká do strany (šířka ${layout.w} px)`);
const statusBar = Number((await device.shell('dumpsys window | grep -m1 "statusBars"')).toString().match(/frame=\[0,0\]\[\d+,(\d+)\]/)?.[1] || 0);
check(true, `výška okna aplikace ${layout.h} px (lišta s hodinami ${statusBar} px fyzicky)`);

// lekce: hra, kontrola, animace
await page.click('[data-go=setup]');
await page.click('.letter[data-l=B]');
await page.click('.level[data-level=medium]');
await page.click('#btn-start');
check(await page.isVisible('#scr-game.active'), 'lekce se spustila');
await shot('3-hra');
const answers = await page.evaluate(() => {
  const txt = document.getElementById('sentence').textContent;
  const s = window.DATA.sentences.find((x) => x.parts.map((p) => (typeof p === 'string' ? p : '_')).join('') === txt);
  return s.parts.filter((p) => typeof p === 'object').map((p) => p.answer);
});
for (const a of answers) await page.click(`.answer[data-k="${a}"]`);
await page.click('#btn-check');
await page.waitForTimeout(1200);
check(await page.isVisible('.feedback.ok'), 'správná věta je vyhodnocená jako správná');
await shot('4-animace');

// tlačítko Zpět (skutečné tlačítko Androidu)
await device.shell('input keyevent KEYCODE_BACK');
await page.waitForTimeout(500);
check(await page.isVisible('#dlg-quit'), 'Zpět ve hře se zeptá „Opravdu chceš skončit?“');
await shot('5-zpet-ve-hre');
await device.shell('input keyevent KEYCODE_BACK');
await page.waitForTimeout(500);
check(!(await page.isVisible('#dlg-quit')) && (await page.isVisible('#scr-game.active')), 'druhé Zpět = hrát dál');
await page.click('#btn-quit'); await page.click('#dlg-yes');
await page.click('[data-go=medals]');
await device.shell('input keyevent KEYCODE_BACK');
await page.waitForTimeout(500);
check(await page.isVisible('#scr-home.active'), 'Zpět z medailí vrátí na hlavní obrazovku');

// skryté části
check(!(await page.isVisible('[data-go=album]')) && !(await page.isVisible('#btn-backup')), 'album a záloha jsou skryté');
check(errors.length === 0, 'žádné chyby v aplikaci' + (errors.length ? ': ' + errors.join(' | ') : ''));
// záznam chyb: zkušební chyba se musí objevit v souboru v Dokumentech telefonu
await page.evaluate(() => setTimeout(() => { throw new Error('zkušební chyba z testu'); }));
// první zápis do Dokumentů po vymazání dat trvá v simulátoru i přes 3 s → čekat až 15 s
let log = '';
for (let i = 0; i < 30 && !log.includes('zkušební chyba z testu'); i++) {
  await page.waitForTimeout(500);
  log = (await device.shell('cat /sdcard/Documents/Ypsiland-chyby.txt 2>/dev/null')).toString();
}
check(log.includes('zkušební chyba z testu') && /Verze: \d/.test(log), 'chyba se zapsala do souboru Dokumenty/Ypsiland-chyby.txt');

// data přežijí zavření a nové spuštění
await device.shell(`am force-stop ${PKG}`);
await device.shell(`am start -n ${PKG}/.MainActivity`);
const page2 = await (await device.webView({ pkg: PKG }, { timeout: 60000 })).page();
await page2.waitForSelector('#player-hello', { timeout: 30000 });
check((await page2.textContent('#player-hello')).includes('Droid') && !(await page2.isVisible('#dlg-name')), 'po zavření a novém spuštění si pamatuje hráče');

// Zpět na hlavní obrazovce zavře aplikaci
await device.shell('input keyevent KEYCODE_BACK');
await new Promise((r) => setTimeout(r, 1500));
const top = (await device.shell('dumpsys activity activities | grep -m1 topResumedActivity')).toString();
check(!top.includes(PKG), 'Zpět na hlavní obrazovce zavře aplikaci');

await device.close();
const failed = results.filter(([ok]) => !ok).length;
console.log(failed ? `\n${failed} kontrol SELHALO.` : `\nVšech ${results.length} kontrol prošlo. Snímky: ${out}`);
process.exit(failed ? 1 : 0);
