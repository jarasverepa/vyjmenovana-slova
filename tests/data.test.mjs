// Kontrola obsahu: věty, mezery, vysvětlení, seznam slov.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const ctx = { window: {} };
vm.runInNewContext(readFileSync(new URL('../app/data.js', import.meta.url), 'utf8'), ctx);
const D = ctx.window.DATA;
const gaps = (s) => s.parts.filter((p) => typeof p === 'object');

test('celkem 1830 vět, správné počty na písmeno', () => {
  assert.equal(D.sentences.length, 1830);
  for (const L of D.letters) {
    const n = (lv) => D.sentences.filter((s) => s.letter === L && s.level === lv).length;
    const expected = L === 'Z' ? [81, 69, 60] : [105, 90, 75];
    assert.deepEqual([n('easy'), n('medium'), n('hard')], expected, `písmeno ${L}`);
  }
});

test('počet mezer odpovídá obtížnosti', () => {
  for (const s of D.sentences) {
    const n = gaps(s).length;
    if (s.level === 'easy') assert.equal(n, 1, s.id);
    if (s.level === 'medium') assert.equal(n, 2, s.id);
    if (s.level === 'hard') assert.ok(n >= 3 && n <= 4, `${s.id}: ${n}`);
  }
});

test('lehká obtížnost má jen krátké i / y, ostatní i / í / y / ý', () => {
  for (const s of D.sentences) {
    for (const g of gaps(s)) {
      assert.ok((s.level === 'easy' ? 'iy' : 'iíyý').includes(g.answer), `${s.id}: ${g.answer}`);
    }
  }
});

test('mezera je vždy hned za procvičovaným písmenem', () => {
  for (const s of D.sentences) {
    let text = '';
    for (const p of s.parts) {
      if (typeof p === 'string') { text += p; continue; }
      assert.equal(text.slice(-1).toLowerCase(), s.letter.toLowerCase(), `${s.id}: „${p.word}“`);
      text += p.answer;
    }
  }
});

test('každá mezera má vysvětlení, které zmiňuje dané slovo', () => {
  for (const s of D.sentences) {
    for (const g of gaps(s)) {
      assert.ok(g.expl && g.expl.length > 10, s.id);
      // vysvětlení zmiňuje slovo nebo jeho základní tvar (stejný začátek)
      assert.ok(g.expl.toLowerCase().includes(`„${g.word.slice(0, 3).toLowerCase()}`), `${s.id}: ${g.expl}`);
      const letter = g.answer === 'y' || g.answer === 'ý' ? 'y' : g.answer;
      const e = g.expl.toLowerCase();
      assert.ok(e.includes(`píše se ${letter}`) || e.includes('s y'), `${s.id}: ${g.expl}`);
    }
  }
});

test('lehké věty pro každé písmeno obsahují i „i“ i „y“', () => {
  for (const L of D.letters) {
    const a = D.sentences.filter((s) => s.letter === L && s.level === 'easy').map((s) => gaps(s)[0].answer);
    assert.ok(a.filter((x) => x === 'y').length >= 5, L);
    assert.ok(a.filter((x) => x === 'i').length >= 5, L);
  }
});

test('nálepky: každé slovo ze seznamu jde získat a každá nálepka patří ke slovu ze seznamu', () => {
  const stickers = new Set(D.sentences.flatMap((s) => gaps(s).filter((g) => g.sticker).map((g) => g.sticker)));
  for (const L of D.letters) for (const w of D.words[L]) assert.ok(stickers.has(w), `${L}: „${w}“ nemá žádnou větu`);
  const all = new Set(D.letters.flatMap((L) => D.words[L]));
  for (const w of stickers) assert.ok(all.has(w), w);
  // mezery s „i“ nálepku nedávají
  for (const s of D.sentences) for (const g of gaps(s)) if ('ií'.includes(g.answer)) assert.ok(!g.sticker, s.id);
});

test('žádná věta se neopakuje', () => {
  const texts = D.sentences.map((s) => s.text);
  assert.equal(new Set(texts).size, texts.length);
});

test('seznam vyjmenovaných slov podle schválení', () => {
  assert.equal(D.words.B[0], 'být');
  assert.ok(!D.words.B.includes('by'));
  assert.ok(D.words.B.indexOf('babyka') === D.words.B.indexOf('(Přibyslav)') - 1, 'babyka před (Přibyslav)');
  assert.ok(D.words.Z.includes('Ruzyně'));
  for (const L of D.letters) assert.ok(D.words[L].length >= 4, L);
});
