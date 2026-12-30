import { joinRoom, sendGuess, timeLeft } from './firebase.js';
import { formatNumber, parseGuess, scoreQuestion, standings } from './game.js';
import { $, MEDALS, app, confetti, countUp, drawClock, esc, finalTiming, speed } from './ui.js';

const STORE = 'tahmin.playerId';
const urlId = new URLSearchParams(location.hash.split('?')[1]).get('p');
const storedId = localStorage.getItem(STORE);

let room = null;
let playerId = storedId;
let screen = null;
let timer;
let finalTimer;

function remember(id) {
  playerId = id;
  localStorage.setItem(STORE, id);
  history.replaceState(null, '', `#/?p=${id}`);
}

export function render(next) {
  room = next;
  const me = room.players?.[playerId];
  const key = me ? [room.status, room.gameId, room.currentIndex].join('|') : 'join';
  if (key !== screen) {
    screen = key;
    clearInterval(timer);
    if (!me) joinScreen();
    else {
      remember(playerId);
      ({ question, locked, revealed, finished }[room.status] ?? lobby)(me);
    }
  }
  const count = $('#count');
  if (count) count.textContent = Object.keys(room.players ?? {}).length;
}

function joinScreen() {
  app.innerHTML = `
    <main class="center">
      <div class="logo">🎯</div>
      <h1>Tahmin Oyunu</h1>
      <form id="join" class="stack">
        <input id="name" class="field" maxlength="20" placeholder="Adın" aria-label="Adın"
          autocomplete="given-name" enterkeyhint="go" required>
        <button class="btn primary">Oyuna katıl</button>
      </form>
      <div id="same" class="stack" aria-live="polite"></div>
    </main>`;

  // Bağlantı başka birinin telefonundan kopyalanmış olabilir: kimliği sormadan üstlenme.
  if (!storedId && urlId && room.players?.[urlId]) askSame(urlId);

  $('#join').onsubmit = (event) => {
    event.preventDefault();
    const name = $('#name').value.trim().replace(/\s+/g, ' ');
    if (!name) return;
    const lower = (s) => s.toLocaleLowerCase('tr');
    const taken = Object.entries(room.players ?? {}).find(([, p]) => lower(p.name) === lower(name));
    if (taken) askSame(taken[0]);
    else enter(playerId ?? newId(), name);
  };
}

// crypto.randomUUID yalnızca https'te var; yerel ağda denerken de çalışsın.
const newId = () => 'p' + Array.from(crypto.getRandomValues(new Uint8Array(8)),
  (b) => b.toString(16).padStart(2, '0')).join('');

function askSame(id) {
  $('#same').innerHTML = `
    <p><b>${esc(room.players[id].name)}</b> zaten oyunda. Sen misin?</p>
    <button class="btn" id="yes">Evet, devam et</button>
    <p class="muted">Değilsen farklı bir ad yaz.</p>`;
  $('#yes').onclick = () => { remember(id); render(room); };
}

function enter(id, name) {
  remember(id);
  joinRoom(id, name).catch(() => {
    const box = $('#same');
    if (box) box.innerHTML = '<p class="bad">Katılamadın, tekrar dene.</p>';
  });
}

function lobby(me) {
  app.innerHTML = `
    <main class="center">
      <div class="logo pulse">🎯</div>
      <h1>Hoş geldin, ${esc(me.name)}</h1>
      <p>Oyunun başlaması bekleniyor…</p>
      <p class="muted"><b id="count"></b> kişi hazır</p>
    </main>`;
}

const current = () => room.questions[`q_${room.questionIds[room.currentIndex]}`];
const guessesFor = (q) => room.guesses?.[`q_${q.id}`] ?? {};
const progress = () => `Soru ${room.currentIndex + 1} / ${room.questionCount}`;

function question(me) {
  const q = current();
  const sent = guessesFor(q)[playerId]?.value;
  app.innerHTML = `
    <main class="play">
      <div class="bar"><span>${progress()}</span><b id="clock" class="clock"></b><span>${esc(me.name)}</span></div>
      <h2 class="q pop">${esc(q.soru)}</h2>
      <form id="guess" class="stack">
        <label class="unitfield">
          <input id="value" class="field" inputmode="decimal" autocomplete="off" enterkeyhint="send"
            placeholder="Tahminin" aria-label="Tahminin (${esc(q.birim)})"
            value="${sent == null ? '' : String(sent).replace('.', ',')}">
          <span>${esc(q.birim)}</span>
        </label>
        <p id="preview" class="preview"></p>
        <button class="btn primary" id="send">Gönder</button>
        <p id="state" class="state" aria-live="polite"></p>
      </form>
    </main>`;

  const input = $('#value');
  const preview = $('#preview');
  const state = $('#state');
  const button = $('#send');
  let latest = 0;

  const showPreview = () => {
    const n = parseGuess(input.value);
    preview.classList.toggle('bad', n === null && input.value.trim() !== '');
    if (n !== null) preview.textContent = `${formatNumber(n)} ${q.birim}`;
    else preview.textContent = input.value.trim() ? 'Sadece sayı yaz. Ondalık için tek virgül ya da nokta.' : '';
  };
  const showSent = (n) => {
    state.className = 'state good';
    state.textContent = `✓ Tahminin alındı: ${formatNumber(n)} ${q.birim}`;
    button.textContent = 'Tahmini güncelle';
  };
  const fail = (text) => { state.className = 'state bad'; state.textContent = text; };

  input.oninput = showPreview;
  showPreview();
  if (sent != null) showSent(sent);

  const tick = () => {
    if (!drawClock(timeLeft(room))) {
      input.disabled = button.disabled = false;
      return;
    }
    if (button.disabled) return;
    input.disabled = button.disabled = true;
    if (guessesFor(q)[playerId] == null) fail('Süre doldu, tahmin göndermedin.');
  };
  tick();
  timer = setInterval(tick, 200);

  $('#guess').onsubmit = async (event) => {
    event.preventDefault();
    const n = parseGuess(input.value);
    if (n === null) { fail('Geçerli bir sayı yaz.'); input.focus(); return; }
    // Aynı sayıyı yeniden göndermek gönderim anını geciktirmesin.
    if (guessesFor(q)[playerId]?.value === n) { showSent(n); return; }
    const mine = ++latest;
    state.className = 'state';
    state.textContent = 'Gönderiliyor…';
    try {
      await sendGuess(q.id, playerId, n);
      if (mine === latest) showSent(n);
    } catch {
      if (mine === latest) fail('Gönderilemedi, tekrar dene.');
    }
  };
}

function locked() {
  const q = current();
  const sent = guessesFor(q)[playerId]?.value;
  app.innerHTML = `
    <main class="center">
      <div class="logo drop">🔒</div>
      <h1>Tahminler kilitlendi</h1>
      <p>${sent == null ? 'Tahmin göndermedin.' : `Tahminin: <b>${formatNumber(sent)} ${esc(q.birim)}</b>`}</p>
    </main>`;
}

function revealed(me) {
  const q = current();
  const rows = scoreQuestion(room.players, guessesFor(q), q.cevap);
  const mine = rows.find((r) => r.id === playerId);
  app.innerHTML = `
    <main class="play">
      <div class="bar"><span>${progress()}</span><span>${esc(me.name)}</span></div>
      <p class="muted">${esc(q.soru)}</p>
      <div class="answer pop"><small>Doğru cevap</small><strong><span id="answer"></span> ${esc(q.birim)}</strong></div>
      <div class="result pop late">
        ${mine.rank
    ? `<b>${MEDALS[mine.rank] ?? ''} Bu soruda ${mine.rank}. oldun</b>`
    : '<b>Tahmin göndermedin</b>'}
      </div>
      <ol class="rows">${rows.map((r) => row(r, speed(r, room), r.guess === null ? '—' : formatNumber(r.guess))).join('')}</ol>
      ${q.kisa_not ? `<p class="muted">${esc(q.kisa_not)}</p>` : ''}
    </main>`;
  countUp($('#answer'), q.cevap);
}

function finished() {
  // Kazananı telefon değil televizyon açıklasın.
  const rest = standings(room).filter((r) => r.rank > 3).length;
  app.innerHTML = `
    <main class="center"><div class="logo pulse">🏆</div><h1>Kazanan açıklanıyor…</h1>
      <p class="muted">Televizyona bak!</p></main>`;
  clearTimeout(finalTimer);
  const shown = screen;
  finalTimer = setTimeout(() => { if (screen === shown) finalResults(); }, finalTiming(rest).total * 1000);
}

function finalResults() {
  const rows = standings(room);
  const mine = rows.find((r) => r.id === playerId);
  const winners = rows.filter((r) => r.rank === 1);
  app.innerHTML = `
    <main class="play">
      <div class="answer pop"><small>${winners.length > 1 ? 'Kazananlar' : 'Kazanan'}</small>
        <strong>🏆 ${winners.map((r) => esc(r.name)).join(', ')}</strong></div>
      <div class="result pop late"><b>${mine.rank === 1 ? 'Tebrikler, kazandın!' : `${mine.rank}. oldun`}</b>
        <span class="points">${mine.total}</span></div>
      <ol class="rows">${rows.map((r) => row(r, '', r.total)).join('')}</ol>
    </main>`;
  if (mine.rank === 1) confetti();
}

const row = (r, middle, last) => `
  <li class="${r.id === playerId ? 'me' : ''}"><i>${r.rank ?? '–'}</i><b>${esc(r.name)}</b>
    <span>${middle}</span><em>${last}</em></li>`;
