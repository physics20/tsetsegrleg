// Бүх дэлгэцэд ижил харагдах ☰ цэс. Нэг удаа үүсгэж, дэлгэц солигдох бүрт
// `sync()`-ээр агуулгыг (од, хүүхэд, акаунт, багш эсэх) шинэчилнэ.
import { sfx } from './audio.js';

export function createAppMenu({ onChild, onAccount, onAnimal, onDashboard, onMakeGame }) {
  const host = document.createElement('div');
  host.className = 'app-menu';
  host.hidden = true;
  host.innerHTML = `
    <button
      class="menu-toggle"
      type="button"
      data-menu-toggle
      aria-expanded="false"
      aria-controls="appMenu"
      aria-label="Меню"
    >
      <span class="menu-bars" aria-hidden="true"><i></i><i></i><i></i></span>
    </button>

    <div class="app-menu-panel" id="appMenu" hidden>
      <p class="menu-star"><span aria-hidden="true">⭐</span><strong data-menu-stars>0</strong><span>од</span></p>
      <button class="menu-row" type="button" data-menu-child>
        <span class="menu-ico" aria-hidden="true">👶</span>
        <span class="menu-label" data-menu-child-name>Хүүхэд сонгох</span>
        <span class="menu-arrow" aria-hidden="true">›</span>
      </button>
      <button class="menu-row" type="button" data-menu-account>
        <span class="menu-ico" aria-hidden="true" data-menu-account-emoji>🔐</span>
        <span class="menu-label" data-menu-account-name>Нэвтрэх</span>
        <span class="menu-arrow" aria-hidden="true">›</span>
      </button>
      <div class="menu-sep" aria-hidden="true"></div>
      <button class="menu-row" type="button" data-menu-animal>
        <span class="menu-ico" aria-hidden="true">🖍</span>
        <span class="menu-label">Амьтнаа амилуул</span>
      </button>
      <button class="menu-row" type="button" data-menu-dashboard>
        <span class="menu-ico" aria-hidden="true">📊</span>
        <span class="menu-label">Дүн</span>
      </button>
      <button class="menu-row" type="button" data-menu-game hidden>
        <span class="menu-ico" aria-hidden="true">🎮</span>
        <span class="menu-label">Тоглоом хийх</span>
      </button>
    </div>`;
  document.body.append(host);

  const toggle = host.querySelector('[data-menu-toggle]');
  const panel = host.querySelector('#appMenu');
  const starsEl = host.querySelector('[data-menu-stars]');
  const childRow = host.querySelector('[data-menu-child]');
  const childEl = host.querySelector('[data-menu-child-name]');
  const accountEmojiEl = host.querySelector('[data-menu-account-emoji]');
  const accountNameEl = host.querySelector('[data-menu-account-name]');
  const gameRow = host.querySelector('[data-menu-game]');

  const setOpen = (open) => {
    toggle.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    toggle.setAttribute('aria-label', open ? 'Меню хаах' : 'Меню');
    panel.hidden = !open;
    if (open) panel.querySelector('button')?.focus({ preventScroll: true });
  };

  toggle.addEventListener('click', (e) => {
    e.stopPropagation();
    sfx('tap');
    setOpen(panel.hidden);
  });

  // Цэсний мөр дарахад цэс хаагдаад үйлдэл нь ажиллана.
  panel.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!e.target.closest('button')) return;
    setOpen(false);
  });

  host.querySelector('[data-menu-child]').addEventListener('click', () => onChild?.());
  host.querySelector('[data-menu-account]').addEventListener('click', () => onAccount?.());
  host.querySelector('[data-menu-animal]').addEventListener('click', () => onAnimal?.());
  host.querySelector('[data-menu-dashboard]').addEventListener('click', () => onDashboard?.());
  gameRow.addEventListener('click', () => onMakeGame?.());

  // Гадуур дарах / Esc — хаана ч ижил ажиллана.
  document.addEventListener('click', (e) => {
    if (!panel.hidden && !host.contains(e.target)) setOpen(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !panel.hidden) {
      setOpen(false);
      toggle.focus();
    }
  });

  function sync({
    visible = true,
    stars = 0,
    childName = '',
    accountName = '',
    accountEmoji = '🔐',
    isTeacher = false,
    signedIn = false,
  } = {}) {
    host.hidden = !visible;
    if (!visible) setOpen(false);
    starsEl.textContent = String(stars);
    childRow.hidden = !signedIn || isTeacher;
    childEl.textContent = childName || 'Хүүхэд сонгох';
    accountEmojiEl.textContent = accountName ? accountEmoji : '🔐';
    accountNameEl.textContent = accountName || 'Нэвтрэх';
    gameRow.hidden = !isTeacher;
  }

  return { sync, close: () => setOpen(false) };
}
