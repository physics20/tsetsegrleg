import { sfx, speak } from '../audio.js';
import { burst } from '../effects.js';
import { asset } from '../content/assets.js';

/** Хариултын дараалал — зөв хариултын байрлал жигд, санамсаргүй байна. */
function shuffle(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function picture(id, alt = '') {
  const entry = asset(id);
  return `<img src="${entry.src}" alt="${alt || entry.alt}" draggable="false" loading="lazy" />`;
}

// Багшийн өөрөө оруулсан зураг: data URL эсвэл /img/… зам (asset бүртгэлд байхгүй).
function attr(value) {
  return String(value ?? '').replace(
    /[&<>"']/g,
    (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch],
  );
}

function imgSrc(src, alt = '') {
  return `<img src="${attr(src)}" alt="${attr(alt)}" draggable="false" loading="lazy" />`;
}

function answerArt(a) {
  if (a.letter) return `<span class="answer-letter">${a.letter}</span>`;
  if (a.swatch) return `<span class="answer-swatch" style="--swatch:${a.swatch}"></span>`;
  if (a.count) {
    return `<span class="answer-count">${Array.from({ length: a.count }, () => picture(a.asset)).join('')}</span>`;
  }
  if (a.img) return imgSrc(a.img, a.alt || a.label);
  if (a.text) return `<span class="answer-text">${attr(a.text)}</span>`;
  return picture(a.asset, a.label);
}

function sceneArt(scene) {
  if (!scene) return '';
  if (scene.html) return scene.html;
  if (scene.count) {
    return `<span class="answer-count scene-count">${Array.from({ length: scene.count }, () => picture(scene.asset)).join('')}</span>`;
  }
  if (scene.img) return imgSrc(scene.img, scene.alt || '');
  return `<img src="${asset(scene.asset).src}" alt="${asset(scene.asset).alt}" draggable="false" />`;
}

export function startQuiz(api, { rounds }) {
  const taught = new Set();
  let index = 0;
  let wrong = 0;
  let locked = false;
  let advance = null;

  api.progress(0, rounds.length);

  function clear() {
    if (advance) {
      clearTimeout(advance);
      advance = null;
    }
  }

  function draw() {
    clear();
    wrong = 0;
    locked = false;

    const round = rounds[index];
    const teach = Boolean(round.teach) && !taught.has(round.id);
    const answers = shuffle(round.answers);
    // `audio` — багшийн «Дуугаар унших текст»; байхгүй бол асуултыг уншина.
    const speech = round.audio || round.prompt;
    api.progress(index, rounds.length);

    api.content(`
      <div class="prompt-row">
        <div class="prompt-copy">
          ${round.tag ? `<p class="round-tag">${round.tag}</p>` : ''}
          <p class="prompt">${round.prompt}</p>
        </div>
        <button class="icon-btn speak" type="button" data-say aria-label="Асуултыг дахин сонсох">🔊</button>
      </div>

      ${round.scene ? `<figure class="scene">${sceneArt(round.scene)}</figure>` : ''}

      ${
        teach
          ? `<section class="coach" id="coach">
               <p class="coach-eyebrow">Хамтдаа хэлээрэй</p>
               <p class="coach-word">“${round.teach}”</p>
               <div class="coach-actions">
                 <button class="big-btn" type="button" data-coach-say>🔊 Дахин сонсох</button>
                 <button class="big-btn primary" type="button" data-coach-done>Хэллээ ✓</button>
               </div>
             </section>`
          : ''
      }

      <div class="choices count-${answers.length}${teach ? ' is-hidden' : ''}" id="choices">
        ${answers
          .map(
            (a) => `
          <button class="choice" type="button" data-choice="${a.id}">
            <span class="choice-img">${answerArt(a)}</span>
            ${a.label ? `<span class="choice-label">${a.label}</span>` : ''}
          </button>`,
          )
          .join('')}
      </div>

      <div class="feedback" id="feedback" role="status" aria-live="polite"></div>
    `);

    api.root.querySelector('[data-say]').addEventListener('click', () => speak(speech));
    api.root.querySelectorAll('[data-choice]').forEach((btn) => {
      btn.addEventListener('click', () => pick(btn.dataset.choice, answers));
    });

    if (teach) {
      api.root.querySelector('[data-coach-say]').addEventListener('click', () => speak(round.teach));
      api.root.querySelector('[data-coach-done]').addEventListener('click', () => {
        taught.add(round.id);
        api.root.querySelector('#coach')?.remove();
        api.root.querySelector('#choices')?.classList.remove('is-hidden');
        sfx('ok');
        speak(speech);
      });
      speak(`${speech} “${round.teach}” гэж хэлээрэй.`);
    } else if (!round.quiet) {
      speak(speech);
    }

    round.bind?.(api.root, round);
  }

  function pick(id, answers) {
    if (locked) return;
    const round = rounds[index];
    const choice = answers.find((a) => a.id === id);
    const el = api.root.querySelector(`[data-choice="${id}"]`);
    if (!choice || !el) return;

    if (choice.correct) {
      el.classList.add('correct');
      api.root.querySelectorAll('[data-choice]').forEach((b) => {
        if (b !== el) b.classList.add('dim');
      });
      win();
    } else {
      wrong += 1;
      nudge(el, round.retry);
    }
  }

  function nudge(el, text) {
    api.miss?.({ round: index + 1, label: rounds[index]?.prompt });
    sfx('nope');
    el.classList.add('shake');
    setTimeout(() => el.classList.remove('shake'), 520);
    feedback(text, 'bad');
    speak(text);
  }

  function win() {
    const round = rounds[index];
    locked = true;
    if (wrong === 0) api.star();
    sfx('win');
    feedback(round.success, 'good', true);
    burst(api.root.querySelector('.feedback'));
    speak(round.success);
    clear();
    advance = setTimeout(next, 2800);
  }

  function next() {
    clear();
    index += 1;
    if (index >= rounds.length) {
      api.finish({ correct: rounds.length, total: rounds.length });
      return;
    }
    draw();
  }

  function feedback(text, kind, withNext = false) {
    const el = api.root.querySelector('#feedback');
    if (!el) return;
    el.className = `feedback show ${kind}`;
    el.innerHTML = `
      <p>${text}</p>
      ${withNext ? '<button class="next-btn" type="button" data-next>Дараах →</button>' : ''}`;
    el.querySelector('[data-next]')?.addEventListener('click', next);
  }

  draw();
}
