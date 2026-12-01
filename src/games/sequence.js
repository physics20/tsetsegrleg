import { sfx, speak } from '../audio.js';
import { burst } from '../effects.js';

// «Дараалал» — холилдсон зургуудыг зөв дарааллаар дарж эгнүүлнэ.
// Чирэх/дарах загвар нь `ger.js` (дараагийн алхмыг дарж идэвхжүүлэх) загвараас
// авсан; багшийн маягтад ↑↓ товчоор дараалал солино.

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
  return '<span class="seq-empty" aria-hidden="true">🖼</span>';
}

function starsFor(mistakes) {
  if (mistakes === 0) return 3;
  if (mistakes === 1) return 2;
  return 1;
}

export function startSequence(api, { rounds }) {
  let index = 0;
  let placed = [];
  let tray = [];
  let attempts = 0;
  let locked = false;
  let advance = null;

  api.progress(0, rounds.length);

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
    placed = [];
    attempts = 0;
    locked = false;
    const round = rounds[index];
    const steps = Array.isArray(round?.steps) ? round.steps : [];
    let shuffled = shuffle(steps.map((step, i) => ({ step, i })));
    // Хэзээ ч шууд зөв дараалалтай гаргахгүй.
    if (steps.length > 1 && shuffled.every((item, i) => item.i === i)) {
      shuffled = shuffle(shuffled);
    }
    tray = shuffled;
    const speech = round.audio || round.prompt;
    api.progress(index, rounds.length);

    api.content(`
      <div class="seq-screen">
        <div class="prompt-row">
          <div class="prompt-copy">
            ${round.tag ? `<p class="round-tag">${attr(round.tag)}</p>` : ''}
            <p class="prompt">${attr(round.prompt)}</p>
          </div>
          <button class="icon-btn speak" type="button" data-say aria-label="Дахин сонсох">🔊</button>
        </div>

        <p class="seq-hint">Зургуудыг зөв дарааллаар дарж эгнүүлээрэй.</p>

        <div class="seq-slots" aria-label="Дараалал">
          ${steps
            .map(
              (_, i) => `
            <div class="seq-slot" data-slot="${i}">
              <span class="seq-slot-num">${i + 1}</span>
              <span class="seq-slot-card"></span>
            </div>`,
            )
            .join('')}
        </div>

        <div class="seq-tray" aria-label="Холилдсон зургууд">
          ${tray
            .map(
              ({ step, i }) => `
            <button class="seq-card" type="button" data-step="${i}">
              <span class="seq-img">${cardArt(step)}</span>
              ${step?.label ? `<span class="seq-label">${attr(step.label)}</span>` : ''}
            </button>`,
            )
            .join('')}
        </div>

        <div class="feedback" id="feedback" role="status" aria-live="polite"></div>
      </div>
    `);

    api.root.querySelector('[data-say]').addEventListener('click', () => speak(speech));
    speak(speech);

    api.root.querySelectorAll('[data-step]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (locked) return;
        const stepIndex = Number(btn.dataset.step);
        const expectedIndex = placed.length;
        // Зөв дараагийн алхам нь `steps`-ийн дараагийн элемент (original index = expectedIndex).
        const match = stepIndex === expectedIndex;
        const clickedStep = steps[stepIndex];

        attempts += 1;

        if (match) {
          placed.push(stepIndex);
          btn.classList.add('used');
          btn.disabled = true;
          const slot = api.root.querySelector(`.seq-slot[data-slot="${expectedIndex}"] .seq-slot-card`);
          if (slot) slot.innerHTML = cardArt(clickedStep);
          const slotEl = api.root.querySelector(`.seq-slot[data-slot="${expectedIndex}"]`);
          slotEl?.classList.add('filled');
          burst(btn);
          sfx('ok');
          feedback(`${expectedIndex + 1}-р алхам зөв.`, 'good');

          if (placed.length >= steps.length) roundDone();
        } else {
          btn.classList.add('shake');
          setTimeout(() => btn.classList.remove('shake'), 520);
          sfx('nope');
          feedback('Дахин оролдоё.', 'bad');
          speak('Дахин оролдоё.');
        }
      });
    });
  }

  function roundDone() {
    clearAdvance();
    const mistakes = Math.max(0, attempts - rounds[index].steps.length);
    const stars = starsFor(mistakes);
    for (let i = 0; i < stars; i += 1) api.star();
    sfx('win');
    feedback(`Дараалал зөв! ${'⭐'.repeat(stars)}`, 'good');
    speak('Дараалал зөв. Сайн байна.');
    advance = setTimeout(next, 1800);
  }

  function next() {
    clearAdvance();
    index += 1;
    if (index >= rounds.length) {
      api.finish({ correct: rounds.length, total: rounds.length });
      return;
    }
    draw();
  }

  draw();
}
