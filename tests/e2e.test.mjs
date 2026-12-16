// Průchody celou hrou v prohlížeči ve velikosti telefonu.
// Běží dvakrát: v Chromiu (jako Android) a v enginu Safari (jako iPhone, soubor e2e-iphone.mjs → npm run test:iphone).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, launch, IPHONE_UA } from './pomocnik.mjs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { writeFileSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { FEATURES, SPORTS } = createRequire(import.meta.url)('../app/logic.js');
const G_SPORTS = SPORTS.map((s) => s.id);
const SKIP_STICKERS = { skip: !FEATURES.stickers && 'nálepky jsou zatím vypnuté' };
const SKIP_BACKUP = { skip: !FEATURES.backup && 'záloha je zatím vypnutá' };

const IOS = process.env.BROWSER === 'webkit';
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, ...(IOS ? { userAgent: IPHONE_UA } : {}) };
let browser, server, APP;

before(async () => {
  server = await startServer();
  APP = server.url + '/app/index.html?test';
  browser = await launch();
});
after(async () => { await browser?.close(); await server?.close(); });

/** Nová „čistá“ instalace aplikace. preset = uložená data před spuštěním. */
async function open(preset = { player: 'Tester', theme: 'owl', sound: false }, opts = PHONE) {
  const context = await browser.newContext(opts);
  await context.addInitScript((p) => {
    if (localStorage.getItem('__preset')) return; // jen při úplně prvním otevření
    localStorage.clear();
    localStorage.setItem('__preset', '1');
    for (const [k, v] of Object.entries(p)) localStorage.setItem('vs.' + k, JSON.stringify(v));
  }, preset);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(APP);
  return { context, page, errors };
}

async function startLesson(page, letters, level, sport = 'football') {
  await page.click('[data-go=setup]');
  for (const L of await page.$$eval('.letter.on', (els) => els.map((e) => e.dataset.l))) await page.click(`.letter[data-l=${L}]`);
  for (const L of letters) await page.click(`.letter[data-l=${L}]`);
  await page.click(`.level[data-level=${level}]`);
  await page.click(`.sport[data-s=${sport}]`);
  await page.click('#btn-start');
}

/** Odehraje kolo. wrongAt(i) = má se v i-té větě udělat chyba? */
async function playRound(page, wrongAt = () => false) {
  for (let i = 0; await page.isVisible('#scr-game.active'); i++) {
    const ans = await page.evaluate(() => window.__ypsi.answers());
    for (let g = 0; g < ans.length; g++) {
      let a = ans[g];
      if (g === 0 && wrongAt(i)) a = a === 'y' ? 'i' : a === 'i' ? 'y' : a === 'ý' ? 'í' : 'ý';
      await page.click(`.answer[data-k="${a}"]`);
    }
    if (await page.isVisible('#btn-check')) await page.click('#btn-check');
    await page.click('#btn-next');
  }
}

const stored = (page, k) => page.evaluate((key) => JSON.parse(localStorage.getItem('vs.' + key)), k);

test('první spuštění: přezdívka, pak výběr vzhledu; podruhé už se neptá', async () => {
  const { context, page, errors } = await open({ sound: false });
  assert.ok(await page.isVisible('#dlg-name'));
  await page.fill('#name-input', 'Kanonýr');
  await page.click('#name-form button[type=submit]');
  assert.ok(await page.isVisible('#dlg-theme'));
  await page.click('.theme-card[data-theme=unicorn]');
  await page.waitForSelector('#dlg-theme', { state: 'hidden' });
  assert.equal(await page.getAttribute('html', 'data-theme'), 'unicorn');
  assert.match(await page.textContent('#player-hello'), /Kanonýr/);
  await page.reload();
  assert.ok(!(await page.isVisible('#dlg-name')));
  assert.ok(!(await page.isVisible('#dlg-theme')));
  assert.equal(await page.getAttribute('html', 'data-theme'), 'unicorn');
  assert.deepEqual(errors, []);
  await context.close();
});

test('lehká lekce bez chyby: body, ukazatel postupu, prodloužení a zlatá medaile', async () => {
  const { context, page, errors } = await open();
  await startLesson(page, ['B'], 'easy');
  assert.equal(await page.$$eval('.seg', (s) => s.length), 5);
  await playRound(page);
  assert.match(await page.textContent('#res-round'), /5 z 5/);
  assert.match(await page.textContent('#res-events'), /\+10 bodů/);
  assert.equal(await stored(page, 'points'), 10);
  for (let r = 0; r < 2; r++) { await page.click('#btn-overtime'); await playRound(page); }
  assert.match(await page.textContent('#res-total'), /15 z 15/);
  assert.match(await page.textContent('#res-events'), /Nová medaile: Zlato – Fotbal, Lehká/);
  assert.equal(await stored(page, 'points'), 30);
  await page.click('#btn-finish');
  await page.click('[data-go=medals]');
  const cell = await page.textContent('.mt-row:nth-child(2) .mt-cell:nth-of-type(2)');
  assert.ok(cell.includes('🥉') && cell.includes('🥈') && cell.includes('🥇'), `přehled ukáže všechny tři: ${cell}`);
  assert.ok(cell.includes('mistr'), cell);
  assert.deepEqual(errors, []);
  await context.close();
});

test('střední lekce: celá věta, oprava mezery, kontrola a vysvětlení chyb', async () => {
  const { context, page, errors } = await open();
  await startLesson(page, ['L'], 'medium');
  const ans = await page.evaluate(() => window.__ypsi.answers());
  assert.equal(ans.length, 2);
  const wrong = (a) => (a === 'y' ? 'i' : a === 'i' ? 'y' : a === 'ý' ? 'í' : 'ý');
  // doplní obě mezery špatně, pak opraví první klepnutím na ni
  await page.click(`.answer[data-k="${wrong(ans[0])}"]`);
  assert.ok(!(await page.isVisible('#btn-check')), 'kontrola až po doplnění všech mezer');
  assert.ok(!(await page.isVisible('#feedback')), 'bez hodnocení před kontrolou');
  await page.click(`.answer[data-k="${wrong(ans[1])}"]`);
  assert.ok(await page.isVisible('#btn-check'));
  await page.click('#sentence .gap[data-gap="0"]');
  await page.click(`.answer[data-k="${ans[0]}"]`);
  await page.click('#btn-check');
  assert.equal(await page.$$eval('#sentence .gap.ok', (g) => g.length), 1);
  assert.equal(await page.$$eval('#sentence .gap.bad', (g) => g.length), 1);
  assert.equal(await page.$$eval('.fb-item', (g) => g.length), 1);
  assert.match(await page.textContent('.fb-title'), /Skoro! 1 z 2/);
  assert.equal(await page.getAttribute('.seg:first-child', 'class'), 'seg part current');
  assert.deepEqual(errors, []);
  await context.close();
});

test('všechno špatně: povzbudivý nadpis a vysvětlení u každé chyby', async () => {
  const { context, page, errors } = await open();
  await startLesson(page, ['P'], 'hard');
  const ans = await page.evaluate(() => window.__ypsi.answers());
  for (const a of ans) await page.click(`.answer[data-k="${a === 'y' ? 'i' : a === 'i' ? 'y' : a === 'ý' ? 'í' : 'ý'}"]`);
  await page.click('#btn-check');
  assert.match(await page.textContent('.fb-title'), /Tahle byla zrádná/);
  assert.equal(await page.$$eval('.fb-item', (g) => g.length), ans.length);
  assert.deepEqual(errors, []);
  await context.close();
});

test('odemknutí hokeje po překročení 100 bodů; zamčený sport nejde vybrat', async () => {
  const { context, page, errors } = await open({ player: 'T', theme: 'owl', sound: false, points: 95 });
  await page.click('[data-go=setup]');
  assert.ok(await page.$eval('.sport[data-s=hockey]', (b) => b.classList.contains('locked')));
  await page.click('.sport[data-s=hockey]');
  assert.ok(await page.$eval('.sport[data-s=football]', (b) => b.classList.contains('on')), 'zůstává fotbal');
  await page.click('[data-go=home]');
  await startLesson(page, ['S'], 'easy');
  await playRound(page);
  assert.match(await page.textContent('#res-events'), /Odemkl se nový sport: 🏒 Hokej/);
  await page.click('#btn-finish');
  await page.click('[data-go=setup]');
  assert.ok(!(await page.$eval('.sport[data-s=hockey]', (b) => b.classList.contains('locked'))));
  assert.deepEqual(errors, []);
  await context.close();
});

test('body a medaile vydrží zavření a nové otevření aplikace', async () => {
  const { context, page } = await open();
  await startLesson(page, ['M'], 'easy');
  await playRound(page, (i) => i === 0);
  const pts = await stored(page, 'points');
  assert.equal(pts, 4);
  await page.close();
  const page2 = await context.newPage();
  await page2.goto(APP);
  assert.match(await page2.textContent('#home-points'), /4 body/);
  await startLesson(page2, ['M'], 'easy');
  await playRound(page2);
  assert.equal(await stored(page2, 'points'), 14);
  const medals = await stored(page2, 'medals');
  assert.deepEqual(medals.football.easy, { c60: 2, c80: 2, c100: 1 });
  await context.close();
});

test('ukončení rozehraného kola nepřičte body', async () => {
  const { context, page } = await open();
  await startLesson(page, ['V'], 'easy');
  const ans = await page.evaluate(() => window.__ypsi.answers());
  await page.click(`.answer[data-k="${ans[0]}"]`);
  await page.click('#btn-quit');
  await page.click('#dlg-yes');
  assert.ok(await page.isVisible('#scr-home.active'));
  assert.equal(await stored(page, 'points'), null);
  await context.close();
});

test('zalamování: žádné slovo ze všech vět se nerozdělí a nic nepřeteče (šířka 320 px)', async () => {
  const { context, page, errors } = await open(undefined, { ...PHONE, viewport: { width: 320, height: 640 } });
  const result = await page.evaluate(() => {
    const bad = [];
    for (const s of window.DATA.sentences) {
      window.__ypsi.show([s.id], s.level);
      const box = document.getElementById('sentence');
      for (const w of box.querySelectorAll('.w')) {
        const tops = new Set([...w.getClientRects()].map((r) => Math.round(r.top)));
        if (tops.size > 1) bad.push(`${s.id}: „${w.textContent}“ rozděleno`);
      }
      if (box.scrollWidth > box.clientWidth + 1) bad.push(`${s.id}: přetéká`);
    }
    return bad;
  });
  assert.deepEqual(result, []);
  assert.deepEqual(errors, []);
  await context.close();
});

test('žádná obrazovka se na úzkém telefonu neposouvá do strany', async () => {
  const { context, page, errors } = await open(undefined, { ...PHONE, viewport: { width: 320, height: 640 } });
  const check = async (name) => {
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(over <= 0, `${name}: přetéká o ${over} px`);
  };
  await check('domů');
  await page.click('[data-go=setup]'); await check('trénink');
  await page.click('[data-go=home]'); await page.click('[data-go=medals]'); await check('medaile');
  await page.click('#scr-medals [data-go=home]'); await page.click('[data-go=words]'); await check('slova');
  await page.click('#scr-words [data-go=home]');
  await startLesson(page, ['B', 'L', 'M', 'P', 'S', 'V', 'Z'], 'hard', 'football');
  await check('hra');
  await playRound(page, () => true);
  await check('výsledek');
  assert.deepEqual(errors, []);
  await context.close();
});

test('album a rekordy: zobrazení postupu, zápis lekcí seřazených podle bodů', SKIP_STICKERS, async () => {
  const { context, page, errors } = await open({ player: 'Tester', theme: 'owl', sound: false, stickers: { brzy: 3, jazyk: 1 } });
  await startLesson(page, ['Z'], 'easy');
  await playRound(page);
  assert.match(await page.textContent('#res-events'), /1\. místo v tabulce rekordů/);
  await page.click('#btn-overtime');
  await playRound(page, (i) => i < 2); // 2 chyby
  await page.click('#btn-finish');
  const prog = await stored(page, 'stickers');
  const got = ['brzy', 'jazyk', 'nazývat (se)', 'Ruzyně'].filter((w) => prog[w] >= 3);
  assert.ok(got.includes('brzy'));
  await page.click('[data-go=album]');
  await page.click('#album-tabs .tab[data-l=Z]');
  assert.equal(await page.$$eval('#album-page .sticker:not(.master)', (s) => s.length), 4);
  assert.equal(await page.$$eval('#album-page .sticker.got', (s) => s.length), got.length);
  assert.match(await page.textContent('#album-tabs .tab[data-l=Z]'), new RegExp(`${got.length}/4`));
  await page.click('#scr-album [data-go=home]');
  await page.click('[data-go=records]');
  // první kolo + prodloužení = jeden trénink (10 + 3 body)
  assert.equal(await page.$$eval('#record-list li', (l) => l.length), 1);
  assert.match(await page.textContent('#record-list li:first-child'), /Tester · 8 z 10/);
  assert.match(await page.textContent('#record-list li:first-child'), /13 ⭐/);
  assert.match(await page.textContent('#record-list li:first-child'), /1 lekce \+ 1× prodloužení/);
  assert.deepEqual(errors, []);
  await context.close();
});

test('nálepky a celá stránka se oznámí na konci lekce', SKIP_STICKERS, async () => {
  // všechna slova Z mají 2 ze 3; těžká lekce Z obsahuje všech 10 těžkých vět Z = všechna 4 slova
  const { context, page, errors } = await open({
    player: 'T', theme: 'owl', sound: false,
    stickers: { brzy: 2, jazyk: 2, 'nazývat (se)': 2, 'Ruzyně': 2 },
  });
  await startLesson(page, ['Z'], 'hard');
  await playRound(page);
  const ev = await page.textContent('#res-events');
  assert.match(ev, /Nové nálepky: .*brzy/);
  assert.match(ev, /Celá stránka Z v albu/);
  await page.click('#btn-finish');
  await page.click('[data-go=album]');
  await page.click('#album-tabs .tab[data-l=Z]');
  assert.match(await page.textContent('.sticker.master'), /Mistr písmene Z!/);
  assert.deepEqual(errors, []);
  await context.close();
});

test('chytrý výběr: věta s chybou se po 2 dnech vrátí a po správné odpovědi přestane', async () => {
  const now = Date.now(), DAY = 864e5;
  const history = {};
  for (let i = 1; i <= 25; i++) history[`B-easy-${i}`] = { seen: now - DAY, due: null };
  history['B-easy-7'] = { seen: now - 3 * DAY, due: now - DAY };
  const { context, page, errors } = await open({ player: 'T', theme: 'owl', sound: false, history });
  await startLesson(page, ['B'], 'easy');
  assert.ok((await page.evaluate(() => window.__ypsi.lessonIds())).includes('B-easy-7'));
  await playRound(page);
  const h = await stored(page, 'history');
  assert.equal(h['B-easy-7'].due, null);
  assert.ok(h['B-easy-7'].seen > now - 60000);
  assert.deepEqual(errors, []);
  await context.close();
});

test('chytrý výběr: nejdřív věty, které dítě ještě nevidělo', async () => {
  const now = Date.now(), DAY = 864e5;
  const history = {};
  for (let i = 1; i <= 105; i++) if (i > 5) history[`S-easy-${i}`] = { seen: now - DAY, due: null };
  const { context, page } = await open({ player: 'T', theme: 'owl', sound: false, history });
  await startLesson(page, ['S'], 'easy');
  const ids = await page.evaluate(() => window.__ypsi.lessonIds());
  // neviděné jsou S-easy-1..5 (všechny s „y“); lehká lekce si jednu vymění za větu s „i“
  assert.ok(ids.filter((id) => /^S-easy-[1-5]$/.test(id)).length >= 4, ids.join(','));
  await context.close();
});

test('rekordy: prodloužení se sčítá do jednoho řádku, nový trénink je nový řádek', async () => {
  const { context, page, errors } = await open();
  await startLesson(page, ['B'], 'easy');
  await playRound(page);                                   // 10 bodů
  await page.click('#btn-overtime'); await playRound(page); // +10
  await page.click('#btn-overtime'); await playRound(page, (i) => i === 0); // +4
  assert.match(await page.textContent('#res-events'), /Trénink s prodloužením \(24 bodů\)/);
  await page.click('#btn-finish');
  await startLesson(page, ['B'], 'easy');
  await playRound(page);                                   // nový trénink: 10 bodů
  await page.click('#btn-finish');
  const recs = await stored(page, 'records');
  assert.deepEqual(recs.map((r) => [r.points, r.rounds, r.correct, r.total]), [[24, 3, 14, 15], [10, 1, 5, 5]]);
  await page.click('[data-go=records]');
  assert.match(await page.textContent('#record-list li:first-child'), /1 lekce \+ 2× prodloužení/);
  assert.ok(!(await page.textContent('#record-list li:nth-child(2)')).includes('prodloužení'));
  assert.deepEqual(errors, []);
  await context.close();
});

test('rekordy: přerušené prodloužení se nezapočítá, předchozí kola zůstanou', async () => {
  const { context, page } = await open();
  await startLesson(page, ['L'], 'easy');
  await playRound(page);
  await page.click('#btn-overtime');
  const a = await page.evaluate(() => window.__ypsi.answers());
  await page.click(`.answer[data-k="${a[0]}"]`);
  await page.click('#btn-quit'); await page.click('#dlg-yes');
  const recs = await stored(page, 'records');
  assert.deepEqual(recs.map((r) => [r.points, r.rounds]), [[10, 1]]);
  assert.equal(await stored(page, 'points'), 10);
  await context.close();
});

test('záloha: uložení do souboru a obnovení na „novém telefonu“', SKIP_BACKUP, async () => {
  const { context, page, errors } = await open({
    player: 'Kanonýr', theme: 'unicorn', sound: false, points: 77,
    stickers: { 'být': 3 }, medals: { football: { easy: { c60: 3, c80: 0, c100: 0 } } },
  });
  await page.click('#btn-backup');
  // zachytit stahovaný soubor přímo v aplikaci (místo skutečného stažení)
  await page.evaluate(() => {
    HTMLAnchorElement.prototype.click = function () { window.__dl = { name: this.download, href: this.href }; };
  });
  await page.click('#btn-export');
  const dl = await page.evaluate(async () => ({ name: window.__dl.name, text: await (await fetch(window.__dl.href)).text() }));
  assert.match(dl.name, /^ypsiland-zaloha-kanonyr-\d{4}-\d{2}-\d{2}\.json$/);
  const file = join(tmpdir(), 'ypsi-zaloha-test.json');
  writeFileSync(file, dl.text);
  assert.match(await page.textContent('#backup-status'), /Záloha uložena/);
  await context.close();

  // nové zařízení: prázdná aplikace
  const fresh = await open({ player: 'Nový', theme: 'owl', sound: false });
  await fresh.page.click('#btn-backup');
  await fresh.page.setInputFiles('#import-file', file);
  await fresh.page.waitForSelector('#dlg-restore', { state: 'visible' });
  assert.match(await fresh.page.textContent('#restore-summary'), /Kanonýr · ⭐ 77 bodů · 🏅 1 medailí · 🌟 1 nálepek/);
  await fresh.page.click('#restore-yes', { noWaitAfter: true });
  await fresh.page.waitForFunction(() => /77/.test(document.getElementById('home-points').textContent));
  assert.match(await fresh.page.textContent('#home-points'), /77 bodů/);
  assert.match(await fresh.page.textContent('#player-hello'), /Kanonýr/);
  assert.equal(await fresh.page.getAttribute('html', 'data-theme'), 'unicorn');
  assert.deepEqual(errors.concat(fresh.errors), []);
  await fresh.context.close();
});

test('záloha: špatný soubor se odmítne a nic se nezmění', SKIP_BACKUP, async () => {
  const { context, page } = await open({ player: 'T', theme: 'owl', sound: false, points: 5 });
  await page.click('#btn-backup');
  await page.setInputFiles('#import-file', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"app":"neco-jineho"}') });
  await page.waitForSelector('#backup-status.err');
  assert.match(await page.textContent('#backup-status'), /není záloha hry YPSILAND/);
  assert.ok(!(await page.isVisible('#dlg-restore')));
  assert.equal(await stored(page, 'points'), 5);
  await context.close();
});

test('vypnuté části: nálepky a záloha nejsou vidět a nálepky se nesbírají (starý postup zůstane)', async () => {
  const { context, page, errors } = await open({ player: 'T', theme: 'owl', sound: false, stickers: { 'být': 2 } });
  if (!FEATURES.stickers) {
    assert.ok(!(await page.isVisible('[data-go=album]')), 'tlačítko Album skryté');
    await startLesson(page, ['B'], 'hard');
    await playRound(page);
    assert.ok(!(await page.textContent('#res-events')).includes('nálepk'));
    assert.deepEqual(await stored(page, 'stickers'), { 'být': 2 }, 'postup se nesmazal ani nezměnil');
    await page.click('#btn-finish');
  }
  if (!FEATURES.backup) assert.ok(!(await page.isVisible('#btn-backup')), 'tlačítko Záloha skryté');
  assert.deepEqual(errors, []);
  await context.close();
});

test('tlačítko Zpět: dialog zavře, ve hře se zeptá, jinde vrátí domů, doma zavře aplikaci', async () => {
  const { context, page, errors } = await open();
  const back = () => page.evaluate(() => window.__ypsi.back());
  assert.equal(await back(), 'exit', 'na hlavní obrazovce zavře aplikaci');
  await page.click('[data-go=medals]');
  assert.equal(await back(), 'home');
  assert.ok(await page.isVisible('#scr-home.active'));
  await page.click('#btn-theme');
  assert.equal(await back(), 'dialog');
  assert.ok(!(await page.isVisible('#dlg-theme')));
  await startLesson(page, ['B'], 'easy');
  assert.equal(await back(), 'quit?');
  assert.ok(await page.isVisible('#dlg-quit'));
  assert.equal(await back(), 'dialog', 'druhé Zpět = hrát dál');
  assert.ok(await page.isVisible('#scr-game.active'));
  await playRound(page);
  assert.ok(await page.isVisible('#scr-result.active'));
  assert.equal(await back(), 'home', 'z výsledku domů');
  assert.match(await page.textContent('#home-points'), /10 bodů/);
  assert.deepEqual(errors, []);
  await context.close();
});

test('prostředí Androidu (napodobené): spuštění funguje, Zpět je napojené, doma zavře aplikaci', async () => {
  const context = await browser.newContext(PHONE);
  // napodobení Capacitoru v Androidu: stejné rozhraní jako skutečná aplikace (Capacitor.Plugins)
  await context.addInitScript(() => {
    localStorage.clear();
    window.__calls = [];
    const App = {
      addListener: (ev, fn) => { window.__calls.push('listen:' + ev); window.__backFn = fn; return Promise.resolve({ remove() {} }); },
      exitApp: () => { window.__calls.push('exit'); return Promise.resolve(); },
    };
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: { App } };
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(APP);
  assert.ok(await page.isVisible('#dlg-name'), 'první spuštění se ptá na přezdívku');
  await page.fill('#name-input', 'Droid');
  await page.click('#name-form button[type=submit]');
  assert.ok(await page.isVisible('#dlg-theme'), 'pak nabídne vzhled');
  await page.click('.theme-card[data-theme=owl]');
  await page.waitForSelector('#dlg-theme', { state: 'hidden' });
  assert.ok((await page.evaluate(() => window.__calls)).includes('listen:backButton'));
  await page.click('[data-go=medals]');
  await page.evaluate(() => window.__backFn());
  assert.ok(await page.isVisible('#scr-home.active'));
  await page.evaluate(() => window.__backFn());
  assert.ok((await page.evaluate(() => window.__calls)).includes('exit'), 'doma Zpět zavře aplikaci');
  assert.deepEqual(errors, []);
  await context.close();
});

test('aktualizace: data dítěte z verze 1.1 nová verze přečte a nic neztratí', async () => {
  const v11 = JSON.parse(readFileSync(new URL('./fixtures/data-v1.1.json', import.meta.url), 'utf8'));
  delete v11._popis;
  const { context, page, errors } = await open(v11);
  assert.ok(!(await page.isVisible('#dlg-name')), 'neptá se znovu na přezdívku');
  assert.match(await page.textContent('#player-hello'), /Kanonýr/);
  assert.equal(await page.getAttribute('html', 'data-theme'), 'unicorn');
  assert.match(await page.textContent('#home-points'), /187 bodů/);
  await page.click('[data-go=medals]');
  const football = await page.textContent('.mt-row:nth-child(2)');
  assert.ok(football.includes('🥇') && football.includes('🥈'), football);
  await page.click('#scr-medals [data-go=home]');
  await page.click('[data-go=records]');
  assert.equal(await page.$$eval('#record-list li', (l) => l.length), 2);
  assert.match(await page.textContent('#record-list li:first-child'), /1 lekce \+ 2× prodloužení/);
  await page.click('#scr-records [data-go=home]');
  await page.click('[data-go=setup]');
  assert.deepEqual(await page.$$eval('.letter.on', (e) => e.map((x) => x.dataset.l)), ['B', 'S']);
  assert.ok(await page.$eval('.level[data-level=medium]', (b) => b.classList.contains('on')));
  assert.ok(await page.$eval('.sport[data-s=hockey]', (b) => b.classList.contains('on')));
  // chytrý výběr pokračuje: věta s chybou z 1.1, která už dozrála, přijde na řadu
  await page.click('#btn-start');
  assert.ok((await page.evaluate(() => window.__ypsi.lessonIds())).includes('B-medium-3'));
  assert.equal(await stored(page, 'dataVersion'), 1);
  assert.deepEqual(await stored(page, 'stickers'), v11.stickers, 'nasbírané nálepky zůstaly');
  assert.deepEqual(await page.evaluate(() => window.ErrorLog.entries()), []);
  assert.deepEqual(errors, []);
  await context.close();
});

test('poškozená data: aplikace se spustí, vadné položky nahradí a zapíše to do záznamu chyb', async () => {
  const { context, page, errors } = await open({ player: 'T', theme: 'owl', sound: false, points: 'abc', records: 'x' });
  assert.match(await page.textContent('#home-points'), /0 bodů/);
  await page.click('[data-go=records]');
  assert.match(await page.textContent('#record-list'), /Zatím žádné rekordy/);
  const log = await page.evaluate(() => window.ErrorLog.entries());
  assert.equal(log.length, 1);
  assert.match(log[0].msg, /points, records/);
  assert.deepEqual(errors, []);
  await context.close();
});

test('záznam chyb: zachytí chybu, v Androidu ji zapíše do souboru v Dokumentech', async () => {
  const context = await browser.newContext(PHONE);
  await context.addInitScript(() => {
    localStorage.clear();
    localStorage.setItem('vs.player', '"T"'); localStorage.setItem('vs.theme', '"owl"');
    window.__files = [];
    const Filesystem = {
      writeFile: (o) => {
        if (window.__denyDocuments && o.directory === 'DOCUMENTS') return Promise.reject(new Error('bez přístupu'));
        window.__files.push(o); return Promise.resolve({ uri: 'file://' + o.path });
      },
    };
    const App = { addListener: () => Promise.resolve({ remove() {} }), exitApp() {} };
    window.Capacitor = { isNativePlatform: () => true, Plugins: { App, Filesystem } };
  });
  const page = await context.newPage();
  await page.goto(APP);
  await page.evaluate(() => setTimeout(() => { throw new Error('zkušební chyba 1'); }));
  await page.waitForFunction(() => window.__files.length >= 1);
  let f = await page.evaluate(() => window.__files.at(-1));
  assert.equal(f.directory, 'DOCUMENTS');
  assert.equal(f.path, 'Ypsiland-chyby.txt');
  assert.match(f.data, /zkušební chyba 1/);
  assert.match(f.data, /Verze: 1\.\d+ \(\d+\)/);
  // starší Android bez přístupu do Dokumentů → složka aplikace
  await page.evaluate(() => { window.__denyDocuments = true; Promise.reject(new Error('zkušební chyba 2')); });
  await page.waitForFunction(() => window.__files.some((x) => x.directory === 'EXTERNAL'));
  f = await page.evaluate(() => window.__files.at(-1));
  assert.equal(f.directory, 'EXTERNAL');
  assert.ok(f.data.includes('zkušební chyba 1') && f.data.includes('zkušební chyba 2'), 'soubor obsahuje celý záznam');
  await context.close();
});

test('animace: každý sport má všechny 3 výsledky, kreslí se bez chyb a liší se', async () => {
  const { context, page, errors } = await open();
  const res = await page.evaluate((sports) => {
    const c = document.createElement('canvas'); c.style.width = '360px'; document.body.appendChild(c);
    Anim.attach(c);
    const ctx = c.getContext('2d');
    const sig = () => { const d = ctx.getImageData(0, 0, c.width, c.height).data; let s = 0, colors = new Set(); for (let i = 0; i < d.length; i += 400) { s = (s * 31 + d[i] + d[i + 1] * 3 + d[i + 2] * 7) >>> 0; colors.add(d[i] + ',' + d[i + 1]); } return { s, colors: colors.size }; };
    const out = { missing: sports.filter((s) => !Anim.sports.includes(s)), problems: [] };
    for (const sp of Anim.sports) {
      const end = {};
      for (const o of Anim.outcomes) {
        for (const e of [-1, 0.3, 0.8, 1.6]) {
          try { Anim.frame(sp, o, e); } catch (err) { out.problems.push(`${sp}/${o}/${e}: ${err.message}`); continue; }
          const g = sig();
          if (g.colors < 8) out.problems.push(`${sp}/${o}/${e}: prázdný obrázek`);
          if (e === 1.6) end[o] = g.s;
        }
      }
      if (new Set(Object.values(end)).size !== 3) out.problems.push(`${sp}: konce animací se neliší`);
    }
    return out;
  }, G_SPORTS);
  assert.deepEqual(res.missing, [], 'sporty bez animace');
  assert.deepEqual(res.problems, []);
  assert.deepEqual(errors, []);
  await context.close();
});

test('zvuk jde vypnout a zapnout kdykoli během lekce a stav se pamatuje', async () => {
  const { context, page, errors } = await open({ player: 'T', theme: 'owl', sound: true });
  await startLesson(page, ['B'], 'easy');
  assert.equal(await page.textContent('#btn-game-sound'), '🔊');
  await page.click('#btn-game-sound');
  assert.equal(await page.textContent('#btn-game-sound'), '🔇');
  assert.equal(await page.evaluate(() => localStorage.getItem('vs.sound')), 'false');
  assert.ok(await page.isVisible('#scr-game.active'), 'lekce pokračuje');
  await playRound(page);
  await page.click('#btn-finish');
  assert.match(await page.textContent('#btn-sound'), /🔇/, 'na hlavní obrazovce stejný stav');
  await page.click('#btn-sound');
  await startLesson(page, ['B'], 'easy');
  assert.equal(await page.textContent('#btn-game-sound'), '🔊');
  assert.deepEqual(errors, []);
  await context.close();
});

test('seznam slov: všechna písmena, y zvýrazněné', async () => {
  const { context, page } = await open();
  await page.click('[data-go=words]');
  for (const L of ['B', 'L', 'M', 'P', 'S', 'V', 'Z']) {
    await page.click(`#word-tabs .tab[data-l=${L}]`);
    const n = await page.$$eval('.word', (w) => w.length);
    const marked = await page.$$eval('.word b', (b) => b.length);
    assert.ok(n >= 4 && marked >= n, `${L}: ${n} slov, ${marked} zvýraznění`);
  }
  await context.close();
});

const flip = (a) => (a === 'y' ? 'i' : a === 'i' ? 'y' : a === 'ý' ? 'í' : 'ý');

test('poučení: 1 chyba hned, 2 a více chyb až když animace dojíždí', async () => {
  const { context, page, errors } = await open();
  await startLesson(page, ['B'], 'medium');
  // 1. věta: jedna chyba → poučení i tlačítko Další hned
  let ans = await page.evaluate(() => window.__ypsi.answers());
  await page.click(`.answer[data-k="${flip(ans[0])}"]`);
  await page.click(`.answer[data-k="${ans[1]}"]`);
  await page.click('#btn-check');
  assert.ok(await page.isVisible('#feedback'), 'jedna chyba: poučení hned');
  assert.ok(await page.isVisible('#btn-next'));
  await page.click('#btn-next');
  // 2. věta: dvě chyby → nejdřív jen animace, poučení až po chvíli
  ans = await page.evaluate(() => window.__ypsi.answers());
  for (const a of ans) await page.click(`.answer[data-k="${flip(a)}"]`);
  await page.click('#btn-check');
  assert.ok(!(await page.isVisible('#feedback')), 'dvě chyby: poučení zatím skryté');
  assert.ok(!(await page.isVisible('#btn-next')), 'dvě chyby: Další zatím skryté');
  await page.waitForTimeout(900);
  assert.ok(!(await page.isVisible('#feedback')), 'v půlce animace pořád skryté');
  await page.waitForSelector('#feedback', { state: 'visible', timeout: 2000 });
  assert.equal(await page.locator('#feedback .fb-item').count(), 2);
  assert.ok(await page.isVisible('#btn-next'));
  assert.deepEqual(errors, []);
  await context.close();
});

test('ikona profilu: výr ve vzhledu Noční výr, jednorožec ve vzhledu Jednorožec', async () => {
  for (const [theme, shown, hidden] of [['owl', 'only-owl', 'only-unicorn'], ['unicorn', 'only-unicorn', 'only-owl']]) {
    const { context, page } = await open({ player: 'T', theme, sound: false });
    // zobrazení podle vzhledu (CSS display); měření „viditelnosti“ SVG skupin se mezi prohlížeči liší
    const shownStyle = (cls) => page.$$eval(`#btn-player .avatar .${cls}`, (els) => els.length > 0 && els.every((el) => getComputedStyle(el).display !== 'none'));
    await page.waitForSelector('#btn-player:not([hidden])');
    assert.ok(await shownStyle(shown), theme + ': ' + shown + ' má být vidět');
    assert.ok(!(await shownStyle(hidden)), theme + ': ' + hidden + ' má být skrytý');
    assert.equal((await page.textContent('#player-hello')).trim(), 'T');
    await context.close();
  }
});
