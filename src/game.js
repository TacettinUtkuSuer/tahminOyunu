// Oyunun saf kuralları: DOM ve Firebase bilmez, testleri tests/game.test.js içinde.

export const COUNTS = [10, 15, 20];
export const LIMITS = [15, 30, 45, 60, 90, 0]; // saniye, 0: süresiz
export const POINTS = [100, 75, 55, 40, 25];
export const POINTS_REST = 10;

/** " 1 250,5 " -> 1250.5. Nokta ve virgül yalnızca ondalık ayırıcıdır. Geçersizse null. */
export function parseGuess(text) {
  const s = String(text ?? '').replace(/\s/g, '').replace(',', '.');
  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(s)) return null;
  const n = Number(s);
  return Math.abs(n) <= 1e15 ? n : null;
}

/** Ondalık virgüllü; binlik için nokta yerine boşluk (nokta girişte ondalık demek). */
export function formatNumber(n) {
  const [int, dec] = Math.abs(n)
    .toLocaleString('en-US', { useGrouping: false, maximumFractionDigits: 9 })
    .split('.');
  const grouped = int.length > 4 ? int.replace(/\B(?=(\d{3})+$)/g, '\u00a0') : int;
  return (n < 0 ? '−' : '') + grouped + (dec ? ',' + dec : '');
}

// Kayan nokta artıkları (0.1000000000000001) eşitliği bozmasın.
const errorOf = (guess, answer) => Math.round(Math.abs(guess - answer) * 1e6) / 1e6;

/** Sıralı listeye 1, 1, 3 biçiminde ortak sıra verir. */
function withRanks(sorted, same) {
  let rank = 0;
  return sorted.map((row, i) => {
    if (i === 0 || !same(sorted[i - 1], row)) rank = i + 1;
    return { ...row, rank };
  });
}

const byName = (a, b) => a.name.localeCompare(b.name, 'tr');

/**
 * Bir sorunun sonucu. Uzaklık eşitse önce gönderen üst sırayı alır (tied: hız belirledi).
 * Tahmin göndermeyen en sonda, sırasız ve 0 puan.
 */
export function scoreQuestion(players = {}, guesses = {}, answer) {
  const rows = Object.entries(players).map(([id, p]) => ({ id, name: p.name, guess: guesses[id]?.value, at: guesses[id]?.at }));
  const answered = rows
    .filter((r) => typeof r.guess === 'number')
    .map((r) => ({ ...r, error: errorOf(r.guess, answer) }))
    .sort((a, b) => a.error - b.error || a.at - b.at || byName(a, b))
    .map((r, i, all) => ({ ...r, tied: [all[i - 1], all[i + 1]].some((o) => o?.error === r.error) }));
  const missing = rows
    .filter((r) => typeof r.guess !== 'number')
    .sort(byName)
    .map((r) => ({ ...r, guess: null, error: null, rank: null, points: 0 }));
  return [
    ...withRanks(answered, (a, b) => a.error === b.error && a.at === b.at)
      .map((r) => ({ ...r, points: POINTS[r.rank - 1] ?? POINTS_REST })),
    ...missing,
  ];
}

/** Cevabı açılmış soru sayısı. */
export function playedCount(room) {
  if (room.status === 'finished') return room.playedCount ?? 0;
  if (room.status === 'lobby') return 0;
  return room.currentIndex + (room.status === 'revealed' ? 1 : 0);
}

/** Genel sıralama her seferinde tahminlerden hesaplanır; "geri al" puanları bozamaz. */
export function standings(room) {
  const total = {};
  for (const id of (room.questionIds ?? []).slice(0, playedCount(room))) {
    const key = 'q_' + id;
    for (const r of scoreQuestion(room.players, room.guesses?.[key], room.questions[key].cevap)) {
      total[r.id] = (total[r.id] ?? 0) + r.points;
    }
  }
  const rows = Object.entries(room.players ?? {})
    .map(([id, p]) => ({ id, name: p.name, total: total[id] ?? 0 }))
    .sort((a, b) => b.total - a.total || byName(a, b));
  return withRanks(rows, (a, b) => a.total === b.total);
}

/** questions.json içinden kullanılabilir, tekil soruları alır. */
export function validQuestions(data) {
  const seen = new Set();
  return (Array.isArray(data?.sorular) ? data.sorular : []).filter((q) => {
    const ok = Number.isInteger(q?.id) && !seen.has(q.id) && Number.isFinite(q.cevap)
      && typeof q.soru === 'string' && q.soru.trim() && typeof q.birim === 'string' && q.birim.trim();
    if (ok) seen.add(q.id);
    return ok;
  });
}

/** Kullanılmamışlardan rastgele n soru; yetmiyorsa null. */
export function pickQuestions(pool, usedIds, n, random = Math.random) {
  const used = new Set(usedIds);
  const free = pool.filter((q) => !used.has(q.id));
  if (free.length < n) return null;
  for (let i = free.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [free[i], free[j]] = [free[j], free[i]];
  }
  return free.slice(0, n);
}
