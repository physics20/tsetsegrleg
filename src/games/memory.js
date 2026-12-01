import { sfx, speak } from '../audio.js';
import { burst } from '../effects.js';
import { pic } from '../illustrations.js';
import { MEMORY_LEVELS as LEVELS } from '../content/legacy.js';

function shuffle(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function startMemory(api) {
  let level = 0;
  let cards = [];
  let open = [];
  let matched = 0;
  let lock = false;

  function newLevel() {
    const emojis = LEVELS[level];
    cards = shuffle([...emojis, ...emojis]).map((emoji, i) => ({ id: i, emoji }));
    open = [];
    matched = 0;
    lock = false;
    api.progress(level, LEVELS.length);

    api.content(`
      <div class="prompt-row">
        <div class="prompt-copy">
          <p class="round-tag">Ой тогтоолт</p>
          <p class="prompt">${level === 0 ? 'Ижил хосыг олж өгөөч.' : 'Одоо зургаан хосыг олж өгөөч.'}</p>
        </div>
        <button class="icon-btn speak" type="button" data-say aria-label="Дахин сонсох">🔊</button>
      </div>

      <div class="memory-grid cols-4">
        ${cards
          .map(
            (card) => `
          <button class="mem-card" type="button" data-card="${card.id}" aria-label="Карт">
            <span class="mem-face mem-back">?</span>
            <span class="mem-face mem-front">${pic(card.emoji)}</span>
          </button>`,
          )
          .join('')}
      </div>

      <div class="feedback" id="feedback" role="status" aria-live="polite"></div>
    `);

    api.root.querySelector('[data-say]').addEventListener('click', () => {
      speak(level === 0 ? 'Ижил хосыг олж өгөөч.' : 'Одоо зургаан хосыг олж өгөөч.');
    });

    api.root.querySelectorAll('[data-card]').forEach((btn) => {
      btn.addEventListener('click', () => flip(btn));
    });

    speak(level === 0 ? 'Ижил хосыг олж өгөөч.' : 'Одоо зургаан хосыг олж өгөөч.');
  }

  function flip(btn) {
    if (lock) return;
    const card = cards.find((c) => c.id === Number(btn.dataset.card));
    if (!card || btn.classList.contains('open') || btn.classList.contains('matched')) return;

    btn.classList.add('open');
    open.push({ card, btn });
    sfx('tap');

    if (open.length < 2) return;

    const [a, b] = open;
    if (a.card.emoji === b.card.emoji) {
      a.btn.classList.add('matched');
      b.btn.classList.add('matched');
      burst(a.btn);
      matched += 1;
      api.star();
      sfx('ok');
      open = [];
      if (matched === cards.length / 2) {
        levelDone();
      }
    } else {
      lock = true;
      api.miss?.();
      sfx('nope');
      setTimeout(() => {
        a.btn.classList.remove('open');
        b.btn.classList.remove('open');
        open = [];
        lock = false;
      }, 800);
    }
  }

  function levelDone() {
    const feedback = api.root.querySelector('#feedback');
    if (!feedback) return;
    feedback.className = 'feedback show good';
    feedback.innerHTML = `<p>Бүх хосыг оллоо! Сайн байна.</p>`;
    speak('Бүх хосыг оллоо. Сайн байна.');

    if (level === 0) {
      setTimeout(() => {
        level = 1;
        newLevel();
      }, 1500);
    } else {
      setTimeout(() => api.finish({ correct: 2, total: 2 }), 1600);
    }
  }

  newLevel();
}
