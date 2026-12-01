import { sfx, speak } from '../audio.js';
import { burst } from '../effects.js';
import { pic } from '../illustrations.js';
import { FLASHLIGHT_ROUNDS as ROUNDS } from '../content/legacy.js';

function shuffle(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function startFlashlight(api) {
  let index = 0;
  let locked = false;

  function draw() {
    const round = ROUNDS[index];
    locked = false;
    api.progress(index, ROUNDS.length);

    api.content(`
      <div class="prompt-row">
        <div class="prompt-copy">
          <p class="round-tag">Гэрлээр хайх</p>
          <p class="prompt">${round.prompt}</p>
        </div>
        <button class="icon-btn speak" type="button" data-say aria-label="Дахин сонсох">🔊</button>
      </div>

      <div class="torch" id="torch">
        <div class="torch-grid">
          ${shuffle(round.cells)
            .map(
              (emoji) => `
            <button class="torch-cell" type="button" data-cell="${emoji}">${pic(emoji)}</button>`,
            )
            .join('')}
        </div>
        <div class="torch-dark" aria-hidden="true"></div>
        <div class="torch-glow" aria-hidden="true"></div>
      </div>
      <p class="round-note">Гэрлээ хөдөлгөж хараарай. Дараа нь зөв зурган дээр дарна уу.</p>
      <div class="feedback" id="feedback" role="status" aria-live="polite"></div>
    `);

    const torch = api.root.querySelector('#torch');
    const dark = torch.querySelector('.torch-dark');

    const move = (e) => {
      const rect = torch.getBoundingClientRect();
      torch.style.setProperty('--x', `${e.clientX - rect.left}px`);
      torch.style.setProperty('--y', `${e.clientY - rect.top}px`);
    };
    torch.addEventListener('pointermove', move);
    torch.addEventListener('pointerdown', move);

    api.root.querySelector('[data-say]').addEventListener('click', () => speak(round.prompt));

    api.root.querySelectorAll('[data-cell]').forEach((cell) => {
      cell.addEventListener('click', () => {
        if (locked) return;
        if (cell.dataset.cell === round.target) {
          locked = true;
          cell.classList.add('found');
          burst(cell);
          api.star();
          sfx('win');
          feedback(round.found, 'good');
          speak(round.found);
          setTimeout(() => {
            index += 1;
            if (index >= ROUNDS.length) {
              api.finish({ correct: ROUNDS.length, total: ROUNDS.length });
            } else {
              draw();
            }
          }, 1700);
        } else {
          api.miss?.();
          sfx('nope');
          cell.classList.add('shake');
          setTimeout(() => cell.classList.remove('shake'), 500);
          feedback('Энэ биш байна. Гэрлээ хөдөлгөж дахин хараарай.', 'bad');
          speak('Энэ биш байна. Гэрлээ хөдөлгөж дахин хараарай.');
        }
      });
    });

    speak(round.prompt);
  }

  function feedback(text, kind) {
    const el = api.root.querySelector('#feedback');
    if (!el) return;
    el.className = `feedback show ${kind}`;
    el.innerHTML = `<p>${text}</p>`;
  }

  draw();
}
