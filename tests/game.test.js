import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseGuess, formatNumber, scoreQuestion, standings, validQuestions, pickQuestions } from '../src/game.js';

const people = (...names) => Object.fromEntries(names.map((n) => [n, { name: n }]));
const brief = (rows) => rows.map((r) => [r.name, r.rank, r.points]);

test('sayı girişi', () => {
  assert.equal(parseGuess(' 1 250,5 '), 1250.5);
  assert.equal(parseGuess('1.25'), parseGuess('1,25'));
  assert.equal(parseGuess('1.250'), 1.25);
  assert.equal(parseGuess('0'), 0);
  assert.equal(parseGuess('-3,5'), -3.5);
  for (const bad of ['', '  ', 'abc', '1.250,5', '1,2,3', '12m', '1e5', '-', '.', '9'.repeat(20)]) {
    assert.equal(parseGuess(bad), null, bad);
  }
});

test('sayı gösterimi', () => {
  assert.equal(formatNumber(1.25), '1,25');
  assert.equal(formatNumber(1923), '1923');
  assert.equal(formatNumber(42195), '42\u00a0195');
  assert.equal(formatNumber(-0.5), '−0,5');
});

// Tahminler gönderim sırasına göre verilir: [ad, değer] -> { ad: { value, at } }
const sent = (...list) => Object.fromEntries(list.map(([name, value], i) => [name, { value, at: 1000 + i }]));

test('puan sıraya göre sabit, 6. ve sonrası 10, göndermeyen 0', () => {
  const rows = scoreQuestion(people('a', 'b', 'c', 'd', 'e', 'f', 'g', 'x'),
    sent(['g', 5000], ['f', 900], ['e', 200], ['d', 110], ['c', 103], ['b', 101], ['a', 100]), 100);
  assert.deepEqual(rows.map((r) => r.points), [100, 75, 55, 40, 25, 10, 10, 0]);
  assert.equal(rows.at(-1).rank, null);
  assert.ok(rows.every((r) => !r.tied));
});

test('uzaklık eşitse hızlı olan üst sırayı alır', () => {
  const rows = scoreQuestion(people('a', 'b', 'c'), sent(['b', 90], ['c', 50], ['a', 90]), 100);
  assert.deepEqual(brief(rows), [['b', 1, 100], ['a', 2, 75], ['c', 3, 55]]);
  assert.deepEqual(rows.map((r) => r.tied), [true, true, false]);
  assert.deepEqual(brief(scoreQuestion(people('a', 'b'), sent(['b', 1.1], ['a', 1.3]), 1.2)),
    [['b', 1, 100], ['a', 2, 75]]);
});

test('hız, daha yakın tahmini geçemez', () => {
  assert.deepEqual(brief(scoreQuestion(people('a', 'b'), sent(['a', 90], ['b', 99]), 100)),
    [['b', 1, 100], ['a', 2, 75]]);
});

test('aynı anda gelen eşit tahminler sırayı paylaşır', () => {
  const same = { value: 90, at: 5 };
  assert.deepEqual(brief(scoreQuestion(people('a', 'b', 'c'), { a: same, b: same, c: { value: 0, at: 1 } }, 100)),
    [['a', 1, 100], ['b', 1, 100], ['c', 3, 55]]);
});

test('0 tahmini geçerli bir tahmindir', () => {
  assert.equal(scoreQuestion(people('a'), sent(['a', 0]), 5)[0].points, 100);
});

test('genel sıralama yalnızca açılmış soruları sayar', () => {
  const room = {
    status: 'question', currentIndex: 1, questionIds: [7, 9],
    questions: { q_7: { cevap: 10 }, q_9: { cevap: 10 } },
    players: people('a', 'b'),
    guesses: { q_7: sent(['a', 10], ['b', 11]), q_9: sent(['b', 10]) },
  };
  const totals = (r) => standings(r).map((s) => [s.name, s.total, s.rank]);
  assert.deepEqual(totals(room), [['a', 100, 1], ['b', 75, 2]]);
  assert.deepEqual(totals({ ...room, status: 'revealed' }), [['b', 175, 1], ['a', 100, 2]]);
  assert.deepEqual(totals({ ...room, status: 'finished', playedCount: 1 }), [['a', 100, 1], ['b', 75, 2]]);
});

test('soru seçimi kullanılmışları atlar, yetmezse başlatmaz', () => {
  const pool = Array.from({ length: 12 }, (_, i) => ({ id: i + 1 }));
  const picked = pickQuestions(pool, [1, 2], 10);
  assert.equal(new Set(picked.map((q) => q.id)).size, 10);
  assert.ok(!picked.some((q) => q.id <= 2));
  assert.equal(pickQuestions(pool, [1, 2, 3], 10), null);
});

test('questions.json içindeki her soru geçerli ve tekil', () => {
  const data = JSON.parse(readFileSync(new URL('../questions.json', import.meta.url), 'utf8'));
  assert.equal(validQuestions(data).length, data.sorular.length);
  const texts = data.sorular.map((q) => q.soru.trim().toLocaleLowerCase('tr'));
  assert.equal(new Set(texts).size, texts.length, 'mükerrer soru metni var');
});
