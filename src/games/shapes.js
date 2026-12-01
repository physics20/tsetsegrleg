import { sfx, speak } from '../audio.js';
import { burst } from '../effects.js';
import { SHAPES } from '../content/legacy.js';

function shuffled(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function startShapes(api) {
  let placed = 0;
  let selected = null;
  let drag = null;

  api.progress(0, SHAPES.length);

  api.content(`
    <div class="prompt-row">
      <div class="prompt-copy">
        <p class="round-tag">Хэлбэр</p>
        <p class="prompt">Хэлбэр бүрийг тохирох нүхэнд нь хийж өгөөч.</p>
      </div>
      <button class="icon-btn speak" type="button" data-say aria-label="Дахин сонсох">🔊</button>
    </div>

    <div class="shape-board">
      <div class="holes" id="holes">
        ${SHAPES.map(
          (s) => `
          <div class="hole hole-${s.id}" data-drop="${s.id}" aria-label="${s.name}">
            <span class="hole-shape shape-${s.id}"></span>
          </div>`,
        ).join('')}
      </div>

      <div class="pieces" id="pieces">
        ${shuffled(SHAPES)
          .map(
            (s) => `
          <div class="shape-piece" data-shape="${s.id}" role="button" tabindex="0" aria-label="${s.name}">
            <span class="shape shape-${s.id}"></span>
          </div>`,
          )
          .join('')}
      </div>
    </div>

    <div class="feedback" id="feedback" role="status" aria-live="polite"></div>
  `);

  const pieces = api.root.querySelector('#pieces');
  const holes = [...api.root.querySelectorAll('.hole')];

  const feedback = (text, kind) => {
    const el = api.root.querySelector('#feedback');
    el.className = `feedback show ${kind}`;
    el.innerHTML = `<p>${text}</p>`;
  };

  const place = (piece, hole, shape) => {
    piece.classList.add('done');
    piece.style.visibility = 'hidden';
    hole.classList.add('filled');
    burst(hole);
    placed += 1;
    api.star();
    sfx('ok');
    feedback(`${shape.name} зөв нүхэндээ орлоо.`, 'good');
    speak(`${shape.name} зөв нүхэндээ орлоо.`);

    if (placed === SHAPES.length) {
      sfx('win');
      feedback('Бүх хэлбэр зөв орлоо! Сайн байна.', 'good');
      speak('Бүх хэлбэр зөв орлоо. Сайн байна.');
      setTimeout(() => api.finish({ correct: SHAPES.length, total: SHAPES.length }), 1700);
    }
  };

  api.root.querySelector('[data-say]').addEventListener('click', () => {
    speak('Хэлбэр бүрийг тохирох нүхэнд нь хийж өгөөч.');
  });

  pieces.addEventListener('pointerdown', (e) => {
    const piece = e.target.closest('.shape-piece');
    if (!piece || piece.classList.contains('done')) return;
    const rect = piece.getBoundingClientRect();
    drag = {
      piece,
      startX: e.clientX,
      startY: e.clientY,
      dx: 0,
      dy: 0,
      rect,
    };
    piece.classList.add('dragging');
    piece.setPointerCapture?.(e.pointerId);
  });

  pieces.addEventListener('pointermove', (e) => {
    if (!drag) return;
    drag.dx = e.clientX - drag.startX;
    drag.dy = e.clientY - drag.startY;
    drag.piece.style.transform = `translate(${drag.dx}px, ${drag.dy}px) scale(1.05)`;
  });

  const finishDrag = () => {
    if (!drag) return;
    const { piece, dx, dy, rect } = drag;
    const cx = rect.left + rect.width / 2 + dx;
    const cy = rect.top + rect.height / 2 + dy;
    const shape = SHAPES.find((s) => s.id === piece.dataset.shape);

    piece.classList.remove('dragging');
    piece.style.transform = '';

    if (Math.abs(dx) + Math.abs(dy) < 6) {
      api.root.querySelectorAll('.shape-piece').forEach((p) => p.classList.remove('selected'));
      selected = shape.id;
      piece.classList.add('selected');
      sfx('tap');
      drag = null;
      return;
    }

    const target = holes.find((hole) => {
      const r = hole.getBoundingClientRect();
      return cx > r.left && cx < r.right && cy > r.top && cy < r.bottom;
    });

    if (target && target.dataset.drop === shape.id) {
      place(piece, target, shape);
    } else if (target) {
      api.miss?.({ round: placed + 1, label: `${shape.name} хэлбэр` });
      sfx('nope');
      feedback('Энэ нүх өөр хэлбэрийнх байна. Дахин хараарай.', 'bad');
      speak('Энэ нүх өөр хэлбэрийнх байна.');
    }
    drag = null;
  };

  pieces.addEventListener('pointerup', finishDrag);
  pieces.addEventListener('pointercancel', () => {
    if (!drag) return;
    drag.piece.classList.remove('dragging');
    drag.piece.style.transform = '';
    drag = null;
  });

  holes.forEach((hole) => {
    hole.addEventListener('click', () => {
      if (!selected) return;
      const piece = api.root.querySelector(`.shape-piece[data-shape="${selected}"]`);
      const shape = SHAPES.find((s) => s.id === selected);
      if (!piece || piece.classList.contains('done')) return;
      if (hole.dataset.drop === selected) {
        place(piece, hole, shape);
        selected = null;
      } else {
        api.miss?.({ round: placed + 1, label: `${shape.name} хэлбэр` });
        sfx('nope');
        feedback('Энэ нүх өөр хэлбэрийнх байна. Дахин хараарай.', 'bad');
        speak('Энэ нүх өөр хэлбэрийнх байна. Дахин хараарай.');
      }
    });
  });

  speak('Хэлбэр бүрийг тохирох нүхэнд нь хийж өгөөч.');
}
