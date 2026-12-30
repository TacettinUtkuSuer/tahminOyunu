import qrcode from '../vendor/qrcode.mjs';
import { moveStatus, serverTimestamp, timeLeft, updateRoom } from './firebase.js';
import {
  COUNTS, LIMITS, formatNumber, pickQuestions, playedCount, scoreQuestion, standings, validQuestions,
} from './game.js';
import { $, MEDALS, app, confetti, countUp, drawClock, esc, finalTiming, speed } from './ui.js';

const STORE = 'tahmin.usedQuestions';
const LIMIT_STORE = 'tahmin.limit';
const GRACE_MS = 700; // son saniyede gönderilen tahmin yoldayken kilitleme
const LOCK_MS = 1800; // kilit ekranı ile cevabın açılması arası
const joinUrl = location.href.split('#')[0].replace(/index\.html$/, '');

let room = null;
let screen = null;
let pool = null; // null: yükleniyor, false: okunamadı
let busyUntil = 0;
let revealTimer;
let clockTimer;

const used = () => JSON.parse(localStorage.getItem(STORE) ?? '[]');
const markUsed = (id) => {
  const ids = used();
  if (!ids.includes(id)) localStorage.setItem(STORE, JSON.stringify([...ids, id]));
};

const players = () => Object.entries(room.players ?? {});
const current = () => room.questions[`q_${room.questionIds[room.currentIndex]}`];
const guessesFor = (q) => room.guesses?.[`q_${q.id}`] ?? {};

export function render(next) {
  room = next;
  const key = [room.status, room.gameId, room.currentIndex].join('|');
  if (key !== screen) {
    screen = key;
    clearTimeout(revealTimer);
    clearInterval(clockTimer);
    ({ question, locked, revealed, finished }[room.status] ?? lobby)();
  }
  refresh();
}

/** Ekranı baştan kurmadan değişen parçalar: katılanlar ve cevap sayacı. */
function refresh() {
  const list = $('#players');
  if (!list) return;
  if (room.status === 'question') {
    const guesses = guessesFor(current());
    const done = players().filter(([id]) => guesses[id] != null).length;
    $('#counter').textContent = `${done} / ${players().length} kişi cevapladı`;
    list.innerHTML = players().map(([id, p]) =>
      `<li class="${guesses[id] != null ? 'done' : ''}">${esc(p.name)}</li>`).join('');
  } else {
    $('#counter').textContent = players().length ? `${players().length} oyuncu hazır` : 'Oyuncular bekleniyor…';
    list.innerHTML = players().map(([id, p]) =>
      `<li>${esc(p.name)} <button data-kick="${esc(id)}" aria-label="${esc(p.name)} adlı oyuncuyu çıkar">✕</button></li>`).join('');
  }
}

// Bir tıklamadan sonra kısa süre yeni tıklama alınmaz: "Sonraki soru"ya çift
// basınca aynı yerde beliren "Cevaplar" düğmesi tetiklenmesin.
const actions = {};
app.addEventListener('click', async (event) => {
  const button = event.target.closest('button');
  if (!button || Date.now() < busyUntil) return;
  const { act, kick, start } = button.dataset;
  busyUntil = Date.now() + (kick ? 0 : 700);
  try {
    if (kick) await updateRoom({ [`players/${kick}`]: null });
    else if (start) await startGame(Number(start));
    else await actions[act]?.();
  } catch (error) {
    console.error(error);
    alert(/permission/i.test(error.code ?? error.message)
      ? 'Firebase izin vermedi. README.md dosyasındaki "Kuralları yapıştır" adımını güncel dosyayla tekrarla.'
      : 'İşlem kaydedilemedi. İnternet bağlantısını kontrol edip tekrar dene.');
  }
});

const controls = (primary, { undo = true, finish = true } = {}) => `
  <footer class="controls">
    <button class="btn" data-act="undo" ${undo ? '' : 'disabled'}>↶ Geri al</button>
    ${primary}
    ${finish ? '<button class="btn" data-act="finish">Oyunu bitir</button>' : '<span></span>'}
  </footer>`;

const header = () => `
  <header class="bar"><span class="badge">Soru ${room.currentIndex + 1} / ${room.questionCount}</span>
    <b id="clock" class="clock"></b>
    <span class="muted">${esc(joinUrl.replace(/^https?:\/\//, ''))}</span></header>`;

// ---- Lobi ----

function lobby() {
  const qr = qrcode(0, 'M');
  qr.addData(joinUrl);
  qr.make();
  app.innerHTML = `
    <main class="stage lobby">
      <section class="qr pop">
        ${qr.createSvgTag({ cellSize: 8, margin: 16, scalable: true })}
        <p>${esc(joinUrl.replace(/^https?:\/\//, ''))}</p>
      </section>
      <section>
        <h1>🎯 Tahmin Oyunu</h1>
        <p>Telefonunla kodu okut, adını yaz, katıl.</p>
        <h2 id="counter"></h2>
        <ul id="players" class="chips"></ul>
      </section>
    </main>
    <footer class="controls">
      <div class="group">${COUNTS.map((n) => `<button class="btn primary" data-start="${n}">${n} soru başlat</button>`).join('')}
        <label class="limit">Süre
          <select id="limit">${LIMITS.map((s) => `<option value="${s}">${s ? `${s} saniye` : 'Süresiz'}</option>`).join('')}</select>
        </label></div>
      <span id="pool" class="muted" aria-live="polite"></span>
      <div class="group">
        <button class="btn" data-act="clearPlayers">Oyuncuları temizle</button>
        <button class="btn" data-act="resetHistory">Soru geçmişini sıfırla</button>
      </div>
    </footer>`;
  const limit = $('#limit');
  const saved = Number(localStorage.getItem(LIMIT_STORE) ?? 30);
  limit.value = LIMITS.includes(saved) ? saved : 30;
  limit.onchange = () => localStorage.setItem(LIMIT_STORE, limit.value);
  loadPool();
}

async function loadPool() {
  try {
    const response = await fetch('questions.json', { cache: 'no-store' });
    if (!response.ok) throw new Error(`questions.json: ${response.status}`);
    pool = validQuestions(await response.json());
  } catch (error) {
    console.error(error);
    pool = false;
  }
  showPool();
}

function showPool(warning) {
  const el = $('#pool');
  if (!el) return;
  const ids = new Set(used());
  const left = pool ? pool.filter((q) => !ids.has(q.id)).length : 0;
  el.classList.toggle('bad', Boolean(warning) || pool === false);
  el.textContent = pool === false ? 'questions.json okunamadı.' : (warning ?? `${left} kullanılmamış soru`);
}

async function startGame(count) {
  const limit = Number($('#limit').value);
  await loadPool(); // yeni eklenen sorular da sayılsın
  if (!pool) return;
  const picked = pickQuestions(pool, used(), count);
  if (!picked) {
    const ids = new Set(used());
    const left = pool.filter((q) => !ids.has(q.id)).length;
    showPool(`${count} soru için yeterli soru yok (kalan: ${left}). Geçmişi sıfırla ya da soru ekle.`);
    return;
  }
  await updateRoom({
    ...openQuestion(),
    gameId: Date.now(),
    limit,
    questionCount: count,
    currentIndex: 0,
    playedCount: null,
    questionIds: picked.map((q) => q.id),
    // Soruların kopyası odada durur; questions.json değişse de süren oyun bozulmaz.
    questions: Object.fromEntries(picked.map((q) => [`q_${q.id}`, {
      id: q.id, soru: q.soru, birim: q.birim, cevap: q.cevap, kategori: q.kategori ?? '', kisa_not: q.kisa_not ?? '',
    }])),
    guesses: null,
  });
}

actions.resetHistory = () => {
  if (!confirm('Bu cihazdaki soru geçmişi silinsin mi? Eski sorular yeniden çıkabilir.')) return;
  localStorage.removeItem(STORE);
  showPool();
};

actions.clearPlayers = () => {
  if (confirm('Bütün oyuncular çıkarılsın mı?')) return updateRoom({ players: null });
};

// ---- Oyun ----

/** Soruyu tahmine açar; süre her açılışta baştan başlar. */
const openQuestion = () => ({ status: 'question', startedAt: serverTimestamp() });

function question() {
  const q = current();
  markUsed(q.id);
  app.innerHTML = `
    ${header()}
    <main class="stage">
      ${q.kategori ? `<p class="muted">${esc(q.kategori)}</p>` : ''}
      <h1 class="q pop">${esc(q.soru)}</h1>
      <p class="unit pop late">Birim: <b>${esc(q.birim)}</b></p>
      <h2 id="counter"></h2>
      <ul id="players" class="chips small"></ul>
    </main>
    ${controls('<button class="btn primary big" data-act="lock">Cevaplar</button>', { undo: room.currentIndex > 0 })}`;
  const tick = () => {
    const left = timeLeft(room);
    drawClock(left);
    if (left > -GRACE_MS) return;
    clearInterval(clockTimer);
    moveStatus('question', 'locked').catch(console.error);
  };
  tick();
  clockTimer = setInterval(tick, 200);
}

function locked() {
  app.innerHTML = `
    ${header()}
    <main class="stage"><div class="logo drop">🔒</div><h1 class="pop">Tahminler kilitlendi</h1></main>
    ${controls('<button class="btn primary big" disabled>Cevap geliyor…</button>')}`;
  revealTimer = setTimeout(() => moveStatus('locked', 'revealed').catch(console.error), LOCK_MS);
}

function revealed() {
  const q = current();
  const rows = scoreQuestion(room.players, guessesFor(q), q.cevap);
  const last = room.currentIndex + 1 >= room.questionCount;
  // Liste sondan başa açılır, birinci en son görünür.
  const step = Math.min(0.35, 3 / Math.max(1, rows.length));
  app.innerHTML = `
    ${header()}
    <main class="stage split">
      <section>
        <p class="muted">${esc(q.soru)}</p>
        <div class="answer pop"><small>Doğru cevap</small><strong><span id="answer"></span> ${esc(q.birim)}</strong></div>
        ${q.kisa_not ? `<p class="note">${esc(q.kisa_not)}</p>` : ''}
      </section>
      <section>
        <h2>Kim bilmiş?</h2>
        <ol class="rows ${rows.length > 6 ? 'compact' : ''} ${rows.length > 9 ? 'two' : ''}">${rows.map((r, i) => `
          <li class="slide ${r.rank === 1 ? 'first' : ''}" style="animation-delay:${1.2 + (rows.length - 1 - i) * step}s">
            <i>${MEDALS[r.rank] ?? r.rank ?? '–'}</i><b>${esc(r.name)}</b>
            <span>${speed(r, room)}</span>
            <em>${r.guess === null ? 'göndermedi' : r.error === 0 ? 'Tam isabet!' : formatNumber(r.guess)}</em></li>`).join('')}</ol>
      </section>
    </main>
    ${controls(last
    ? '<button class="btn primary big" data-act="finish">Kazananı göster</button>'
    : '<button class="btn primary big" data-act="next">Sonraki soru →</button>', { finish: !last })}`;
  countUp($('#answer'), q.cevap);
}

function finished() {
  const rows = standings(room);
  const anyPoints = rows.some((r) => r.total > 0);
  const rest = rows.filter((r) => !anyPoints || r.rank > 3);
  const timing = finalTiming(rest.length);
  const places = anyPoints ? [2, 1, 3].map((rank) => [rank, rows.filter((r) => r.rank === rank)]) : [];
  app.innerHTML = `
    <main class="stage">
      <h1>${anyPoints ? '🏆 Kazanan' : 'Oyun bitti'}</h1>
      <div class="podium" style="--start:${timing.podium}s">${places.filter(([, list]) => list.length).map(([rank, list]) => `
        <div class="place p${rank}"><b>${list.map((r) => esc(r.name)).join('<br>')}</b>
          <div>${MEDALS[rank]}<small>${list[0].total} puan</small></div></div>`).join('')}</div>
      <ol class="rows compact columns">${rest.map((r, i) => `
        <li class="slide" style="animation-delay:${0.4 + (rest.length - 1 - i) * timing.step}s"><i>${r.rank}</i><b>${esc(r.name)}</b><span></span><em>${r.total}</em></li>`).join('')}</ol>
    </main>
    ${controls('<button class="btn primary big" data-act="newGame">Yeni oyun</button>', { finish: false })}`;
  if (anyPoints) setTimeout(() => { if (room.status === 'finished') confetti(); }, (timing.podium + 2.8) * 1000);
}

actions.lock = () => updateRoom({ status: 'locked' });
actions.next = () => updateRoom({ ...openQuestion(), currentIndex: room.currentIndex + 1 });

actions.finish = () => {
  const last = room.status === 'revealed' && room.currentIndex + 1 >= room.questionCount;
  if (!last && !confirm('Oyun şimdi bitirilsin mi? Cevabı açılmamış soru puana sayılmaz.')) return;
  return updateRoom({ status: 'finished', playedCount: playedCount(room) });
};

actions.undo = () => {
  if (room.status === 'locked') return updateRoom(openQuestion());
  if (room.status === 'revealed') {
    if (!confirm('Soru yeniden tahmine açılsın mı? Oyuncular cevabı görmüş olabilir.')) return;
    return updateRoom(openQuestion());
  }
  if (room.status === 'finished') {
    const open = room.playedCount > room.currentIndex ? { status: 'revealed' } : openQuestion();
    return updateRoom({ ...open, playedCount: null });
  }
  if (room.currentIndex > 0) return updateRoom({ status: 'revealed', currentIndex: room.currentIndex - 1 });
};

actions.newGame = () => updateRoom({
  status: 'lobby', gameId: null, questionCount: null, currentIndex: null, playedCount: null, limit: null, startedAt: null,
  questionIds: null, questions: null, guesses: null,
});
