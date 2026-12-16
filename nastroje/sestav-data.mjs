// Sestaví app/data.js z obsah/vety.md a obsah/vyjmenovana-slova.md
// a offline zásobník webové verze app/sw.js (seznam všech souborů hry + otisk jejich obsahu).
// Spuštění: node nastroje/sestav-data.mjs
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const vety = readFileSync(join(root, 'obsah', 'vety.md'), 'utf8');
const slovaMd = readFileSync(join(root, 'obsah', 'vyjmenovana-slova.md'), 'utf8');

const LETTERS = ['B', 'L', 'M', 'P', 'S', 'V', 'Z'];
const LEVELS = { 'Lehká': 'easy', 'Střední': 'medium', 'Těžká': 'hard' };

// ---------- vyjmenovaná slova ----------
const words = {};
{
  let cur = null;
  for (const line of slovaMd.split(/\r?\n/)) {
    const h = line.match(/^## (.+)$/);
    if (h) { cur = LETTERS.includes(h[1].trim()) ? h[1].trim() : null; continue; }
    if (cur && line.trim() && !line.startsWith('(') && !words[cur]) {
      words[cur] = line.split(',').map(s => s.trim()).filter(Boolean);
    }
  }
}

// ---------- kořeny pro vysvětlení ----------
// základní slovo -> části slov, podle kterých se pozná příbuznost
const STEMS = {
  'být': ['byl', 'být', 'býv', 'zbyt', 'zbýt'],
  'bydlit': ['bydl'],
  'obyvatel': ['obyvatel', 'obýv'],
  'byt': ['byt'],
  'příbytek': ['příbyt'],
  'nábytek': ['nábyt'],
  'dobytek': ['dobyt'],
  'obyčej': ['obyčej'],
  'bystrý': ['bystr', 'bystř'],
  'bylina': ['bylin'],
  'kobyla': ['kobyl'],
  'býk': ['býk', 'býč'],
  'Přibyslav': ['přibysl'],
  'babyka': ['babyk'],
  'Bydžov': ['bydžov'],
  'Zbyněk': ['zbyněk', 'zbyňk'],
  'Zbyšek': ['zbyš'],

  'slyšet': ['slyš'],
  'mlýn': ['mlýn', 'mlyn'],
  'blýskat se': ['blýsk', 'blysk'],
  'polykat': ['polyk'],
  'plynout': ['plyn'],
  'plýtvat': ['plýtv'],
  'vzlykat': ['vzlyk'],
  'lysý': ['lys'],
  'lýtko': ['lýtk'],
  'lýko': ['lýk'],
  'lyže': ['lyž'],
  'pelyněk': ['pelyň', 'pelyn'],
  'plyš': ['plyš'],
  'plytký': ['plytk'],
  'slynout': ['slyn'],
  'Volyně': ['volyn', 'volyň'],

  'mýt': ['mýt', 'myj', 'myl', 'myt', 'myč', 'myc', 'mýdl', 'umyv', 'umýv'],
  'myslit': ['mysl', 'myšl', 'mýšl'],
  'mýlit se': ['mýl'],
  'hmyz': ['hmyz'],
  'myš': ['myš'],
  'hlemýžď': ['hlemýžď', 'hlemýžd'],
  'mýtit': ['mýtin', 'mýtí', 'mýtil', 'mýtit'],
  'zamykat': ['myk'],
  'smýkat': ['smýk', 'smyk'],
  'dmýchat': ['dmých', 'dmych'],
  'chmýří': ['chmýř'],
  'nachomýtnout se': ['chomýt'],
  'Litomyšl': ['litomyšl'],
  'Kamýk': ['kamýk'],

  'pýcha': ['pých', 'pyšn'],
  'pytel': ['pyt'],
  'pysk': ['pysk'],
  'netopýr': ['netopýr', 'netopýř'],
  'slepýš': ['slepýš'],
  'pyl': ['pyl'],
  'kopyto': ['kopyt', 'kopýt'],
  'klopýtat': ['klopýt'],
  'třpytit se': ['třpyt'],
  'zpytovat': ['zpyt'],
  'pykat': ['pyk'],
  'pýr': ['pýr'],
  'pýřit se': ['pýř'],
  'čepýřit se': ['čepýř'],
  'Pyšely': ['pyšel'],

  'syn': ['syn'],
  'sytý': ['syt'],
  'sýr': ['sýr'],
  'syrový': ['syrov'],
  'sychravý': ['sychr'],
  'usychat': ['sych'],
  'sýkora': ['sýkor'],
  'sýček': ['sýč'],
  'sysel': ['sysel', 'sysl'],
  'syčet': ['syč', 'syk'],
  'sypat': ['syp', 'sýp'],

  'vysoký': ['vysok', 'výšk', 'výš', 'vyšš'],
  'výt': ['výt'],
  'výskat': ['výsk'],
  'zvykat': ['zvyk'],
  'žvýkat': ['žvýk', 'žvyk'],
  'vydra': ['vydr'],
  'výr': [],
  'vyžle': ['vyžl'],
  'povyk': ['povyk'],
  'výheň': ['výhe', 'výhn'],

  'brzy': ['brzy'],
  'jazyk': ['jazyk', 'jazýč'],
  'nazývat': ['nazýv'],
  'Ruzyně': ['ruzyn', 'ruzyň'],
};

// celé slovo -> základní slovo (přednost před kořeny)
const EXACT = {
  'my': 'my', 'vy': 'vy',
  'omyl': 'mýlit se',
  'vyl': 'výt', 'vyla': 'výt', 'vyje': 'výt', 'vyjí': 'výt',
  'výr': 'výr', 'výra': 'výr',
};

// zvláštní vysvětlení pro slova s i/í, která se pletou s vyjmenovanými
const I_NOTES = {
  'bil': '„bil“ je od slova bít (tlouct). Nezaměňuj s „byl“ (být).',
  'bily': '„bily“ je od slova bít (tlouct). Nezaměňuj s „byly“ (být).',
  'bili': '„bili“ je od slova bít (tlouct). Nezaměňuj s „byli“ (být).',
  'bít': '„bít“ znamená tlouct. Nezaměňuj s „být“ (existovat).',
  'bijí': '„bijí“ je od slova bít (tlouct).',
  'mi': '„mi“ znamená „mně“ (dej mi). Nezaměňuj s „my“ (my jdeme).',
  'mít': '„mít“ znamená vlastnit. Nezaměňuj s „mýt“ (umývat).',
  'mlít': '„mlít“ není vyjmenované slovo, i když „mlýn“ je.',
  'líže': '„líže“ je od slova lízat. Nezaměňuj s „lyže“.',
  'blízko': '„blízko“ není příbuzné s „blýskat se“.',
  'blíž': '„blíž“ není příbuzné s „blýskat se“.',
  'plíce': '„plíce“ nejsou příbuzné se slovem „plyn“.',
  'plížila': '„plížit se“ není příbuzné s „plynout“.',
  'pil': '„pil“ je od slova pít. Nezaměňuj s „pyl“ (z květů).',
  'píchnout': '„píchnout“ není příbuzné s „pýcha“.',
  'slepice': '„slepice“ není příbuzná se „slepýš“.',
  'sírové': '„sírový“ je ze síry. Nezaměňuj se „sýrový“ (ze sýra).',
  'sípal': '„sípat“ znamená chraptivě dýchat. Nezaměňuj se „sypat“.',
  'vilo': '„vilo“ je od slova vít (vít věnec). Nezaměňuj s „vylo“ (výt).',
  'vily': '„vila“ je dům. Nezaměňuj s „vyla“ (vlčice vyla).',
  'vile': '„vila“ je dům. Nezaměňuj s „vyla“ (vlčice vyla).',
  'víru': '„vír“ je ve vodě. Nezaměňuj s „výr“ (sova).',
  'zvířata': '„zvíře“ není příbuzné se „zvykat“.',
  'zívá': '„zívat“ není příbuzné s „nazývat“.',
  'zíval': '„zívat“ není příbuzné s „nazývat“.',
  'zívala': '„zívat“ není příbuzné s „nazývat“.',
  'kamínek': '„kamínek“ je od slova kámen. Nezaměňuj s „Kamýk“.',
  'míchal': '„míchat“ není příbuzné s „dmýchat“.',
  'míchala': '„míchat“ není příbuzné s „dmýchat“.',
  'míchám': '„míchat“ není příbuzné s „dmýchat“.',
  'smíchem': '„smích“ není příbuzné se „smýkat“.',
  'milý': '„milý“ není příbuzné s „mýlit se“.',
  // doplněno ve verzi 1.4
  'bila': '„bila“ je od slova bít (tlouct). Nezaměňuj s „byla“ (být).',
  'bije': '„bije“ je od slova bít (tlouct).',
  'rozbil': '„rozbil“ je od slova rozbít (rozbít na kusy). Nezaměňuj s „byl“ (být).',
  'rozbitý': '„rozbitý“ je od slova rozbít (rozbít na kusy).',
  'rozbité': '„rozbité“ je od slova rozbít (rozbít na kusy).',
  'přibil': '„přibil“ je od slova přibít (zatlouct hřebíkem). Nezaměňuj s „přibyl“ (přibýt = je toho víc).',
  'odbily': '„odbily“ je od slova odbít (hodiny bijí).',
  'odbíjely': '„odbíjely“ je od slova odbíjet (hodiny bijí).',
  'si': '„si“ je zájmeno (umyj si ruce, sedni si).',
  'jsi': '„jsi“ je tvar slova být (ty jsi), ale po s se tu píše i.',
  'bliká': '„bliká“ je od slova blikat, to není příbuzné s „blýskat se“.',
  'blikají': '„blikají“ je od slova blikat, to není příbuzné s „blýskat se“.',
  'blikala': '„blikala“ je od slova blikat, to není příbuzné s „blýskat se“.',
  'blikat': '„blikat“ není příbuzné s „blýskat se“.',
  'pije': '„pije“ je od slova pít. Nezaměňuj s „pyl“ (z květů).',
  'pili': '„pili“ je od slova pít. Nezaměňuj s „pyl“ (z květů).',
  'napil': '„napil“ je od slova napít se. Nezaměňuj s „pyl“ (z květů).',
  'napila': '„napila“ je od slova napít se. Nezaměňuj s „pyl“ (z květů).',
  'napije': '„napije“ je od slova napít se. Nezaměňuj s „pyl“ (z květů).',
  'napij': '„napij“ je od slova napít se. Nezaměňuj s „pyl“ (z květů).',
  'pichlavý': '„pichlavý“ je od slova píchat, není příbuzné s „pýcha“.',
  'vila': '„vila“ je od slova vít (vít věnec). Nezaměňuj s „vyla“ (vlčice vyla).',
  'vír': '„vír“ je ve vodě. Nezaměňuj s „výr“ (sova).',
  'zívali': '„zívat“ není příbuzné s „nazývat“.',
  'zívají': '„zívat“ není příbuzné s „nazývat“.',
  'zívalo': '„zívat“ není příbuzné s „nazývat“.',
  'zívl': '„zívnout“ není příbuzné s „nazývat“.',
};

function explainY(word, gapIdx) {
  const w = word.toLowerCase();
  if (EXACT[w]) return baseText(word, EXACT[w]);
  let best = null;
  for (const [base, stems] of Object.entries(STEMS)) {
    for (const s of stems) {
      let i = w.indexOf(s);
      while (i !== -1) {
        if (i <= gapIdx && gapIdx < i + s.length && (!best || s.length > best.len)) {
          best = { base, len: s.length };
        }
        i = w.indexOf(s, i + 1);
      }
    }
  }
  if (best) return baseText(word, best.base);
  if (gapIdx === 1 && /^v[yý]/.test(w)) {
    return { base: 'vy-', text: `„${word}“ začíná předponou vy-/vý-, ta se píše vždy s y.` };
  }
  return null;
}

function baseText(word, base) {
  const same = word.toLowerCase() === base.toLowerCase();
  return {
    base,
    text: same
      ? `„${word}“ je vyjmenované slovo, píše se y.`
      : `„${word}“ patří k vyjmenovanému slovu „${base}“, píše se y.`,
  };
}

function explainI(word, letter) {
  const w = word.toLowerCase();
  const long = letter === 'í';
  const note = I_NOTES[w];
  const basic = `„${word}“ není vyjmenované ani příbuzné slovo, píše se ${long ? 'í' : 'i'}.`;
  return note ? `${note} Píše se ${long ? 'í' : 'i'}.` : basic;
}

// ---------- věty ----------
const sentences = [];
const problems = [];
const review = [];
{
  let letter = null, level = null;
  for (const line of vety.split(/\r?\n/)) {
    const h2 = line.match(/^## (.+)$/);
    if (h2) { letter = LETTERS.includes(h2[1].trim()) ? h2[1].trim() : null; level = null; continue; }
    const h3 = line.match(/^### (.+)$/);
    if (h3) { level = LEVELS[h3[1].trim()] || null; continue; }
    const m = line.match(/^(\d+)\.\s+(.+)$/);
    if (!m || !letter || !level) continue;
    const num = +m[1];
    const raw = m[2].trim();
    const id = `${letter}-${level}-${num}`;

    // rozdělit na části: text / mezera
    const parts = [];
    const gaps = [];
    const tokenRe = /[\p{L}\[\]]+|[^\p{L}\[\]]+/gu;
    for (const tok of raw.match(tokenRe)) {
      if (!tok.includes('[')) { parts.push(tok); continue; }
      const filled = tok.replace(/\[(.)\]/g, '$1');
      let pos = 0;
      const re = /\[(.)\]/g;
      let last = 0, mm, shift = 0;
      while ((mm = re.exec(tok))) {
        if (mm.index > last) parts.push(tok.slice(last, mm.index));
        const ans = mm[1];
        const gapIdx = mm.index - shift;
        shift += 2;
        if (!'iíyý'.includes(ans)) problems.push(`${id}: neplatná odpověď "${ans}"`);
        if (level === 'easy' && !'iy'.includes(ans)) problems.push(`${id}: lehká věta má dlouhé ${ans}`);
        let expl, sticker = null;
        if ('yý'.includes(ans)) {
          const e = explainY(filled, gapIdx);
          if (!e) { problems.push(`${id}: nenašel jsem vysvětlení pro „${filled}“`); expl = `„${filled}“ – píše se ${ans}.`; }
          else {
            expl = e.text;
            // nálepka = vyjmenované slovo ze seznamu, ke kterému slovo patří (předpona vy- nálepku nemá)
            if (e.base !== 'vy-') {
              // slovo v seznamu může být v závorkách, např. „(Pyšely)“ – závorky se při hledání přehlížejí
              sticker = words[letter].find((w) => {
                const bare = w.replace(/^\((.*)\)$/, '$1');
                return bare === e.base || bare.startsWith(e.base + ' ');
              }) || null;
              if (!sticker) problems.push(`${id}: „${e.base}“ není v seznamu slov pro ${letter}`);
            }
          }
        } else expl = explainI(filled, ans);
        gaps.push(ans);
        const part = { gap: gaps.length - 1, answer: ans, word: filled, expl };
        if (sticker) part.sticker = sticker;
        parts.push(part);
        review.push(`${id}\t${filled}\t${ans}\t${expl}`);
        last = mm.index + mm[0].length;
      }
      if (last < tok.length) parts.push(tok.slice(last));
      void pos;
    }
    if (!gaps.length) problems.push(`${id}: věta nemá žádnou mezeru`);
    sentences.push({ id, letter, level, text: raw.replace(/\[(.)\]/g, '$1'), parts });
  }
}

// ---------- kontrola počtů ----------
const counts = {};
for (const s of sentences) counts[`${s.letter}-${s.level}`] = (counts[`${s.letter}-${s.level}`] || 0) + 1;

// ---------- pokrytí nálepek: každé slovo ze seznamu musí mít aspoň jednu mezeru ----------
const usedStickers = new Set(sentences.flatMap((s) => s.parts.filter((p) => p.sticker).map((p) => p.sticker)));
const noSticker = LETTERS.flatMap((L) => words[L].filter((w) => !usedStickers.has(w)).map((w) => `${L}: ${w}`));
if (noSticker.length) console.log('Slova bez věty (nálepku nejde získat):', noSticker.join(', '));

// verze aplikace z jediného místa (android/app/build.gradle), aby seděla i v záznamu chyb
let version = '?';
try {
  const g = readFileSync(join(root, 'android', 'app', 'build.gradle'), 'utf8');
  version = `${g.match(/versionName "([^"]+)"/)[1]} (${g.match(/versionCode (\d+)/)[1]})`;
} catch { /* bez Androidu */ }

const data = { version, letters: LETTERS, words, sentences };
writeFileSync(join(root, 'app', 'data.js'),
  '// Vygenerováno z obsah/vety.md a obsah/vyjmenovana-slova.md – needitovat ručně.\n' +
  'window.DATA = ' + JSON.stringify(data) + ';\n');
writeFileSync(join(root, 'nastroje', 'vysvetleni-kontrola.txt'), review.join('\n') + '\n');

// ---------- offline zásobník pro webovou verzi (iPhone) ----------
// Každá změna kteréhokoli souboru hry změní otisk → iPhone si při příštím spuštění s internetem stáhne novou verzi.
const appDir = join(root, 'app');
const files = [];
(function walk(dir, rel) {
  for (const name of readdirSync(dir).sort()) {
    const full = join(dir, name), r = rel ? rel + '/' + name : name;
    if (statSync(full).isDirectory()) walk(full, r);
    else if (r !== 'sw.js') files.push(r);
  }
})(appDir, '');
const hash = createHash('sha256');
// textové soubory bez ohledu na konce řádků (Windows CRLF / GitHub LF), aby otisk vyšel všude stejně
const TEXT = /\.(js|html|css|json|webmanifest|md|txt|svg)$/;
for (const f of files) {
  const buf = readFileSync(join(appDir, f));
  hash.update(f); hash.update(TEXT.test(f) ? buf.toString('utf8').replace(/\r\n/g, '\n') : buf);
}
const cacheName = `ypsiland-${version.replace(/[^\w.]+/g, '-')}-${hash.digest('hex').slice(0, 10)}`;
writeFileSync(join(appDir, 'sw.js'), `// Vygenerováno nástrojem nastroje/sestav-data.mjs – needitovat ručně.
// Offline zásobník webové verze: při instalaci uloží všechny soubory hry, pak hra běží i bez internetu.
// Nová verze se stáhne na pozadí a projeví se při dalším spuštění. Data hráče (localStorage) se nemažou.
const CACHE = ${JSON.stringify(cacheName)};
const FILES = ${JSON.stringify(['./', ...files], null, 1)};

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('ypsiland-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true, cacheName: CACHE })
    .then((hit) => hit || fetch(e.request)));
});
`);

console.log('Věty:', sentences.length, '· offline zásobník:', files.length, 'souborů');
console.log('Počty:', counts);
if (problems.length) { console.log('PROBLÉMY:'); for (const p of problems) console.log(' -', p); process.exitCode = 1; }
else console.log('Bez problémů.');
