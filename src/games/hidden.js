import { sfx, speak } from '../audio.js';
import { burst } from '../effects.js';
import { asset } from '../content/assets.js';
import { HIDDEN_SCENE, hiddenRounds } from '../content/hidden.js';

const ROUNDS = hiddenRounds();

export function startHidden(api) {
  let index = 0;
  let locked = false;

  api.progress(0, ROUNDS.length);

  function sceneHtml() {
    return `
      <div class="search-scene scene-image" style="aspect-ratio:${HIDDEN_SCENE.aspect};background-image:url('${asset(HIDDEN_SCENE.background).src}')">
        ${HIDDEN_SCENE.objects
          .map(
            (o) => `
          <button class="find" type="button" data-find="${o.id}" aria-label="${o.label}"
            style="left:${o.x}%;top:${o.y}%;width:${o.w}%;z-index:${o.z}">
            <img src="${asset(o.asset).src}" alt="" draggable="false" loading="lazy" />
          </button>`,
          )
          .join('')}
        <div class="feedback" id="feedback" role="status" aria-live="polite"></div>
      </div>`;
  }

  function feedback(text, kind) {
    const el = api.root.querySelector('#feedback');
    if (!el) return;
    el.className = `feedback show ${kind}`;
    el.innerHTML = `<p>${text}</p>`;
  }

  function draw() {
    const round = ROUNDS[index];
    locked = false;
    api.progress(index, ROUNDS.length);

    api.content(`
      <div class="prompt-row">
        <div class="prompt-copy">
          <p class="round-tag">Хайж олох</p>
          <p class="prompt">${round.prompt}</p>
        </div>
        <button class="icon-btn speak" type="button" data-say aria-label="Асуултыг дахин сонсох">🔊</button>
      </div>
      ${sceneHtml()}
    `);

    api.root.querySelector('[data-say]').addEventListener('click', () => speak(round.prompt));

    api.root.querySelectorAll('[data-find]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (locked) return;
        if (btn.dataset.find === round.objectId) {
          locked = true;
          btn.classList.add('found');
          burst(btn);
          api.star();
          sfx('win');
          feedback(round.found, 'good');
          speak(round.found);
          setTimeout(() => {
            index += 1;
            if (index >= ROUNDS.length) api.finish({ correct: ROUNDS.length, total: ROUNDS.length });
            else draw();
          }, 1600);
        } else {
          api.miss?.();
          sfx('nope');
          btn.classList.add('shake');
          setTimeout(() => btn.classList.remove('shake'), 500);
          feedback(round.retry, 'bad');
          speak(round.retry);
        }
      });
    });

    speak(round.prompt);
  }

  draw();
}
