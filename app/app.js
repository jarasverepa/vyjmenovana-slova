(() => {
  'use strict';
  const D = window.DATA;
  const G = window.Logic;
  const { LESSON_SIZE, SPORTS, LEVEL_NAMES, bestMedal, bodu } = G;
  const $ = (id) => document.getElementById(id);

  // ---------- úložiště (jen pohodlí; aplikace funguje i bez něj) ----------
  const store = {
    get(k, def) { try { const v = localStorage.getItem('vs.' + k); return v ? JSON.parse(v) : def; } catch { return def; } },
    set(k, v) { try { localStorage.setItem('vs.' + k, JSON.stringify(v)); } catch { /* nic */ } },
  };

  // ---------- uložená data: převod na aktuální verzi a oprava poškozených hodnot ----------
  try {
    const all = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('vs.') && k !== 'vs.__errlog') { try { all[k.slice(3)] = JSON.parse(localStorage.getItem(k)); } catch { all[k.slice(3)] = undefined; } }
    }
    const res = G.migrateData(all);
    if (!res.newer) {
      for (const k of Object.keys(all)) if (!(k in res.data)) localStorage.removeItem('vs.' + k);
      for (const [k, v] of Object.entries(res.data)) if (JSON.stringify(v) !== JSON.stringify(all[k])) localStorage.setItem('vs.' + k, JSON.stringify(v));
    }
    if (res.fixed.length && window.ErrorLog) ErrorLog.record('oprava dat', `poškozené položky zahozeny: ${res.fixed.join(', ')}`);
  } catch (e) { window.ErrorLog && ErrorLog.record('převod dat', e); }

  // ---------- přepínání obrazovek ----------
  function show(name) {
    document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === 'scr-' + name));
    current = name;
  }
  let current = 'home';
  document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => {
    const t = b.dataset.go;
    if (t === 'words') renderWords(wordsLetter);
    if (t === 'medals') renderMedals();
    if (t === 'album') renderAlbum(albumLetter);
    if (t === 'records') renderRecords();
    if (t === 'setup') refreshSetup();
    if (t === 'home') refreshHome();
    show(t);
  }));

  // ---------- body, sporty, medaile ----------
  const getPoints = () => store.get('points', 0);
  const unlocked = (sp, pts = getPoints()) => G.isUnlocked(sp, pts);
  function medalStats(sport, level) {
    const all = store.get('medals', {});
    return (all[sport] && all[sport][level]) || G.emptyStats();
  }
  function refreshHome() {
    const p = getPoints();
    $('home-points').textContent = `⭐ ${p} ${bodu(p)}`;
    // informace na dlaždicích
    let medals = 0;
    for (const sp of Object.values(store.get('medals', {}))) for (const st of Object.values(sp)) medals += G.earnedMedals(st).length;
    $('tile-medals').textContent = medals
      ? `${medals} ${medals <= 4 ? 'medaile' : 'medailí'}`
      : 'Zatím žádná – zahraj si trénink!';
    const recs = store.get('records', []);
    $('tile-records').textContent = recs.length ? `Nejlepší trénink: ${recs[0].points} ⭐` : 'Zatím žádné rekordy';
    $('tile-words').textContent = D.letters.join(' ');
    if (G.FEATURES.stickers) {
      const prog = store.get('stickers', {});
      const total = D.letters.reduce((n, x) => n + D.words[x].length, 0);
      const got = D.letters.reduce((n, x) => n + D.words[x].filter(w => G.hasSticker(prog, w)).length, 0);
      $('tile-album').textContent = `${got} z ${total} nálepek`;
    }
  }

  // ---------- výběr písmen a obtížnosti ----------
  const sel = {
    letters: new Set(store.get('letters', [])),
    level: store.get('level', null),
    sport: store.get('sport', 'football'),
  };
  const sportGrid = $('sport-grid');
  SPORTS.forEach(sp => {
    const b = document.createElement('button');
    b.className = 'sport'; b.dataset.s = sp.id;
    b.addEventListener('click', () => {
      if (!unlocked(sp)) return;
      sel.sport = sp.id; refreshSetup();
    });
    sportGrid.appendChild(b);
  });
  const grid = $('letter-grid');
  D.letters.forEach(L => {
    const b = document.createElement('button');
    b.className = 'letter'; b.textContent = L; b.dataset.l = L;
    b.addEventListener('click', () => {
      sel.letters.has(L) ? sel.letters.delete(L) : sel.letters.add(L);
      refreshSetup();
    });
    grid.appendChild(b);
  });
  $('btn-all').addEventListener('click', () => {
    const all = sel.letters.size === D.letters.length;
    sel.letters = new Set(all ? [] : D.letters);
    refreshSetup();
  });
  document.querySelectorAll('.level').forEach(b => b.addEventListener('click', () => {
    sel.level = b.dataset.level; refreshSetup();
  }));
  function refreshSetup() {
    grid.querySelectorAll('.letter').forEach(b => b.classList.toggle('on', sel.letters.has(b.dataset.l)));
    document.querySelectorAll('.level').forEach(b => b.classList.toggle('on', b.dataset.level === sel.level));
    $('btn-all').textContent = sel.letters.size === D.letters.length ? 'Zrušit výběr' : 'Vybrat všechna';
    $('btn-start').disabled = !(sel.letters.size && sel.level);
    // sporty: zamčené ukazují, kolik bodů chybí
    const pts = getPoints();
    if (!unlocked(SPORTS.find(s => s.id === sel.sport) || SPORTS[0], pts)) sel.sport = 'football';
    sportGrid.querySelectorAll('.sport').forEach(b => {
      const sp = SPORTS.find(s => s.id === b.dataset.s);
      const open = unlocked(sp, pts);
      b.classList.toggle('on', sp.id === sel.sport);
      b.classList.toggle('locked', !open);
      b.innerHTML = '';
      const ic = document.createElement('span'); ic.className = 'sp-icon'; ic.textContent = open ? sp.icon : '🔒';
      const nm = document.createElement('span'); nm.className = 'sp-name'; nm.textContent = sp.name;
      b.append(ic, nm);
      if (!open) {
        const nd = document.createElement('span'); nd.className = 'sp-need'; nd.textContent = `od ${sp.need} ⭐`;
        b.appendChild(nd);
      }
    });
    store.set('letters', [...sel.letters]);
    store.set('level', sel.level);
    store.set('sport', sel.sport);
  }
  refreshSetup();

  // ---------- výběr vět do lekce ----------
  // chytrý výběr: nejdřív věty s chybou „k zopakování“, pak neviděné, pak nejdávněji viděné
  const pickSentences = (letters, level, n, used) =>
    G.pickSentences(D.sentences, letters, level, n, used, Math.random, D.letters, store.get('history', {}), Date.now());

  // ---------- hra ----------
  let session = null;   // přes prodloužení: celkové skóre
  let lesson = null;    // jedno kolo

  $('btn-start').addEventListener('click', () => {
    // trénink = první kolo + prodloužení; v rekordech jeden řádek se sečtenými body
    session = { id: 's' + Date.now(), start: Date.now(), round: 0, correct: 0, total: 0, points: 0, used: new Set() };
    startRound();
  });
  $('btn-overtime').addEventListener('click', startRound);
  $('btn-finish').addEventListener('click', () => { refreshHome(); show('home'); });

  function startRound() {
    session.round++;
    lesson = {
      sentences: pickSentences(sel.letters, sel.level, LESSON_SIZE[sel.level], session.used),
      idx: 0, correct: 0, total: 0, results: [], seen: [], stickerWords: [],
    };
    buildAnswerButtons();
    show('game');
    showSentence();
  }

  function buildAnswerButtons() {
    const box = $('answer-buttons');
    const keys = sel.level === 'easy' ? ['i', 'y'] : ['i', 'í', 'y', 'ý'];
    box.className = 'answers' + (keys.length === 4 ? ' four' : '');
    box.innerHTML = '';
    for (const k of keys) {
      const b = document.createElement('button');
      b.className = 'answer'; b.textContent = k; b.dataset.k = k;
      b.addEventListener('click', () => answer(k));
      box.appendChild(b);
    }
  }

  function showSentence() {
    const s = lesson.sentences[lesson.idx];
    lesson.gap = 0;
    lesson.checked = false;
    lesson.filled = gapsOf(s).map(() => null);
    const box = $('sentence');
    box.innerHTML = '';
    // každé slovo je v jednom celku, aby se nikdy nerozdělilo na dva řádky
    let word = null;
    const wordEl = () => {
      if (!word) { word = document.createElement('span'); word.className = 'w'; box.appendChild(word); }
      return word;
    };
    s.parts.forEach(p => {
      if (typeof p === 'string') {
        for (const seg of p.split(/(\s+)/)) {
          if (!seg) continue;
          if (/^\s+$/.test(seg)) { word = null; box.appendChild(document.createTextNode(seg)); }
          else wordEl().appendChild(document.createTextNode(seg));
        }
        return;
      }
      const g = document.createElement('span');
      g.className = 'gap'; g.dataset.gap = p.gap; g.textContent = '_';
      // klepnutím na mezeru ji lze vybrat a změnit (před kontrolou)
      g.addEventListener('click', () => {
        if (lesson && !lesson.checked) { lesson.gap = p.gap; markActive(); }
      });
      wordEl().appendChild(g);
    });
    window.Anim && Anim.idle(sel.sport);
    clearTimeout(fbTimer);
    $('feedback').hidden = true;
    $('btn-next').hidden = true;
    $('btn-check').hidden = true;
    $('answer-buttons').hidden = false;
    $('game-progress').textContent = `Věta ${lesson.idx + 1} / ${lesson.sentences.length}`;
    renderProgress();
    updateScore();
    markActive();
  }

  // ukazatel postupu: jeden dílek za každou větu (hotové obarvené podle výsledku)
  function renderProgress() {
    const box = $('progress');
    box.innerHTML = '';
    lesson.sentences.forEach((_, i) => {
      const d = document.createElement('span');
      d.className = 'seg' + (lesson.results[i] ? ' ' + lesson.results[i] : '') + (i === lesson.idx ? ' current' : '');
      box.appendChild(d);
    });
  }

  function gapsOf(s) { return s.parts.filter(p => typeof p === 'object'); }
  function markActive() {
    document.querySelectorAll('#sentence .gap').forEach(g => g.classList.toggle('active', +g.dataset.gap === lesson.gap));
  }
  function updateScore() { $('game-score').textContent = '⭐ ' + (session.correct + lesson.correct); }

  // doplnění písmena do aktivní mezery (zatím bez hodnocení)
  function answer(k) {
    if (!lesson || lesson.checked || current !== 'game' || lesson.gap < 0) return;
    const el = document.querySelector(`#sentence .gap[data-gap="${lesson.gap}"]`);
    lesson.filled[lesson.gap] = k;
    el.textContent = k;
    el.classList.add('filled');
    // další prázdná mezera (dopředu, pak od začátku)
    const n = lesson.filled.length;
    let nextGap = -1;
    for (let i = 1; i <= n; i++) {
      const j = (lesson.gap + i) % n;
      if (lesson.filled[j] === null) { nextGap = j; break; }
    }
    lesson.gap = nextGap;
    markActive();
    if (nextGap === -1) {
      if (sel.level === 'easy') check();
      else $('btn-check').hidden = false;
    }
  }

  // vyhodnocení celé věty
  $('btn-check').addEventListener('click', check);
  // za jak dlouho po vyhodnocení se ukáže poučení při 2+ chybách (animace trvá 2 s)
  const FEEDBACK_DELAY_MS = 1500;
  let fbTimer = null;
  function check() {
    if (!lesson || lesson.checked || lesson.filled.includes(null)) return;
    lesson.checked = true;
    const s = lesson.sentences[lesson.idx];
    const gaps = gapsOf(s);
    const wrong = [];
    gaps.forEach((g, i) => {
      const el = document.querySelector(`#sentence .gap[data-gap="${i}"]`);
      const given = lesson.filled[i];
      el.classList.remove('filled', 'active');
      el.textContent = g.answer;
      if (given === g.answer) {
        el.classList.add('ok'); lesson.correct++;
        if (g.sticker) lesson.stickerWords.push(g.sticker);
      }
      else {
        el.classList.add('bad');
        const x = document.createElement('s'); x.textContent = given;
        el.appendChild(x);
        wrong.push(g);
      }
    });
    lesson.total += gaps.length;
    // vše správně = gól, aspoň polovina = těsně vedle, jinak vedle
    const res = G.sentenceResult(gaps.length, wrong.length);
    lesson.results[lesson.idx] = res.cls;
    lesson.seen.push([s.id, wrong.length > 0]);
    updateScore();
    renderProgress();
    window.Anim && Anim.play(sel.sport, res.outcome);

    const fb = $('feedback');
    fb.innerHTML = '';
    if (!wrong.length) {
      fb.className = 'feedback ok';
      fb.textContent = pick(['Správně! 🎉', 'Výborně! ⚽', 'Super! 🥅', 'Trefa! 🎯']);
    } else {
      fb.className = 'feedback bad';
      const t = document.createElement('span');
      t.className = 'fb-title';
      if (gaps.length === 1) t.textContent = `Správně je „${wrong[0].answer}“.`;
      else if (wrong.length === gaps.length) t.textContent = 'Tahle byla zrádná! Podívej se proč:';
      else {
        const good = gaps.length - wrong.length;
        t.textContent = `${good * 2 >= gaps.length ? 'Skoro!' : 'Pozor na chyby!'} ${good} z ${gaps.length} správně. Podívej se proč:`;
      }
      fb.appendChild(t);
      for (const g of wrong) {
        const item = document.createElement('div');
        item.className = 'fb-item';
        const mark = document.createElement('b'); mark.textContent = '✘ ';
        item.appendChild(mark);
        item.appendChild(document.createTextNode(g.expl));
        fb.appendChild(item);
      }
    }
    $('answer-buttons').hidden = true;
    $('btn-check').hidden = true;
    const last = lesson.idx === lesson.sentences.length - 1;
    $('btn-next').textContent = last ? 'Výsledek 🏁' : 'Další věta ▶';
    // Bez chyby nebo s jednou chybou se poučení ukáže hned (souběžně s animací).
    // Při dvou a více chybách je poučení delší a překrývalo by animaci,
    // proto se ukáže až ve chvíli, kdy animace dojíždí.
    const reveal = () => {
      fb.hidden = false;
      $('btn-next').hidden = false;
    };
    clearTimeout(fbTimer);
    if (wrong.length >= 2) {
      const mine = lesson, idx = lesson.idx;
      fb.classList.add('late');
      fbTimer = setTimeout(() => {
        if (lesson !== mine || lesson.idx !== idx || current !== 'game') return;
        reveal();
        fb.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }, FEEDBACK_DELAY_MS);
    } else reveal();
  }

  $('btn-next').addEventListener('click', next);
  function next() {
    if (!lesson || !lesson.checked) return;
    lesson.idx++;
    if (lesson.idx >= lesson.sentences.length) finishRound();
    else showSentence();
  }

  function finishRound() {
    session.correct += lesson.correct;
    session.total += lesson.total;
    const pct = lesson.correct / lesson.total;
    let emoji = '💪', title = 'Dobrý trénink!';
    if (pct === 1) { emoji = '🏆'; title = 'Bez chyby!'; }
    else if (pct >= .8) { emoji = '🥇'; title = 'Výborně!'; }
    else if (pct >= .6) { emoji = '👍'; title = 'Dobře!'; }
    $('res-emoji').textContent = emoji;
    $('res-title').textContent = title;
    $('res-round').textContent = `${lesson.correct} z ${lesson.total} správně`;
    $('res-total').textContent = session.round > 1
      ? `Celkem po ${session.round}. kole: ${session.correct} z ${session.total}`
      : '';

    // body
    const events = [];
    const before = getPoints();
    const { bonus, gained } = G.lessonPoints(lesson.correct, lesson.total);
    const after = before + gained;
    store.set('points', after);
    events.push(`⭐ +${gained} ${bodu(gained)}${bonus ? ` (z toho +${bonus} za lekci bez chyby)` : ''} · celkem ${after}`);

    // medaile pro sport a obtížnost (oznamuje se jen nejlepší nová)
    const all = store.get('medals', {});
    all[sel.sport] = all[sel.sport] || {};
    const oldSt = all[sel.sport][sel.level] || G.emptyStats();
    const st = G.addLesson(oldSt, pct);
    all[sel.sport][sel.level] = st;
    store.set('medals', all);
    const oldMedal = bestMedal(oldSt), newMedal = bestMedal(st);
    const sp = SPORTS.find(s => s.id === sel.sport);
    let fanfare = false;
    if (newMedal && newMedal !== oldMedal) {
      events.push(`${newMedal.icon} Nová medaile: ${newMedal.name} – ${sp.name}, ${LEVEL_NAMES[sel.level]}!`);
      fanfare = true;
    }
    // odemčené sporty
    for (const s of G.newlyUnlocked(before, after)) {
      events.push(`🔓 Odemkl se nový sport: ${s.icon} ${s.name}!`); fanfare = true;
    }

    // chytrý výběr: zapamatovat, které věty dítě vidělo a kde chybovalo
    let history = store.get('history', {});
    const now = Date.now();
    for (const [id, wrong] of lesson.seen) history = G.recordSeen(history, id, wrong, now);
    store.set('history', history);

    // nálepky (zatím vypnuté – dosavadní postup zůstává uložený)
    if (G.FEATURES.stickers) {
      const oldProgress = store.get('stickers', {});
      const pagesBefore = G.fullPages(oldProgress, D.words);
      const { progress, earned } = G.addStickers(oldProgress, lesson.stickerWords);
      store.set('stickers', progress);
      if (earned.length) {
        events.push(`🌟 ${earned.length === 1 ? 'Nová nálepka' : 'Nové nálepky'}: ${earned.join(', ')}!`);
        fanfare = true;
      }
      for (const L of G.fullPages(progress, D.words)) {
        if (!pagesBefore.includes(L)) { events.push(`👑 Celá stránka ${L} v albu! Zlatá nálepka „Mistr písmene ${L}“!`); fanfare = true; }
      }
    }

    // rekordy
    // rekordy: celý trénink včetně prodloužení jako jeden záznam
    session.points += gained;
    const rec = {
      id: session.id, date: session.start, points: session.points, correct: session.correct, total: session.total,
      rounds: session.round, level: sel.level, letters: D.letters.filter(L => sel.letters.has(L)).join(''), sport: sel.sport, player,
    };
    const { records, rank } = G.addRecord(store.get('records', []), rec);
    store.set('records', records);
    const what = session.round > 1 ? `Trénink s prodloužením (${session.points} ${bodu(session.points)})` : 'Lekce';
    if (rank === 1 && records.length > 1) { events.push(`🏆 Nový rekord! ${what} – nejlepší ze všech!`); fanfare = true; }
    else if (rank) events.push(`🏆 ${what}: ${rank}. místo v tabulce rekordů`);
    const box = $('res-events');
    box.innerHTML = '';
    events.forEach((t, i) => {
      const d = document.createElement('div');
      d.className = 'res-event' + (i > 0 ? ' big' : '');
      d.textContent = t;
      box.appendChild(d);
    });
    if (fanfare && window.Sound) setTimeout(() => Sound.fanfare(), 300);

    lesson = null;
    window.Anim && Anim.stop();
    show('result');
  }

  function renderMedals() {
    const pts = getPoints();
    $('medals-points').textContent = '⭐ ' + pts;
    const t = $('medal-table');
    t.innerHTML = '';
    const head = document.createElement('div'); head.className = 'mt-row mt-head';
    head.innerHTML = '<span></span>';
    for (const lv of Object.keys(LEVEL_NAMES)) { const c = document.createElement('span'); c.textContent = LEVEL_NAMES[lv]; head.appendChild(c); }
    t.appendChild(head);
    for (const sp of SPORTS) {
      const row = document.createElement('div'); row.className = 'mt-row';
      const name = document.createElement('span'); name.className = 'mt-sport';
      name.textContent = (unlocked(sp, pts) ? sp.icon : '🔒') + ' ' + sp.name;
      row.appendChild(name);
      for (const lv of Object.keys(LEVEL_NAMES)) {
        const c = document.createElement('span'); c.className = 'mt-cell';
        if (!unlocked(sp, pts)) { c.textContent = '–'; c.classList.add('off'); }
        else {
          const st = medalStats(sp.id, lv);
          // všechny získané medaile (bronz, stříbro, zlato)
          const earned = G.earnedMedals(st);
          const ic = document.createElement('b');
          ic.textContent = earned.length ? earned.map(x => x.icon).join('') : '○';
          if (!earned.length) ic.className = 'none';
          if (earned.length > 1) ic.classList.add('multi');
          c.appendChild(ic);
          // postup k další medaili
          const nextM = G.nextMedal(st);
          const small = document.createElement('small');
          small.textContent = nextM ? `${nextM.icon} ${Math.min(st[nextM.key], nextM.need)}/${nextM.need}` : 'mistr!';
          c.appendChild(small);
        }
        row.appendChild(c);
      }
      if (!unlocked(sp, pts)) {
        const note = document.createElement('span'); note.className = 'mt-lock';
        note.textContent = `Odemkne se za ${sp.need} ⭐ (chybí ${sp.need - pts})`;
        row.appendChild(note);
      }
      t.appendChild(row);
    }
  }

  // ---------- album nálepek ----------
  const STICKER_EMOJI = ['⭐', '🌟', '🎉', '🚀', '🦄', '🦉', '⚽', '🏒', '🏀', '🎯', '🍀', '🌈', '🔥', '💎', '🎈', '🐱', '🐶', '🦊', '🐸', '🐼', '🦁', '🐯', '🐙', '🦋'];
  const hash = (w) => [...w].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  let albumLetter = D.letters[0];
  const albumTabs = $('album-tabs');
  D.letters.forEach(L => {
    const b = document.createElement('button');
    b.className = 'tab'; b.dataset.l = L;
    b.addEventListener('click', () => renderAlbum(L));
    albumTabs.appendChild(b);
  });
  function renderAlbum(L) {
    albumLetter = L;
    const prog = store.get('stickers', {});
    const total = D.letters.reduce((n, x) => n + D.words[x].length, 0);
    const got = D.letters.reduce((n, x) => n + D.words[x].filter(w => G.hasSticker(prog, w)).length, 0);
    $('album-count').textContent = `${got}/${total}`;
    albumTabs.querySelectorAll('.tab').forEach(b => {
      const x = b.dataset.l;
      const n = D.words[x].filter(w => G.hasSticker(prog, w)).length;
      b.classList.toggle('on', x === L);
      b.innerHTML = '';
      b.append(document.createTextNode(x));
      const sm = document.createElement('small'); sm.textContent = `${n}/${D.words[x].length}`;
      b.appendChild(sm);
    });
    const page = $('album-page');
    page.innerHTML = '';
    const lower = L.toLowerCase();
    for (const w of D.words[L]) {
      const has = G.hasSticker(prog, w);
      const d = document.createElement('div');
      d.className = 'sticker' + (has ? ' got' : '');
      const h = hash(w);
      if (has) d.style.setProperty('--tilt', ((h % 9) - 4) + 'deg');
      const inner = document.createElement('span');
      const em = document.createElement('span'); em.className = 'st-emoji';
      em.textContent = has ? STICKER_EMOJI[h % STICKER_EMOJI.length] : '❔';
      inner.appendChild(em);
      // slovo se zvýrazněným y
      const re = new RegExp(`(${lower})([yý])`, 'gi');
      let last = 0, m;
      while ((m = re.exec(w))) {
        inner.appendChild(document.createTextNode(w.slice(last, m.index + 1)));
        const b = document.createElement('b'); b.textContent = m[2]; inner.appendChild(b);
        last = m.index + 2;
      }
      inner.appendChild(document.createTextNode(w.slice(last)));
      if (!has) {
        const n = Math.min(prog[w] || 0, G.STICKER_NEED);
        const dots = document.createElement('span'); dots.className = 'st-dots';
        dots.textContent = '●'.repeat(n) + '○'.repeat(G.STICKER_NEED - n);
        inner.appendChild(dots);
      }
      d.appendChild(inner);
      page.appendChild(d);
    }
    const full = D.words[L].every(w => G.hasSticker(prog, w));
    const master = document.createElement('div');
    master.className = 'sticker master' + (full ? '' : ' off');
    master.textContent = full ? `👑 Mistr písmene ${L}!` : `👑 Zlatá nálepka „Mistr písmene ${L}“ – za celou stránku`;
    page.appendChild(master);
  }

  // ---------- rekordy ----------
  function renderRecords() {
    const list = $('record-list');
    list.innerHTML = '';
    const recs = store.get('records', []);
    if (!recs.length) {
      const li = document.createElement('li'); li.className = 'empty';
      li.textContent = 'Zatím žádné rekordy. Zahraj si první lekci!';
      list.appendChild(li);
      return;
    }
    for (const r of recs) {
      const li = document.createElement('li');
      const main = document.createElement('div');
      const d = new Date(r.date);
      const sp = SPORTS.find(s => s.id === r.sport);
      const a = document.createElement('div'); a.className = 'rec-main';
      a.textContent = `${r.player || 'Hráč'} · ${r.correct} z ${r.total} správně`;
      const b = document.createElement('div'); b.className = 'rec-sub';
      b.textContent = `${d.getDate()}. ${d.getMonth() + 1}. ${d.getFullYear()} · ${LEVEL_NAMES[r.level]} · ${r.letters} ${sp ? sp.icon : ''}`;
      main.append(a, b);
      if (r.rounds > 1) {
        const o = document.createElement('div'); o.className = 'rec-ot';
        o.textContent = `⏱️ 1 lekce + ${r.rounds - 1}× prodloužení`;
        main.appendChild(o);
      }
      const p = document.createElement('div'); p.className = 'rec-pts'; p.textContent = `${r.points} ⭐`;
      li.append(main, p);
      list.appendChild(li);
    }
  }

  // ---------- záloha a obnova ----------
  // rozdíly Android / iPhone / prohlížeč řeší platforma.js
  const { native, plugin } = window.Platforma;
  function status(msg, err = false) {
    const s = $('backup-status');
    s.textContent = msg; s.hidden = !msg; s.classList.toggle('err', err);
  }
  function collectData() {
    const data = {};
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith('vs.')) { try { data[k.slice(3)] = JSON.parse(localStorage.getItem(k)); } catch { /* vynechat */ } }
      }
    } catch { /* úložiště nedostupné */ }
    return data;
  }
  async function exportBackup() {
    const json = JSON.stringify(G.makeBackup(collectData()), null, 1);
    const name = G.backupFileName(player);
    try {
      if (native()) {
        // telefon: uložit do dočasné složky a nabídnout „Uložit do…“ / Disk / e-mail
        const Filesystem = plugin('Filesystem');
        const Share = plugin('Share');
        const { uri } = await Filesystem.writeFile({ path: name, data: json, directory: 'CACHE', encoding: 'utf8' });
        await Share.share({ title: 'Záloha hry YPSILAND', files: [uri], dialogTitle: 'Kam uložit zálohu?' });
        status('✅ Záloha je připravená. Ulož ji třeba do Souborů nebo na Disk.');
      } else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
        a.download = name;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
        status(`✅ Záloha uložena do souboru ${name} (složka Stažené soubory).`);
      }
    } catch (e) {
      if (String(e && e.message).toLowerCase().includes('cancel')) status('');
      else status('Zálohu se nepodařilo uložit: ' + (e && e.message ? e.message : e), true);
    }
  }
  let pendingRestore = null;
  $('btn-backup').addEventListener('click', () => { status(''); $('dlg-backup').hidden = false; });
  $('btn-backup-close').addEventListener('click', () => { $('dlg-backup').hidden = true; });
  $('btn-export').addEventListener('click', exportBackup);
  $('btn-import').addEventListener('click', () => { $('import-file').value = ''; $('import-file').click(); });
  $('import-file').addEventListener('change', async (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    const res = G.parseBackup(await f.text());
    if (!res.ok) { status(res.error, true); return; }
    pendingRestore = res.backup;
    const s = G.backupSummary(res.backup);
    const d = s.created;
    $('restore-summary').textContent =
      `Hráč: ${s.player} · ⭐ ${s.points} ${bodu(s.points)} · 🏅 ${s.medals} medailí · 🌟 ${s.stickers} nálepek ` +
      `(záloha ze dne ${d.getDate()}. ${d.getMonth() + 1}. ${d.getFullYear()})`;
    $('dlg-restore').hidden = false;
  });
  $('restore-no').addEventListener('click', () => { pendingRestore = null; $('dlg-restore').hidden = true; });
  $('restore-yes').addEventListener('click', () => {
    if (!pendingRestore) return;
    try {
      Object.keys(localStorage).filter(k => k.startsWith('vs.')).forEach(k => localStorage.removeItem(k));
      for (const [k, v] of Object.entries(pendingRestore.data)) localStorage.setItem('vs.' + k, JSON.stringify(v));
    } catch (err) {
      $('dlg-restore').hidden = true;
      status('Obnovení se nepovedlo: ' + err.message, true);
      return;
    }
    location.reload();
  });

  // skryté části aplikace
  if (!G.FEATURES.stickers) document.querySelector('[data-go="album"]').hidden = true;
  if (!G.FEATURES.backup) $('btn-backup').hidden = true;

  // ---------- tlačítko Zpět (jen Android; iPhone ho nemá – stačí tlačítka ← v aplikaci) ----------
  // dialog → zavřít, hra → „Opravdu skončit?“, výsledek a ostatní obrazovky → domů, domů → zavřít aplikaci
  function back() {
    const open = (id) => !$(id).hidden;
    if (open('dlg-name')) return 'stay';            // přezdívku je potřeba vyplnit
    for (const id of ['dlg-restore', 'dlg-backup', 'dlg-theme']) if (open(id)) { $(id).hidden = true; return 'dialog'; }
    if (open('dlg-quit')) { $('dlg-quit').hidden = true; return 'dialog'; }   // = Hrát dál
    if (current === 'game') { $('dlg-quit').hidden = false; return 'quit?'; }
    if (current !== 'home') { window.Anim && Anim.stop(); refreshHome(); show('home'); return 'home'; }
    return 'exit';
  }
  // napojení na Android nesmí nikdy zastavit zbytek aplikace
  try {
    const App = plugin('App');
    if (native() && App) App.addListener('backButton', () => { if (back() === 'exit') App.exitApp(); });
  } catch (e) { window.ErrorLog && ErrorLog.record('tlačítko Zpět', e); }

  // zvuk zap/vyp
  // zvuk jde přepnout na hlavní obrazovce i kdykoli během lekce (obě tlačítka ukazují stejný stav)
  function refreshSound() {
    const on = window.Sound && Sound.enabled;
    $('btn-sound').textContent = on ? '🔊' : '🔇';
    $('btn-sound').classList.toggle('muted', !on);
    $('btn-game-sound').textContent = on ? '🔊' : '🔇';
    $('btn-game-sound').classList.toggle('muted', !on);
  }
  function toggleSound() { Sound.setEnabled(!Sound.enabled); refreshSound(); if (Sound.enabled) Sound.bounce(); }
  $('btn-sound').addEventListener('click', toggleSound);
  $('btn-game-sound').addEventListener('click', toggleSound);
  refreshSound();
  refreshHome();
  window.Anim && Anim.attach($('stage'));

  const pick = (a) => a[Math.random() * a.length | 0];

  // ukončení hry
  $('btn-quit').addEventListener('click', () => { $('dlg-quit').hidden = false; });
  $('dlg-no').addEventListener('click', () => { $('dlg-quit').hidden = true; });
  $('dlg-yes').addEventListener('click', () => {
    $('dlg-quit').hidden = true;
    session.round--;
    lesson = null;
    window.Anim && Anim.stop();
    refreshHome();
    show(session.round > 0 ? 'result' : 'home');
  });

  // klávesnice (pro zkoušení na počítači)
  document.addEventListener('keydown', (e) => {
    if (current !== 'game' || !$('dlg-quit').hidden) return;
    if (e.key === 'Enter') {
      if (!$('btn-check').hidden) check();
      else if (!$('btn-next').hidden) next();
      return;
    }
    const k = e.key.toLowerCase();
    const allowed = sel.level === 'easy' ? ['i', 'y'] : ['i', 'í', 'y', 'ý'];
    if (allowed.includes(k)) answer(k);
  });

  // ---------- přezdívka hráče ----------
  let player = store.get('player', '');
  function refreshPlayer() {
    $('btn-player').hidden = !player;
    $('player-hello').textContent = player;
    $('res-player').textContent = player ? '🏅 ' + player : '';
  }
  function askName() {
    $('name-input').value = player;
    $('dlg-name').hidden = false;
    setTimeout(() => $('name-input').focus(), 50);
  }
  $('name-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const v = $('name-input').value.trim().slice(0, 16);
    if (!v) { $('name-input').focus(); return; }
    const firstTime = !player;
    player = v;
    store.set('player', player);
    $('dlg-name').hidden = true;
    refreshPlayer();
    if (firstTime && !store.get('theme', null)) openThemes();
  });

  // ---------- vzhled ----------
  const THEME_COLOR = { owl: '#121a52', unicorn: '#57208a' };
  function applyTheme(t) {
    if (!THEME_COLOR[t]) t = 'owl';
    if (t === 'owl') delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = t;
    document.querySelector('meta[name="theme-color"]').content = THEME_COLOR[t];
    document.querySelectorAll('.theme-card').forEach(c => c.classList.toggle('on', c.dataset.theme === t));
  }
  function openThemes() { $('dlg-theme').hidden = false; }
  document.querySelectorAll('.theme-card').forEach(c => c.addEventListener('click', () => {
    store.set('theme', c.dataset.theme);
    applyTheme(c.dataset.theme);
    setTimeout(() => { $('dlg-theme').hidden = true; }, 250);
  }));
  $('btn-theme').addEventListener('click', openThemes);
  applyTheme(store.get('theme', 'owl'));
  $('btn-player').addEventListener('click', askName);
  refreshPlayer();
  if (!player) askName();

  // ---------- pomocník pro automatické testy (jen s ?test v adrese) ----------
  if (/[?&]test\b/.test(location.search)) {
    window.__ypsi = {
      // správné odpovědi aktuální věty
      answers: () => lesson ? gapsOf(lesson.sentences[lesson.idx]).map(g => g.answer) : null,
      lessonIds: () => lesson ? lesson.sentences.map(s => s.id) : null,
      back: () => back(),
      // zobrazí konkrétní věty (kontrola zalamování)
      show(ids, level = 'hard') {
        sel.level = level;
        session = { round: 1, correct: 0, total: 0, used: new Set() };
        lesson = { sentences: ids.map(id => D.sentences.find(s => s.id === id)), idx: 0, correct: 0, total: 0, results: [], seen: [], stickerWords: [] };
        buildAnswerButtons(); show('game'); showSentence();
      },
    };
  }

  // ---------- seznam slov ----------
  let wordsLetter = D.letters[0];
  const tabs = $('word-tabs');
  D.letters.forEach(L => {
    const b = document.createElement('button');
    b.className = 'tab'; b.textContent = L; b.dataset.l = L;
    b.addEventListener('click', () => renderWords(L));
    tabs.appendChild(b);
  });
  function renderWords(L) {
    wordsLetter = L;
    tabs.querySelectorAll('.tab').forEach(b => b.classList.toggle('on', b.dataset.l === L));
    const list = $('word-list');
    list.innerHTML = '';
    const lower = L.toLowerCase();
    for (const w of D.words[L]) {
      const d = document.createElement('div');
      d.className = 'word';
      // zvýraznit y/ý hned za procvičovaným písmenem
      const re = new RegExp(`(${lower})([yý])`, 'gi');
      let last = 0, m;
      while ((m = re.exec(w))) {
        d.appendChild(document.createTextNode(w.slice(last, m.index + 1)));
        const b = document.createElement('b'); b.textContent = m[2];
        d.appendChild(b);
        last = m.index + 2;
      }
      d.appendChild(document.createTextNode(w.slice(last)));
      list.appendChild(d);
    }
  }
})();
