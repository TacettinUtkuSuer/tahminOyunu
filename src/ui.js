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
