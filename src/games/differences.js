import { sfx, speak } from '../audio.js';
import { burst } from '../effects.js';
import { pic } from '../illustrations.js';

const PUZZLES = [
  {
    left: ['🌞', '🌳', '🐦', '🌷', '🏠', '☁️', '🐝', '🌿', '🍎'],
    right: ['🌙', '🌳', '🐦', '🌷', '⛺', '☁️', '🦋', '🌿', '🍎'],
  },
  {
    left: ['🐰', '🍎', '🌳', '🐟', '🌊', '🪨', '🌷', '🐢', '☁️'],
    right: ['🐻', '🍎', '🌳', '🐬', '🌊', '🪨', '🌻', '🐢', '☁️'],
  },
  {
    left: ['🚗', '🌳', '🏠', '☀️', '🐶', '🌷', '🚲', '☁️', '🐱'],
    right: ['🚌', '🌳', '🏠', '☀️', '🦊', '🌷', '🛴', '☁️', '🐱'],
  },
];

export function startDifferences(api) {
  let index = 0;
  let found = new Set();
  let locked = false;

  function draw() {
    const puzzle = PUZZLES[index];
    found = new Set();
    locked = false;
    api.progress(index, PUZZLES.length);

    const cell = (side, i) => `
      <button class="diff-cell" type="button" data-side="${side}" data-i="${i}" aria-label="Зураг ${i + 1}">
        ${pic(puzzle[side][i], { size: 1.6 })}
      </button>`;

    api.content(`
      <div class="prompt-row">
        <div class="prompt-copy">
          <p class="round-tag">Анхаарал</p>
          <p class="prompt">Хоёр зургийн 3 ялгааг ол.</p>
        </div>
        <button class="icon-btn speak" type="button" data-say aria-label="Дахин сонсох">🔊</button>
      </div>

      <div class="diff-wrap">
        <div class="diff-panel">
          <span class="diff-badge" aria-hidden="true">1</span>
          <div class="diff-grid">${puzzle.left.map((_, i) => cell('left', i)).join('')}</div>
        </div>
        <div class="diff-panel">
          <span class="diff-badge" aria-hidden="true">2</span>
          <div class="diff-grid">${puzzle.right.map((_, i) => cell('right', i)).join('')}</div>
        </div>
      </div>

      <div class="feedback" id="feedback" role="status" aria-live="polite"></div>
    `);

    api.root.querySelector('[data-say]').addEventListener('click', () => {
      speak('Хоёр зургийн 3 ялгааг ол.');
    });

    api.root.querySelectorAll('[data-side]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (locked) return;
        const i = Number(btn.dataset.i);
        const differs = puzzle.left[i] !== puzzle.right[i];

        if (differs) {
          if (found.has(i)) return;
          found.add(i);
          burst(btn);
          api.star();
          sfx('ok');
          api.root
            .querySelectorAll(`[data-i="${i}"]`)
            .forEach((cellEl) => cellEl.classList.add('found'));
          feedback(`Оллоо! ${found.size}/3 ялгаа.`, 'good');
          if (found.size === 3) {
            locked = true;
            speak('Гурван ялгааг оллоо. Сайн байна!');
            sfx('win');
            setTimeout(() => {
              index += 1;
              if (index >= PUZZLES.length) {
                api.finish({ correct: PUZZLES.length, total: PUZZLES.length });
              } else {
                draw();
              }
            }, 1400);
          }
        } else {
          sfx('nope');
          btn.classList.add('shake');
          setTimeout(() => btn.classList.remove('shake'), 500);
          feedback('Энэ ижил байна. Өөр ялгаа хар.', 'bad');
          speak('Энэ ижил байна. Өөр ялгаа хар.');
        }
      });
    });

    speak('Хоёр зургийн 3 ялгааг ол.');
  }

  function feedback(text, kind) {
    const el = api.root.querySelector('#feedback');
    if (!el) return;
    el.className = `feedback show ${kind}`;
    el.innerHTML = `<p>${text}</p>`;
  }

  draw();
}
