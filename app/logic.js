// Herní pravidla bez vazby na obrazovku – dají se samostatně testovat.
(function (root) {
  'use strict';

  // Zapínání částí aplikace. Nálepky a záloha jsou trvale skryté (rozhodnutí z 1. 12. 2026).
  const FEATURES = { stickers: false, backup: false };

  const LESSON_SIZE = { easy: 5, medium: 8, hard: 10 };
  const PERFECT_BONUS = 5;
  const SPORTS = [
    { id: 'football', name: 'Fotbal', icon: '⚽', need: 0 },
    { id: 'hockey', name: 'Hokej', icon: '🏒', need: 100 },
    { id: 'basketball', name: 'Basketbal', icon: '🏀', need: 250 },
    { id: 'bowling', name: 'Bowling', icon: '🎳', need: 400 },
    { id: 'archery', name: 'Lukostřelba', icon: '🏹', need: 550 },
    { id: 'volleyball', name: 'Volejbal', icon: '🏐', need: 700 },
    { id: 'golf', name: 'Golf', icon: '⛳', need: 850 },
    { id: 'darts', name: 'Šipky', icon: '🎯', need: 1000 },
    { id: 'tennis', name: 'Tenis', icon: '🎾', need: 1150 },
    { id: 'billiards', name: 'Kulečník', icon: '🎱', need: 1300 },
  ];
  const LEVEL_NAMES = { easy: 'Lehká', medium: 'Střední', hard: 'Těžká' };
  // od nejlepší po nejhorší
  const MEDALS = [
    { id: 'gold', icon: '🥇', name: 'Zlato', key: 'c100', need: 3 },
    { id: 'silver', icon: '🥈', name: 'Stříbro', key: 'c80', need: 5 },
    { id: 'bronze', icon: '🥉', name: 'Bronz', key: 'c60', need: 3 },
  ];

  function shuffle(a, rand = Math.random) {
    for (let i = a.length - 1; i > 0; i--) { const j = (rand() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  const gapsOf = (s) => s.parts.filter((p) => typeof p === 'object');
  const firstAnswer = (s) => gapsOf(s)[0].answer;

  const DAY = 24 * 60 * 60 * 1000;
  const RETRY_AFTER = 2 * DAY; // věta s chybou se vrátí za 2 dny

  /**
   * Pořadí vět podle historie (chytrý výběr):
   * 0 = věta s chybou, která už „dozrála“ k zopakování,
   * 1 = věta, kterou dítě ještě nevidělo,
   * 2 = ostatní – nejdřív ty, které vidělo nejdávněji.
   */
  function priority(s, history, now) {
    const h = history[s.id];
    if (!h) return [1, 0];
    if (h.due && h.due <= now) return [0, h.due];
    return [2, h.seen || 0];
  }

  /** Zapíše do historie, že dítě větu vidělo (a jestli v ní chybovalo). Vrací novou kopii. */
  function recordSeen(history, id, wrong, now = Date.now()) {
    return Object.assign({}, history, { [id]: { seen: now, due: wrong ? now + RETRY_AFTER : null } });
  }

  /**
   * Vybere věty do lekce: z vybraných písmen rovným dílem, bez opakování v rámci
   * tréninku (used), podle chytrého pořadí (history). U lehké obtížnosti zajistí
   * aspoň jedno „i“ a jedno „y“.
   */
  function pickSentences(sentences, letters, level, n, used, rand = Math.random, allLetters, history = {}, now = Date.now()) {
    const set = new Set(letters);
    const order = shuffle((allLetters || [...set]).filter((L) => set.has(L)), rand);
    const pools = {};
    for (const L of order) {
      const all = sentences.filter((s) => s.letter === L && s.level === level);
      let fresh = all.filter((s) => !used.has(s.id));
      if (fresh.length < Math.ceil(n / order.length)) { all.forEach((s) => used.delete(s.id)); fresh = all.slice(); }
      // náhodně zamíchat a pak stabilně seřadit podle priority (nejdůležitější první)
      const pr = new Map(shuffle(fresh, rand).map((s) => [s, priority(s, history, now)]));
      pools[L] = [...pr.keys()].sort((a, b) => pr.get(a)[0] - pr.get(b)[0] || pr.get(a)[1] - pr.get(b)[1]);
    }
    const picked = [];
    for (let i = 0; picked.length < n && order.length; i++) {
      const L = order[i % order.length];
      const s = pools[L].shift();
      if (s) picked.push(s);
      if (Object.values(pools).every((p) => !p.length)) break;
    }
    if (level === 'easy' && picked.length >= 3) {
      for (const want of ['i', 'y']) {
        if (picked.some((s) => firstAnswer(s) === want)) continue;
        // vyměnit tu NEJMÉNĚ důležitou větu (vybrané jsou seřazené od nejdůležitější)
        let idx = -1;
        for (let k = picked.length - 1; k >= 0; k--) if (firstAnswer(picked[k]) !== want) { idx = k; break; }
        const L = picked[idx].letter;
        const swap = pools[L].find((s) => firstAnswer(s) === want);
        if (swap) { pools[L].splice(pools[L].indexOf(swap), 1); picked[idx] = swap; }
      }
    }
    picked.forEach((s) => used.add(s.id));
    return shuffle(picked, rand);
  }

  /** Výsledek jedné věty: počet mezer a počet chyb. */
  function sentenceResult(total, wrong) {
    const good = total - wrong;
    return {
      cls: wrong === 0 ? 'ok' : wrong === total ? 'bad' : 'part',
      outcome: wrong === 0 ? 'goal' : good > 0 && good * 2 >= total ? 'near' : 'miss',
    };
  }

  /** Body za lekci. */
  function lessonPoints(correct, total) {
    const perfect = total > 0 && correct === total;
    const bonus = perfect ? PERFECT_BONUS : 0;
    return { bonus, gained: correct + bonus, pct: total ? correct / total : 0 };
  }

  const emptyStats = () => ({ c60: 0, c80: 0, c100: 0 });
  /** Započítá dokončenou lekci do statistik medailí (vrací novou kopii). */
  function addLesson(stats, pct) {
    const st = Object.assign(emptyStats(), stats);
    if (pct >= 0.6) st.c60++;
    if (pct >= 0.8) st.c80++;
    if (pct === 1) st.c100++;
    return st;
  }
  const bestMedal = (st) => MEDALS.find((m) => (st[m.key] || 0) >= m.need) || null;
  /** Získané medaile od bronzu po zlato. Vyšší medaile zahrnuje i nižší (zlato = i stříbro a bronz). */
  function earnedMedals(st) {
    const best = bestMedal(st);
    return best ? MEDALS.slice(MEDALS.indexOf(best)).reverse() : [];
  }
  /** Další medaile nad tou nejlepší, nebo null (už má zlato). */
  function nextMedal(st) {
    const best = bestMedal(st);
    return best ? MEDALS[MEDALS.indexOf(best) - 1] || null : MEDALS[MEDALS.length - 1];
  }

  const isUnlocked = (sport, points) => points >= sport.need;
  const newlyUnlocked = (before, after) => SPORTS.filter((s) => !isUnlocked(s, before) && isUnlocked(s, after));

  const bodu = (n) => (n === 1 ? 'bod' : n >= 2 && n <= 4 ? 'body' : 'bodů');

  // ---------- nálepky ----------
  const STICKER_NEED = 3; // nálepka = slovo správně ve 3 různých lekcích
  /**
   * Započítá slova, která dítě v lekci doplnilo správně (každé jednou za lekci).
   * Vrací novou kopii postupu a seznam nově získaných nálepek.
   */
  function addStickers(progress, correctWords) {
    const p = Object.assign({}, progress);
    const earned = [];
    for (const w of new Set(correctWords)) {
      const before = p[w] || 0;
      p[w] = before + 1;
      if (before < STICKER_NEED && p[w] >= STICKER_NEED) earned.push(w);
    }
    return { progress: p, earned };
  }
  const hasSticker = (progress, w) => (progress[w] || 0) >= STICKER_NEED;
  /** Písmena, jejichž stránka v albu je (nově) celá. */
  const fullPages = (progress, words) =>
    Object.keys(words).filter((L) => words[L].every((w) => hasSticker(progress, w)));

  // ---------- rekordy ----------
  const RECORDS_MAX = 10;
  /**
   * Přidá trénink do tabulky 10 nejlepších (podle bodů). Má-li rec.id a v tabulce už je
   * záznam se stejným id (trénink pokračuje prodloužením), nahradí ho.
   * Vrací novou tabulku a umístění (nebo null).
   */
  function addRecord(records, rec) {
    const others = rec.id ? records.filter((r) => r.id !== rec.id) : records;
    const list = others.concat([rec]).sort((a, b) => b.points - a.points || a.date - b.date);
    const top = list.slice(0, RECORDS_MAX);
    const i = top.indexOf(rec);
    return { records: top, rank: i >= 0 ? i + 1 : null };
  }

  // ---------- verze uložených dat ----------
  // Verze 1 = formát aplikace 1.0/1.1 (bez čísla verze). Při změně formátu: zvýšit DATA_VERSION
  // a přidat převod MIGRATIONS[stará verze] = (data) => nová data. Test se starými daty to hlídá.
  const DATA_VERSION = 1;
  const MIGRATIONS = {
    // 1: (d) => { ...převod z verze 1 na 2...; return d; },
  };
  const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
  // co každá uložená položka musí splňovat; poškozená hodnota se zahodí (aplikace použije výchozí)
  const SCHEMA = {
    points: (v) => Number.isFinite(v) && v >= 0,
    player: (v) => typeof v === 'string',
    theme: (v) => v === 'owl' || v === 'unicorn',
    sound: (v) => typeof v === 'boolean',
    letters: (v) => Array.isArray(v),
    level: (v) => v === null || v in LESSON_SIZE,
    sport: (v) => SPORTS.some((s) => s.id === v),
    medals: (v) => isObj(v) && Object.values(v).every((sp) => isObj(sp) && Object.values(sp).every(isObj)),
    records: (v) => Array.isArray(v) && v.every((r) => isObj(r) && Number.isFinite(r.points)),
    history: (v) => isObj(v),
    stickers: (v) => isObj(v),
  };
  /**
   * Převede uložená data na aktuální verzi a zahodí poškozené hodnoty.
   * data = { klíč: hodnota } (bez předpony „vs.“). Vrací { data, from, fixed: [klíče] }.
   */
  function migrateData(input) {
    let d = Object.assign({}, input);
    const from = Number.isInteger(d.dataVersion) ? d.dataVersion : 1;
    if (from > DATA_VERSION) return { data: d, from, fixed: [], newer: true }; // data z novější verze: neměnit
    for (let v = from; v < DATA_VERSION; v++) if (MIGRATIONS[v]) d = MIGRATIONS[v](d);
    const fixed = [];
    for (const [k, ok] of Object.entries(SCHEMA)) {
      if (k in d && !ok(d[k])) { delete d[k]; fixed.push(k); }
    }
    d.dataVersion = DATA_VERSION;
    return { data: d, from, fixed };
  }

  // ---------- záloha ----------
  const BACKUP_APP = 'ypsilympiada'; // technický identifikátor záloh – neměnit (staré zálohy by nešly obnovit)
  function makeBackup(data, now = new Date()) {
    return { app: BACKUP_APP, version: 1, created: now.toISOString(), data };
  }
  /** Ověří obsah souboru se zálohou. Vrací { ok, backup } nebo { ok: false, error }. */
  function parseBackup(text) {
    let b;
    try { b = JSON.parse(text); } catch { return { ok: false, error: 'Tohle není soubor se zálohou (nejde přečíst).' }; }
    if (!b || b.app !== BACKUP_APP || typeof b.data !== 'object' || !b.data) {
      return { ok: false, error: 'Tohle není záloha hry YPSILAND.' };
    }
    if (b.version > 1) return { ok: false, error: 'Záloha je z novější verze aplikace. Aktualizuj aplikaci.' };
    return { ok: true, backup: b };
  }
  /** Krátké shrnutí zálohy pro potvrzení. */
  function backupSummary(b) {
    const d = b.data;
    const stickers = Object.values(d.stickers || {}).filter((n) => n >= STICKER_NEED).length;
    let medals = 0;
    for (const sp of Object.values(d.medals || {})) for (const st of Object.values(sp)) medals += earnedMedals(st).length;
    return { player: d.player || '?', points: d.points || 0, stickers, medals, created: new Date(b.created) };
  }
  const slug = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase();
  function backupFileName(player, now = new Date()) {
    const p = (n) => String(n).padStart(2, '0');
    return `ypsiland-zaloha-${slug(player) || 'hrac'}-${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}.json`;
  }

  const Logic = {
    FEATURES, DATA_VERSION, migrateData,
    makeBackup, parseBackup, backupSummary, backupFileName,
    LESSON_SIZE, PERFECT_BONUS, SPORTS, LEVEL_NAMES, MEDALS, RETRY_AFTER, DAY,
    STICKER_NEED, RECORDS_MAX,
    shuffle, gapsOf, pickSentences, recordSeen, sentenceResult, lessonPoints,
    emptyStats, addLesson, earnedMedals, bestMedal, nextMedal,
    isUnlocked, newlyUnlocked, bodu,
    addStickers, hasSticker, fullPages, addRecord,
  };
  if (typeof module === 'object' && module.exports) module.exports = Logic;
  else root.Logic = Logic;
})(typeof window !== 'undefined' ? window : globalThis);
