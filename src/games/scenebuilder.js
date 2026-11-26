import { sfx, speak } from '../audio.js';
import { pic } from '../illustrations.js';

const PLACES = [
  { id: 'forest', name: 'Ой', emoji: '🌳' },
  { id: 'sea', name: 'Далай', emoji: '🌊' },
  { id: 'steppe', name: 'Тал', emoji: '🏔️' },
];

const STICKERS = ['🐰', '🦊', '🐻', '🐟', '🐦', '🐴', '🦋', '🌷'];

export function startSceneBuilder(api) {
  let place = null;
  let sticker = STICKERS[0];
  let count = 0;

  api.progress(0, 3);

  function drawPicking() {
    api.content(`
      <div class="prompt-row">
        <div class="prompt-copy">
          <p class="round-tag">Миний дүр зураг</p>
          <p class="prompt">Хаана тоглох вэ? Газраа сонго.</p>
        </div>
        <button class="icon-btn speak" type="button" data-say aria-label="Дахин сонсох">🔊</button>
      </div>

      <div class="place-pick">
        ${PLACES.map(
          (p) => `
          <button class="choice" type="button" data-place="${p.id}" style="max-width:170px">
            <span class="choice-img">${pic(p.emoji, { size: 1.8 })}</span>
            <span class="choice-label">${p.name}</span>
          </button>`,
        ).join('')}
      </div>
    `);

    api.root.querySelector('[data-say]').addEventListener('click', () => {
      speak('Хаана тоглох вэ? Газраа сонго.');
    });

    api.root.querySelectorAll('[data-place]').forEach((btn) => {
      btn.addEventListener('click', () => {
        place = PLACES.find((p) => p.id === btn.dataset.place);
        api.star();
        sfx('ok');
        api.progress(1, 3);
        drawScene();
      });
    });

    speak('Хаана тоглох вэ? Газраа сонго.');
  }

  function drawScene() {
    api.content(`
      <div class="prompt-row">
        <div class="prompt-copy">
          <p class="round-tag">${place.name}</p>
          <p class="prompt">Зургаа дарж амьтдаа байрлуул.</p>
        </div>
        <button class="icon-btn speak" type="button" data-say aria-label="Дахин сонсох">🔊</button>
      </div>

      <div class="builder-scene place-${place.id}" id="builder-scene"></div>

      <div class="builder-tray" id="tray">
        ${STICKERS.map(
          (s, i) => `
          <button class="sticker-btn${i === 0 ? ' active' : ''}" type="button" data-sticker="${s}">${pic(s)}</button>`,
        ).join('')}
      </div>

      <div class="story-actions">
        <button class="big-btn primary" type="button" data-done disabled>Болсон ✓</button>
      </div>
    `);

    const scene = api.root.querySelector('#builder-scene');
    const done = api.root.querySelector('[data-done]');

    api.root.querySelector('[data-say]').addEventListener('click', () => {
      speak('Зургаа дарж амьтдаа байрлуул.');
    });

    api.root.querySelectorAll('[data-sticker]').forEach((btn) => {
      btn.addEventListener('click', () => {
        api.root.querySelectorAll('[data-sticker]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        sticker = btn.dataset.sticker;
        sfx('tap');
      });
    });

    scene.addEventListener('click', (e) => {
      if (e.target !== scene) return;
      const rect = scene.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 100;
      const y = ((e.clientY - rect.top) / rect.height) * 100;

      const item = document.createElement('span');
      item.className = 'placed';
      item.innerHTML = pic(sticker);
      item.style.left = `${x}%`;
      item.style.top = `${y}%`;
      scene.appendChild(item);

      count += 1;
      api.star();
      sfx('ok');
      api.progress(Math.min(count + 1, 3), 3);

      if (count >= 2) {
        done.disabled = false;
      }
      if (count === 1) {
        speak('Сайн байна! Дахин нэг амьтан нэмж болно.');
      }
    });

    done.addEventListener('click', () => {
      api.finish({ correct: 3, total: 3 });
    });

    speak('Зургаа дарж амьтдаа байрлуул.');
  }

  drawPicking();
}
