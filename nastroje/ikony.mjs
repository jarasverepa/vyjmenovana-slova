// Vykreslí ikonu aplikace a úvodní obrazovku (splash) pro Android a ikony webové verze (iPhone).
// Spuštění: node nastroje/ikony.mjs
import { chromium } from 'playwright-core';
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RES = fileURLToPath(new URL('../android/app/src/main/res', import.meta.url));
const BG = '#1d2b7a';

// kreslení na canvas v prohlížeči; vrací PNG jako base64
const DRAW = `
function draw(kind, w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d');
  const s = Math.min(w, h);
  function bg(shape) {
    const g = x.createRadialGradient(w/2, h*0.3, s*0.05, w/2, h/2, s*0.75);
    g.addColorStop(0, '#34479f'); g.addColorStop(1, '#121a52');
    x.fillStyle = g;
    if (shape === 'round') { x.beginPath(); x.arc(w/2, h/2, s/2, 0, 7); x.fill(); }
    else if (shape === 'square') { x.beginPath(); x.roundRect(0, 0, w, h, s*0.18); x.fill(); }
    else x.fillRect(0, 0, w, h);
  }
  // znak: oranžový rámeček tabule, žluté Y a míček
  function mark(cx, cy, size) {
    const r = size * 0.5;
    x.lineWidth = size * 0.07; x.strokeStyle = '#ff8a1f'; x.fillStyle = '#0b1038';
    x.beginPath(); x.roundRect(cx - r, cy - r*0.86, 2*r, 1.72*r, size*0.14); x.fill(); x.stroke();
    x.fillStyle = '#ffd23f'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = '900 ' + Math.round(size*1.05) + 'px Segoe UI, system-ui, sans-serif';
    x.fillText('Y', cx, cy + size*0.05);
    // míček
    const br = size*0.17, bx = cx + r*0.78, by = cy + r*0.7;
    x.fillStyle = '#fff'; x.strokeStyle = '#1a1f4d'; x.lineWidth = br*0.18;
    x.beginPath(); x.arc(bx, by, br, 0, 7); x.fill(); x.stroke();
    x.fillStyle = '#1a1f4d'; x.beginPath(); x.arc(bx, by, br*0.38, 0, 7); x.fill();
  }
  if (kind === 'legacy') { bg('square'); mark(w/2, h/2, s*0.62); }
  if (kind === 'full') { bg('full'); mark(w/2, h/2, s*0.6); }       // iPhone si rohy zakulatí sám
  if (kind === 'maskable') { bg('full'); mark(w/2, h/2, s*0.46); }  // Android v prohlížeči ořízne do kruhu
  if (kind === 'round') { bg('round'); mark(w/2, h/2, s*0.56); }
  if (kind === 'foreground') { mark(w/2, h/2, s*0.42); }   // bezpečná zóna adaptivní ikony
  if (kind === 'splash') {
    bg('full');
    const m = s * 0.34;
    mark(w/2, h/2 - m*0.35, m);
    x.fillStyle = '#ffffff'; x.textAlign = 'center';
    x.font = '900 ' + Math.round(m*0.32) + 'px Segoe UI, system-ui, sans-serif';
    x.fillText('YPSILAND', w/2, h/2 + m*0.75);
  }
  return c.toDataURL('image/png').split(',')[1];
}`;

const pngSize = (file) => { const b = readFileSync(file); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage();
await page.setContent('<html><body></body></html>');
await page.addScriptTag({ content: DRAW });
const render = async (kind, w, h) => Buffer.from(await page.evaluate(([k, a, b]) => draw(k, a, b), [kind, w, h]), 'base64');

let n = 0;
for (const dir of readdirSync(RES)) {
  const d = join(RES, dir);
  for (const [file, kind] of [['ic_launcher.png', 'legacy'], ['ic_launcher_round.png', 'round'], ['ic_launcher_foreground.png', 'foreground'], ['splash.png', 'splash']]) {
    const f = join(d, file);
    if (!existsSync(f)) continue;
    const [w, h] = pngSize(f);
    writeFileSync(f, await render(kind, w, h)); n++;
  }
}
// ikony webové verze (instalace na plochu iPhonu)
const WEB = fileURLToPath(new URL('../app/ikony', import.meta.url));
mkdirSync(WEB, { recursive: true });
for (const [file, kind, size] of [['ikona-180.png', 'full', 180], ['ikona-192.png', 'full', 192], ['ikona-512.png', 'full', 512], ['ikona-maskable-512.png', 'maskable', 512]]) {
  writeFileSync(join(WEB, file), await render(kind, size, size)); n++;
}
// pozadí adaptivní ikony
writeFileSync(join(RES, 'values', 'ic_launcher_background.xml'),
  `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${BG}</color>\n</resources>\n`);
// náhled pro kontrolu
writeFileSync(fileURLToPath(new URL('../test-results/ikona-nahled.png', import.meta.url)), await render('legacy', 192, 192));
writeFileSync(fileURLToPath(new URL('../test-results/splash-nahled.png', import.meta.url)), await render('splash', 480, 800));
await browser.close();
console.log(`Hotovo: ${n} obrázků.`);
