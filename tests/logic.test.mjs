// Testy herních pravidel (body, medaile, odemykání, výběr vět).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const require = createRequire(import.meta.url);
const G = require('../app/logic.js');

// data aplikace (window.DATA)
const ctx = { window: {} };
vm.runInNewContext(readFileSync(new URL('../app/data.js', import.meta.url), 'utf8'), ctx);
const D = ctx.window.DATA;

function seeded(seed = 1) {
  return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
}

test('body: 1 bod za správné písmeno, +5 za lekci bez chyby', () => {
  assert.deepEqual(G.lessonPoints(5, 5), { bonus: 5, gained: 10, pct: 1 });
  assert.deepEqual(G.lessonPoints(4, 5), { bonus: 0, gained: 4, pct: 0.8 });
  assert.deepEqual(G.lessonPoints(0, 16), { bonus: 0, gained: 0, pct: 0 });
});

test('výsledek věty: gól / těsně vedle / vedle', () => {
  assert.deepEqual(G.sentenceResult(1, 0), { cls: 'ok', outcome: 'goal' });
  assert.deepEqual(G.sentenceResult(1, 1), { cls: 'bad', outcome: 'miss' });
  assert.deepEqual(G.sentenceResult(2, 1), { cls: 'part', outcome: 'near' });
  assert.deepEqual(G.sentenceResult(3, 2), { cls: 'part', outcome: 'miss' });
  assert.deepEqual(G.sentenceResult(4, 2), { cls: 'part', outcome: 'near' });
  assert.deepEqual(G.sentenceResult(4, 4), { cls: 'bad', outcome: 'miss' });
});

test('medaile: bronz 3× ≥60 %, stříbro 5× ≥80 %, zlato 3× 100 %', () => {
  let st = G.emptyStats();
  st = G.addLesson(st, 0.6); st = G.addLesson(st, 0.7);
  assert.equal(G.bestMedal(st), null);
  st = G.addLesson(st, 0.65);
  assert.equal(G.bestMedal(st).id, 'bronze');
  for (let i = 0; i < 5; i++) st = G.addLesson(st, 0.8);
  assert.equal(G.bestMedal(st).id, 'silver');
  for (let i = 0; i < 3; i++) st = G.addLesson(st, 1);
  assert.equal(G.bestMedal(st).id, 'gold');
  assert.deepEqual(G.earnedMedals(st).map((m) => m.id), ['bronze', 'silver', 'gold']);
  assert.equal(G.nextMedal(st), null);
});

test('medaile: rovnou zlato – oznámí se zlato, v přehledu jsou i stříbro a bronz', () => {
  let st = G.emptyStats();
  for (let i = 0; i < 3; i++) st = G.addLesson(st, 1);
  assert.equal(G.bestMedal(st).id, 'gold');
  assert.deepEqual(G.earnedMedals(st).map((m) => m.id), ['bronze', 'silver', 'gold']);
  assert.equal(G.nextMedal(st), null);
});

test('medaile: stříbro zahrnuje bronz, další je zlato', () => {
  let st = G.emptyStats();
  for (let i = 0; i < 5; i++) st = G.addLesson(st, 0.9);
  assert.deepEqual(G.earnedMedals(st).map((m) => m.id), ['bronze', 'silver']);
  assert.equal(G.nextMedal(st).id, 'gold');
  assert.equal(G.nextMedal(G.emptyStats()).id, 'bronze');
});

test('addLesson nemění původní statistiky', () => {
  const st = G.emptyStats();
  G.addLesson(st, 1);
  assert.deepEqual(st, G.emptyStats());
});

test('odemykání sportů: hokej od 100, basketbal od 250', () => {
  const [football, hockey, basketball] = G.SPORTS;
  assert.ok(G.isUnlocked(football, 0));
  assert.ok(!G.isUnlocked(hockey, 99));
  assert.ok(G.isUnlocked(hockey, 100));
  assert.deepEqual(G.newlyUnlocked(95, 105).map((s) => s.id), ['hockey']);
  assert.deepEqual(G.newlyUnlocked(90, 300).map((s) => s.id), ['hockey', 'basketball']);
  assert.deepEqual(G.newlyUnlocked(120, 130), []);
});

test('odemykání sportů: pořadí a body schválené 1. 12. 2026 (po basketbalu každý další o 150 bodů)', () => {
  assert.deepEqual(G.SPORTS.map((s) => [s.id, s.need]), [
    ['football', 0], ['hockey', 100], ['basketball', 250], ['bowling', 400], ['archery', 550],
    ['volleyball', 700], ['golf', 850], ['darts', 1000], ['tennis', 1150], ['billiards', 1300],
  ]);
  assert.deepEqual(G.newlyUnlocked(390, 560).map((s) => s.id), ['bowling', 'archery']);
});

test('skloňování: bod / body / bodů', () => {
  assert.equal(G.bodu(1), 'bod');
  assert.equal(G.bodu(3), 'body');
  assert.equal(G.bodu(5), 'bodů');
  assert.equal(G.bodu(0), 'bodů');
});

test('výběr vět: správný počet, obtížnost a písmena', () => {
  for (const level of ['easy', 'medium', 'hard']) {
    const s = G.pickSentences(D.sentences, ['B', 'V'], level, G.LESSON_SIZE[level], new Set(), seeded(3), D.letters);
    assert.equal(s.length, G.LESSON_SIZE[level]);
    assert.ok(s.every((x) => x.level === level));
    assert.ok(s.every((x) => x.letter === 'B' || x.letter === 'V'));
    assert.equal(new Set(s.map((x) => x.id)).size, s.length, 'žádná věta dvakrát');
  }
});

test('výběr vět: písmena rovným dílem', () => {
  const s = G.pickSentences(D.sentences, ['B', 'L', 'M', 'P'], 'medium', 8, new Set(), seeded(5), D.letters);
  const count = {};
  s.forEach((x) => { count[x.letter] = (count[x.letter] || 0) + 1; });
  assert.deepEqual(Object.values(count), [2, 2, 2, 2]);
});

test('výběr vět: lehká lekce má vždy aspoň jedno i a jedno y', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const s = G.pickSentences(D.sentences, ['S'], 'easy', 5, new Set(), seeded(seed), D.letters);
    const answers = s.map((x) => G.gapsOf(x)[0].answer);
    assert.ok(answers.includes('i') && answers.includes('y'), `seed ${seed}: ${answers}`);
  }
});

test('nálepky: slovo správně ve 3 různých lekcích; v jedné lekci se počítá jednou', () => {
  let p = {};
  let r = G.addStickers(p, ['býk', 'býk', 'býk', 'syn']);
  assert.equal(r.progress['býk'], 1, 'víckrát v jedné lekci = 1');
  assert.deepEqual(r.earned, []);
  r = G.addStickers(r.progress, ['býk']);
  r = G.addStickers(r.progress, ['býk', 'syn']);
  assert.deepEqual(r.earned, ['býk']);
  assert.ok(G.hasSticker(r.progress, 'býk'));
  assert.ok(!G.hasSticker(r.progress, 'syn'));
  r = G.addStickers(r.progress, ['býk']);
  assert.deepEqual(r.earned, [], 'už získanou nálepku neoznamuje znovu');
});

test('nálepky: celá stránka písmena', () => {
  const words = { Z: ['brzy', 'jazyk'], B: ['být'] };
  const p = { brzy: 3, jazyk: 3, být: 2 };
  assert.deepEqual(G.fullPages(p, words), ['Z']);
});

test('rekordy: 10 nejlepších podle bodů, umístění nové lekce', () => {
  let recs = [];
  for (let i = 1; i <= 10; i++) recs = G.addRecord(recs, { points: i * 2, date: i }).records;
  assert.equal(recs.length, 10);
  let r = G.addRecord(recs, { points: 15, date: 100 });
  assert.equal(r.rank, 4);
  assert.equal(r.records.length, 10);
  assert.equal(r.records[9].points, 4, 'nejhorší (2 body) vypadl');
  r = G.addRecord(r.records, { points: 1, date: 101 });
  assert.equal(r.rank, null, 'mimo desítku');
  r = G.addRecord(r.records, { points: 20, date: 102 });
  assert.equal(r.rank, 2, 'při shodě bodů zůstává starší výš');
});

test('rekordy: prodloužení aktualizuje jeden záznam tréninku', () => {
  let recs = G.addRecord([], { id: 'a', points: 30, date: 1 }).records;
  let r = G.addRecord(recs, { id: 's1', points: 10, date: 2, rounds: 1 });
  assert.equal(r.rank, 2);
  r = G.addRecord(r.records, { id: 's1', points: 22, date: 2, rounds: 2 });
  r = G.addRecord(r.records, { id: 's1', points: 35, date: 2, rounds: 3 });
  assert.equal(r.records.length, 2, 'pořád jeden řádek za trénink');
  assert.equal(r.rank, 1);
  assert.deepEqual(r.records.map((x) => x.points), [35, 30]);
  assert.equal(r.records[0].rounds, 3);
});

test('záloha: vytvoření, kontrola souboru, shrnutí, název souboru', () => {
  const data = { player: 'Kanonýr', points: 42, stickers: { 'být': 3, 'syn': 1 }, medals: { football: { easy: { c60: 3, c80: 5, c100: 0 } } } };
  const b = G.makeBackup(data, new Date('2026-12-01T10:00:00Z'));
  const back = G.parseBackup(JSON.stringify(b));
  assert.ok(back.ok);
  assert.deepEqual(back.backup.data, data);
  assert.deepEqual(
    (({ player, points, stickers, medals }) => ({ player, points, stickers, medals }))(G.backupSummary(back.backup)),
    { player: 'Kanonýr', points: 42, stickers: 1, medals: 2 },
  );
  assert.equal(G.backupFileName('Kanonýr Špička', new Date(2026, 11, 1)), 'ypsiland-zaloha-kanonyr-spicka-2026-12-01.json');
  assert.equal(G.parseBackup('nesmysl').ok, false);
  assert.equal(G.parseBackup('{"app":"jina-aplikace","data":{}}').ok, false);
  assert.equal(G.parseBackup(JSON.stringify({ ...b, version: 2 })).ok, false);
});

test('data z verze 1.1 projdou převodem beze změny (jen přibude číslo verze)', () => {
  const v11 = JSON.parse(readFileSync(new URL('./fixtures/data-v1.1.json', import.meta.url), 'utf8'));
  delete v11._popis;
  const res = G.migrateData(v11);
  assert.equal(res.from, 1);
  assert.deepEqual(res.fixed, []);
  assert.equal(res.data.dataVersion, G.DATA_VERSION);
  const { dataVersion, ...rest } = res.data;
  assert.deepEqual(rest, v11);
});

test('poškozená data: vadné položky se zahodí, ostatní zůstanou', () => {
  const res = G.migrateData({ points: 'abc', records: 'x', medals: 5, theme: 'zelená', player: 'Ok', history: {} });
  assert.deepEqual(res.fixed.sort(), ['medals', 'points', 'records', 'theme']);
  assert.equal(res.data.player, 'Ok');
  assert.ok(!('points' in res.data));
});

test('data z novější verze aplikace se nemění', () => {
  const res = G.migrateData({ dataVersion: G.DATA_VERSION + 1, points: 'cokoli' });
  assert.ok(res.newer);
  assert.equal(res.data.points, 'cokoli');
});

test('chytrý výběr: nejdřív věty s chybou po 2 dnech, pak neviděné, pak nejdávněji viděné', () => {
  const now = 10 * G.DAY;
  const all = D.sentences.filter((s) => s.letter === 'B' && s.level === 'medium');
  let h = {};
  // všechny věty kromě 3 už dítě vidělo; 2 z nich s chybou před 3 dny, 1 s chybou včera
  all.forEach((s, i) => { if (i >= 3) h = G.recordSeen(h, s.id, false, now - G.DAY * (i % 5 + 1)); });
  h = G.recordSeen(h, all[5].id, true, now - 3 * G.DAY);
  h = G.recordSeen(h, all[6].id, true, now - 3 * G.DAY);
  h = G.recordSeen(h, all[7].id, true, now - 1 * G.DAY);
  const ids = G.pickSentences(D.sentences, ['B'], 'medium', 8, new Set(), seeded(4), D.letters, h, now).map((s) => s.id);
  for (const s of [all[5], all[6]]) assert.ok(ids.includes(s.id), 'dozrálá chybná věta se vrátí');
  for (const s of all.slice(0, 3)) assert.ok(ids.includes(s.id), 'neviděná věta přijde na řadu');
  // zbylá 3 místa: nejdávněji viděné (před 5 dny), ne včerejší chyba
  assert.ok(!ids.includes(all[7].id), 'chyba ze včerejška ještě nedozrála');
  // nejdávněji viděné = každá pátá věta (i % 5 === 4), viděná před 5 dny
  const oldest = new Set(all.filter((_, i) => i >= 3 && i % 5 === 4 && ![5, 6, 7].includes(i)).map((s) => s.id));
  assert.equal(ids.filter((id) => oldest.has(id)).length, 3);
});

test('chytrý výběr: věta k zopakování nevypadne kvůli doplnění „i“ do lehké lekce', () => {
  const now = 10 * G.DAY;
  let h = {};
  for (let i = 1; i <= 25; i++) h = G.recordSeen(h, `B-easy-${i}`, false, now - G.DAY);
  h = G.recordSeen(h, 'B-easy-7', true, now - 3 * G.DAY); // věta s „y“, chyba před 3 dny
  for (let seed = 1; seed <= 300; seed++) {
    const ids = G.pickSentences(D.sentences, ['B'], 'easy', 5, new Set(), seeded(seed), D.letters, h, now).map((s) => s.id);
    assert.ok(ids.includes('B-easy-7'), `seed ${seed}: ${ids}`);
  }
});

test('chytrý výběr: správně zodpovězená věta se přestane vracet', () => {
  let h = G.recordSeen({}, 'B-easy-1', true, 0);
  assert.equal(h['B-easy-1'].due, G.RETRY_AFTER);
  h = G.recordSeen(h, 'B-easy-1', false, 5 * G.DAY);
  assert.equal(h['B-easy-1'].due, null);
});

test('výběr vět: v jednom tréninku se věty neopakují, dokud nedojdou', () => {
  const used = new Set();
  const seen = new Set();
  // Z má 17 lehkých vět: 3 kola po 5 = 15 bez opakování
  for (let r = 0; r < 3; r++) {
    for (const x of G.pickSentences(D.sentences, ['Z'], 'easy', 5, used, seeded(r + 1), D.letters)) {
      assert.ok(!seen.has(x.id), `věta ${x.id} se opakuje v kole ${r + 1}`);
      seen.add(x.id);
    }
  }
  // 4. kolo: zbývají jen 2 nové, výběr začne znovu a vrátí plných 5 vět
  assert.equal(G.pickSentences(D.sentences, ['Z'], 'easy', 5, used, seeded(9), D.letters).length, 5);
});
