import { sfx, speak } from '../audio.js';
import { burst } from '../effects.js';
import { pic } from '../illustrations.js';

export function art(a) {
  if (!a) return '';
  if (a.html) return a.html;
  if (a.img) return `<img src="${a.img}" alt="${a.alt ?? ''}" />`;
  return pic(a.emoji, { size: a.size ?? 1 });
}

function choiceArt(c) {
  if (c.text) return `<span class="text-tile">${c.text}</span>`;
  if (c.img) return `<img src="${c.img}" alt="" />`;
  return pic(c.emoji, { size: c.em ?? 1.7 });
}

export function startQuiz(api, { rounds }) {
  const taught = new Set();
  let index = 0;
  let wrong = 0;
  let selected = new Set();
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
    selected = new Set();
    locked = false;

    const round = rounds[index];
    const teach = Boolean(round.teach) && !taught.has(round.id);
    api.progress(index, rounds.length);

    api.content(`
      <div class="prompt-row">
        <div class="prompt-copy">
          ${round.tag ? `<p class="round-tag">${round.tag}</p>` : ''}
          <p class="prompt">${round.prompt}</p>
        </div>
        <button class="icon-btn speak" type="button" data-say aria-label="Дахин сонсох">🔊</button>
      </div>

      ${round.scene ? `<figure class="scene${round.scene.html ? ' html-scene' : ''}">${art(round.scene)}</figure>` : ''}
      ${round.note ? `<p class="round-note">${round.note}</p>` : ''}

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

      <div class="choices count-${round.choices.length}${teach ? ' is-hidden' : ''}" id="choices">
        ${round.choices
          .map(
            (c) => `
          <button class="choice" type="button" data-choice="${c.id}">
            <span class="choice-img">${choiceArt(c)}</span>
            ${c.label ? `<span class="choice-label">${c.label}</span>` : ''}
            <span class="tick" aria-hidden="true">✓</span>
          </button>`,
          )
          .join('')}
      </div>

      <div class="feedback" id="feedback" role="status" aria-live="polite"></div>
    `);

    api.root.querySelector('[data-say]').addEventListener('click', () => speak(round.prompt));
    api.root.querySelectorAll('[data-choice]').forEach((btn) => {
      btn.addEventListener('click', () => pick(btn.dataset.choice));
    });

    if (teach) {
      api.root.querySelector('[data-coach-say]').addEventListener('click', () => speak(round.teach));
      api.root.querySelector('[data-coach-done]').addEventListener('click', () => {
        taught.add(round.id);
        api.root.querySelector('#coach')?.remove();
        api.root.querySelector('#choices')?.classList.remove('is-hidden');
        sfx('ok');
        speak(round.prompt);
      });
      speak(`${round.prompt} “${round.teach}” гэж хэлээрэй.`);
    } else {
      speak(round.prompt);
    }

    round.bind?.(api.root, round);
  }

  function pick(id) {
    if (locked) return;
    const round = rounds[index];
    const choice = round.choices.find((c) => c.id === id);
    const el = api.root.querySelector(`[data-choice="${id}"]`);
    if (!choice || !el) return;

    if (round.multi) {
      if (choice.correct) {
        if (selected.has(id)) return;
        selected.add(id);
        el.classList.add('correct');
        sfx('ok');
        const left = round.choices.filter((c) => c.correct && !selected.has(c.id));
        if (!left.length) win();
      } else {
        wrong += 1;
        nudge(el, round.retry);
      }
      return;
    }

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
