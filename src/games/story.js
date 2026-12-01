import { sfx, speak } from '../audio.js';
import { burst } from '../effects.js';
import { asset } from '../content/assets.js';
import { STORY, storyText } from '../content/story.js';

const TEXT = storyText();

export function startStory(api) {
  let locked = false;

  api.progress(0, 3);

  function feedback(text, kind) {
    const el = api.root.querySelector('#feedback');
    if (!el) return;
    el.className = `feedback show ${kind}`;
    el.innerHTML = `<p>${text}</p>`;
  }

  function choices(answers) {
    return answers
      .map(
        (a) => `
        <button class="choice" type="button" data-choice="${a.id}">
          <span class="choice-img"><img src="${asset(a.asset).src}" alt="${a.label}" draggable="false" /></span>
          <span class="choice-label">${a.label}</span>
        </button>`,
      )
      .join('');
  }

  function drawRead() {
    locked = false;
    api.progress(0, 3);
    api.content(`
      <div class="prompt-row">
        <div class="prompt-copy">
          <p class="round-tag">Үлгэр</p>
          <p class="prompt">Үлгэрийг сонсоё.</p>
        </div>
        <button class="icon-btn speak" type="button" data-say aria-label="Үлгэрийг дахин сонсох">🔊</button>
      </div>

      <div class="story-card">
        <div class="story-art">${STORY.art
          .map((id) => `<img class="story-pic" src="${asset(id).src}" alt="${asset(id).alt}" />`)
          .join('')}</div>
        <div class="story-text">${STORY.sentences.map((line) => `<p>${line}</p>`).join('')}</div>
      </div>

      <div class="story-actions">
        <button class="big-btn" type="button" data-hear>🔊 Сонсох</button>
        <button class="big-btn primary" type="button" data-go>Ойлголоо →</button>
      </div>

      <div class="feedback" id="feedback" role="status" aria-live="polite"></div>
    `);

    api.root.querySelector('[data-hear]').addEventListener('click', () => speak(TEXT));
    api.root.querySelector('[data-say]').addEventListener('click', () => speak(TEXT));
    api.root.querySelector('[data-go]').addEventListener('click', () => {
      sfx('tap');
      drawQuestion(STORY.ask, 1, drawEnding);
    });
    speak(TEXT);
  }

  function drawQuestion(round, step, next) {
    locked = false;
    api.progress(step, 3);
    api.content(`
      <div class="prompt-row">
        <div class="prompt-copy">
          <p class="round-tag">Ойлголт</p>
          <p class="prompt">${round.prompt}</p>
        </div>
        <button class="icon-btn speak" type="button" data-say aria-label="Асуултыг дахин сонсох">🔊</button>
      </div>

      <div class="choices count-${round.answers.length}">${choices(round.answers)}</div>
      <div class="feedback" id="feedback" role="status" aria-live="polite"></div>
    `);

    api.root.querySelector('[data-say]').addEventListener('click', () => speak(round.prompt));

    api.root.querySelectorAll('[data-choice]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (locked) return;
        const picked = round.answers.find((a) => a.id === btn.dataset.choice);
        if (!picked) return;

        if (!picked.correct) {
          api.miss?.();
          sfx('nope');
          btn.classList.add('shake');
          setTimeout(() => btn.classList.remove('shake'), 500);
          feedback(round.retry, 'bad');
          speak(round.retry);
          return;
        }

        locked = true;
        btn.classList.add('correct');
        api.root.querySelectorAll('[data-choice]').forEach((b) => {
          if (b !== btn) b.classList.add('dim');
        });
        api.star();
        sfx('win');
        burst(btn);
        feedback(round.success, 'good');
        speak(round.success);
        setTimeout(next, 2600);
      });
    });

    speak(round.prompt);
  }

  function drawEnding() {
    drawQuestion(STORY.ending, 2, () => api.finish({ correct: 3, total: 3 }));
  }

  drawRead();
}
