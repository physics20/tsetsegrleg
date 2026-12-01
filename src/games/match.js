import { sfx, speak } from '../audio.js';
import { burst } from '../effects.js';

// «Холбох» — зүүн зургийг баруун тохирох зураг руу чирнэ эсвэл
// дарж сонгоно (touch дээр чирэхэд гацахгүйн тулд хоёуланг нь дэмжинэ).
// Чирэх загвар нь `shapes.js`-ийн pointerdown/move/up + click fallback-тай ижил.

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
    /[&<>"']/g,
    (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch],
  );
}

function cardArt(option) {
  if (option?.imageSrc) {
    return `<img src="${attr(option.imageSrc)}" alt="${attr(option.label)}" draggable="false" loading="lazy" />`;
  }
  return '<span class="match-empty" aria-hidden="true">🖼</span>';
}

function starsFor(mistakes) {
  if (mistakes === 0) return 3;
  if (mistakes === 1) return 2;
  return 1;
}

export function startMatch(api, { rounds }) {
  let index = 0;
  let matched = 0;
  let attempts = 0;
  let selectedLeft = null;
  let lock = false;
  let drag = null;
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

  function highlight(leftBtn) {
    api.root.querySelectorAll('.match-left').forEach((el) => {
      el.classList.toggle('selected', el === leftBtn);
    });
    selectedLeft = leftBtn ? Number(leftBtn.dataset.pair) : null;
  }

  function draw() {
    clearAdvance();
    matched = 0;
    attempts = 0;
    selectedLeft = null;
    lock = false;
    const round = rounds[index];
    const pairs = Array.isArray(round?.pairs) ? round.pairs : [];
    // Баруун талын дарааллыг үргэлж холино; санамсаргүйгээр зүүнтэйгээ
    // ижил дараалал болвол дахин холино.
    let rights = shuffle(pairs.map((pair, i) => ({ pair, i })));
    if (pairs.length > 1 && rights.every((item, i) => item.i === i)) {
      rights = shuffle(rights);
    }
    const speech = round.audio || round.prompt;
    api.progress(index, rounds.length);

    api.content(`
      <div class="match-screen">
        <div class="prompt-row">
          <div class="prompt-copy">
            ${round.tag ? `<p class="round-tag">${attr(round.tag)}</p>` : ''}
            <p class="prompt">${attr(round.prompt)}</p>
          </div>
          <button class="icon-btn speak" type="button" data-say aria-label="Дахин сонсох">🔊</button>
        </div>

        <p class="match-hint">Зүүн зургийг чирээд баруун тохирох зураг дээр тавь. Эсвэл эхлээд зүүнийг, дараа нь баруунийг дар.</p>

        <div class="match-board">
          <div class="match-col" aria-label="Зүүн тал">
            ${pairs
              .map(
                (pair, i) => `
              <button class="match-card match-left" type="button" data-pair="${i}" data-side="left">
                <span class="match-img">${cardArt(pair.left)}</span>
                ${pair.left?.label ? `<span class="match-label">${attr(pair.left.label)}</span>` : ''}
              </button>`,
              )
              .join('')}
          </div>

          <div class="match-col" aria-label="Баруун тал">
            ${rights
              .map(
                ({ pair, i }) => `
              <button class="match-card match-right" type="button" data-pair="${i}" data-side="right">
                <span class="match-img">${cardArt(pair.right)}</span>
                ${pair.right?.label ? `<span class="match-label">${attr(pair.right.label)}</span>` : ''}
              </button>`,
              )
              .join('')}
          </div>
        </div>

        <div class="feedback" id="feedback" role="status" aria-live="polite"></div>
      </div>
    `);

    api.root.querySelector('[data-say]').addEventListener('click', () => speak(speech));
    speak(speech);

    const lefts = [...api.root.querySelectorAll('.match-left')];
    lefts.forEach((btn) => {
      btn.addEventListener('pointerdown', (event) => startDrag(event, btn));
      btn.addEventListener('pointermove', moveDrag);
      btn.addEventListener('pointerup', endDrag);
      btn.addEventListener('pointercancel', cancelDrag);
    });

    api.root.querySelectorAll('.match-right').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (lock) return;
        if (selectedLeft === null) {
          feedback('Эхлээд зүүн талын зургийг сонгоорой.', 'bad');
          speak('Эхлээд зүүн талын зургийг сонгоорой.');
          return;
        }
        const left = api.root.querySelector(`.match-left[data-pair="${selectedLeft}"]`);
        attempt(left, btn);
      });
    });
  }

  function startDrag(event, btn) {
    if (lock || btn.classList.contains('matched')) return;
    const rect = btn.getBoundingClientRect();
    drag = {
      btn,
      startX: event.clientX,
      startY: event.clientY,
      dx: 0,
      dy: 0,
      rect,
    };
    btn.classList.add('dragging');
    btn.setPointerCapture?.(event.pointerId);
  }

  function moveDrag(event) {
    if (!drag) return;
    drag.dx = event.clientX - drag.startX;
    drag.dy = event.clientY - drag.startY;
    drag.btn.style.transform = `translate(${drag.dx}px, ${drag.dy}px) scale(1.03)`;
  }

  function cancelDrag() {
    if (!drag) return;
    drag.btn.classList.remove('dragging');
    drag.btn.style.transform = '';
    drag = null;
  }

  function endDrag(event) {
    if (!drag) return;
    const { btn, dx, dy, rect } = drag;
    const cx = rect.left + rect.width / 2 + dx;
    const cy = rect.top + rect.height / 2 + dy;
    btn.classList.remove('dragging');
    btn.style.transform = '';
    drag = null;

    // Хөдөлгөөнгүй дарсан бол сонголт (click fallback).
    if (Math.abs(dx) + Math.abs(dy) < 6) {
      highlight(btn.classList.contains('selected') ? null : btn);
      sfx('tap');
      return;
    }

    const target = [...api.root.querySelectorAll('.match-right')].find((el) => {
      const r = el.getBoundingClientRect();
      return cx > r.left && cx < r.right && cy > r.top && cy < r.bottom;
    });
    if (target) {
      highlight(btn);
      attempt(btn, target);
    } else {
      highlight(null);
    }
  }

  function attempt(leftBtn, rightBtn) {
    if (lock || !leftBtn || !rightBtn) return;
    if (leftBtn.classList.contains('matched') || rightBtn.classList.contains('matched')) return;
    const leftPair = Number(leftBtn.dataset.pair);
    const rightPair = Number(rightBtn.dataset.pair);
    attempts += 1;

    if (leftPair === rightPair) {
      lock = true;
      leftBtn.classList.add('matched');
      rightBtn.classList.add('matched');
      leftBtn.classList.remove('selected');
      selectedLeft = null;
      burst(rightBtn);
      sfx('ok');
      matched += 1;
      const pair = rounds[index].pairs[leftPair];
      const label = [pair?.left?.label, pair?.right?.label].filter(Boolean).join(' — ');
      feedback(label ? `Зөв! ${label}` : 'Зөв холболоо!', 'good');
      speak(label ? `Зөв. ${label}` : 'Зөв холболоо.');
      lock = false;

      if (matched >= rounds[index].pairs.length) roundDone();
      return;
    }

    // Буруу — амь хасахгүй, зөөлөн буцаана.
    api.root.querySelectorAll('.match-card').forEach((el) => el.classList.remove('selected'));
    selectedLeft = null;
    rightBtn.classList.add('shake');
    leftBtn.classList.add('shake');
    setTimeout(() => {
      rightBtn.classList.remove('shake');
      leftBtn.classList.remove('shake');
    }, 520);
    sfx('nope');
    feedback('Дахин оролдоё.', 'bad');
    speak('Дахин оролдоё.');
  }

  function roundDone() {
    clearAdvance();
    const mistakes = Math.max(0, attempts - rounds[index].pairs.length);
    const stars = starsFor(mistakes);
    for (let i = 0; i < stars; i += 1) api.star();
    sfx('win');
    feedback(`Бүх хосыг холболоо! ${'⭐'.repeat(stars)}`, 'good');
    speak('Бүх хосыг холболоо. Сайн байна.');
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
