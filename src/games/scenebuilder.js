import { sfx, speak } from '../audio.js';
import { asset } from '../content/assets.js';
import { PLACES } from '../content/build.js';
import { SCENE_STICKERS as STICKERS } from '../content/legacy.js';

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
          <p class="prompt">Хаана тоглох вэ? Газраа сонгоорой.</p>
        </div>
        <button class="icon-btn speak" type="button" data-say aria-label="Асуултыг дахин сонсох">🔊</button>
      </div>

      <div class="place-pick">
        ${PLACES.map(
          (p) => `
          <button class="choice" type="button" data-place="${p.id}" style="max-width:170px">
            <span class="choice-img"><img src="${asset(p.asset).src}" alt="${p.name}" draggable="false" /></span>
            <span class="choice-label">${p.name}</span>
          </button>`,
        ).join('')}
      </div>
    `);

    api.root.querySelector('[data-say]').addEventListener('click', () => {
      speak('Хаана тоглох вэ? Газраа сонгоорой.');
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

    speak('Хаана тоглох вэ? Газраа сонгоорой.');
  }

  function drawScene() {
    api.content(`
      <div class="prompt-row">
        <div class="prompt-copy">
          <p class="round-tag">${place.name}</p>
          <p class="prompt">Зургаа дарж амьтдаа байрлуулаарай.</p>
        </div>
        <button class="icon-btn speak" type="button" data-say aria-label="Асуултыг дахин сонсох">🔊</button>
      </div>

      <div class="builder-scene" id="builder-scene" style="background-image:url('${asset(place.asset).src}')"></div>

      <div class="builder-tray" id="tray">
        ${STICKERS.map(
          (id, i) => `
          <button class="sticker-btn${i === 0 ? ' active' : ''}" type="button" data-sticker="${id}">
            <img src="${asset(id).src}" alt="" draggable="false" />
          </button>`,
        ).join('')}
      </div>

      <div class="story-actions">
        <button class="big-btn primary" type="button" data-done disabled>Болсон ✓</button>
      </div>
    `);

    const scene = api.root.querySelector('#builder-scene');
    const done = api.root.querySelector('[data-done]');

    api.root.querySelector('[data-say]').addEventListener('click', () => {
      speak('Зургаа дарж амьтдаа байрлуулаарай.');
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

      const item = document.createElement('img');
      item.className = 'placed';
      item.src = asset(sticker).src;
      item.alt = '';
      item.draggable = false;
      item.style.left = `${x}%`;
      item.style.top = `${y}%`;
      scene.appendChild(item);

      count += 1;
      api.star();
      sfx('ok');
      api.progress(Math.min(count + 1, 3), 3);

      if (count >= 2) done.disabled = false;
      if (count === 1) speak('Сайн байна! Дахин нэг амьтан нэмж болно.');
    });

    done.addEventListener('click', () => api.finish({ correct: 3, total: 3 }));

    speak('Зургаа дарж амьтдаа байрлуулаарай.');
  }

  drawPicking();
}
