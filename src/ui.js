import { formatNumber } from './game.js';

export const app = document.getElementById('app');
export const $ = (selector, root = app) => root.querySelector(selector);

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ESCAPES[c]);

export const MEDALS = { 1: '🥇', 2: '🥈', 3: '🥉' };

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Doğru cevabı 0'dan hedefe sayarak gösterir. */
export function countUp(el, target, ms = 1100) {
  const start = performance.now();
  const whole = Math.trunc(target);
  const step = (now) => {
    const t = Math.min(1, (now - start) / ms);
    if (t === 1 || calm) { el.textContent = formatNumber(target); return; }
    el.textContent = formatNumber(Math.round(whole * (1 - (1 - t) ** 3)));
    requestAnimationFrame(step);
  };
  step(start);
}

/** "12,4 sn" ya da bilinmiyorsa boş. Yalnızca hızın sırayı belirlediği satırlarda gösterilir. */
export const speed = (row, room) => {
  const ms = row.at - room.startedAt;
  return row.tied && ms >= 0 ? `${(ms / 1000).toFixed(1).replace('.', ',')} sn` : '';
};

/** Geri sayımı çizer; süre bitince true döner. */
export function drawClock(ms) {
  const el = $('#clock');
  if (el && ms !== Infinity) {
    const seconds = Math.max(0, Math.ceil(ms / 1000));
    el.textContent = `⏱ ${seconds}`;
    el.classList.toggle('hurry', seconds <= 5);
  }
  return ms <= 0;
}

/** Final açılışı: liste sondan başa, sonra 3., 2., 1. TV ve telefonlar aynı süreyi kullanır. */
export const finalTiming = (listLength) => {
  const step = Math.min(0.6, 5 / Math.max(1, listLength));
  const podium = 0.4 + listLength * step;
  return { step, podium, total: podium + 4 };
};

export function confetti() {
  if (calm) return;
  const colors = ['#ffd166', '#4cc9f0', '#ef476f', '#06d6a0', '#ffffff'];
  const box = document.createElement('div');
  box.className = 'confetti';
  box.innerHTML = Array.from({ length: 90 }, (_, i) => `<i style="left:${Math.random() * 100}%;`
    + `background:${colors[i % colors.length]};animation-delay:${Math.random() * 2.5}s;`
    + `animation-duration:${2.5 + Math.random() * 2.5}s"></i>`).join('');
  document.body.append(box);
  setTimeout(() => box.remove(), 8000);
}

export const showMessage = (title, text) => {
  app.innerHTML = `<main class="center"><h1>${esc(title)}</h1><p class="muted">${esc(text)}</p></main>`;
};
