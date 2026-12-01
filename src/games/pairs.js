import { sfx, speak } from '../audio.js';
import { burst } from '../effects.js';

// «Хос олох» — хаалттай картуудаас ижил зургийг олно.
// Бэлэн `games/memory.js`-ийн flip/match логикийг зураг дээр дахин ашиглав.

function shuffle(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function attr(value) {
  return String(value ?? '').replace(
    /[&<>\"']/g,
    (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch],
  );
}

function cardArt(option) {
  if (option?.imageSrc) {
    return `<img src="${attr(option.imageSrc)}" alt="${attr(option.label)}" draggable="false" loading="lazy" />`;
  }
  return '<span class="mem-empty" aria-hidden="true">🖼</span>';
}

export function startPairs(api, { rounds }) {
  let roundIndex = 0;
  let cards = [];
  let open = [];
  let matched = 0;
  let lock = false;
  let totalPairs = 0;
  let advance = null;

  function clearAdvance() {
    if (advance) {
      clearTimeout(advance);
      advance = null;
    }
  }

  function feedback(text, kind) {
    const el = api.root.querySelector('#feedback');
    if (!el) return;
    el.className = `feedback show ${kind}`;
    el.innerHTML = `<p>${text}</p>`;
  }

  function draw() {
    clearAdvance();
    open = [];
    matched = 0;
    lock = false;
    const round = rounds[roundIndex];
    const unique = (Array.isArray(round?.cards) ? round.cards : []).filter((card) => card?.imageSrc);
    const deck = shuffle([
      ...unique.map((card, i) => ({ id: i * 2, pair: i, img: card.imageSrc, label: card.label })),
      ...unique.map((card, i) => ({ id: i * 2 + 1, pair: i, img: card.imageSrc, label: card.label })),
    ]);
    cards = deck;
    totalPairs += unique.length;
    const speech = round.audio || round.prompt || 'Ижил хосыг олж өгөөч.';
    api.progress(roundIndex, rounds.length);

    api.content(`
      <div class="pairs-screen">
        <div class="prompt-row">
          <div class="prompt-copy">
            ${round.tag ? `<p class="round-tag">${attr(round.tag)}</p>` : ''}
            <p class="prompt">${attr(round.prompt || 'Ижил хосыг олж өгөөч.')}</p>
          </div>
          <button class="icon-btn speak" type="button" data-say aria-label="Дахин сонсох">🔊</button>
        </div>

        <p class="pairs-hint">Картуудыг нэг нэгээр нь эргүүлж ижил зургийг ол.</p>

        <div class="memory-grid cols-4">
          ${cards
            .map(
              (card) => `
            <button class="mem-card" type="button" data-card="${card.id}" aria-label="Карт">
              <span class="mem-face mem-back">?</span>
              <span class="mem-face mem-front">${cardArt({ imageSrc: card.img, label: card.label })}</span>
            </button>`,
            )
            .join('')}
        </div>

        <div class="feedback" id="feedback" role="status" aria-live="polite"></div>
      </div>
    `);

    api.root.querySelector('[data-say]').addEventListener('click', () => speak(speech));
    speak(speech);

    api.root.querySelectorAll('[data-card]').forEach((btn) => {
      btn.addEventListener('click', () => flip(btn));
    });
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
    if (a.card.pair === b.card.pair) {
      a.btn.classList.add('matched');
      b.btn.classList.add('matched');
      burst(a.btn);
      matched += 1;
      api.star();
      sfx('ok');
      open = [];
      if (matched === cards.length / 2) {
        roundDone();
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

  function roundDone() {
    clearAdvance();
    feedback('Бүх хосыг оллоо! Сайн байна.', 'good');
    speak('Бүх хосыг оллоо. Сайн байна.');
    advance = setTimeout(next, 1600);
  }

  function next() {
    clearAdvance();
    roundIndex += 1;
    if (roundIndex >= rounds.length) {
      api.finish({ correct: totalPairs, total: totalPairs });
      return;
    }
    draw();
  }

  draw();
}
