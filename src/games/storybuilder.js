import { sfx, speak } from '../audio.js';
import { asset } from '../content/assets.js';
import { PLACES, STORY_EVENTS, STORY_HEROES, buildStory } from '../content/build.js';

export function startStoryBuilder(api) {
  const chosen = { hero: null, place: null, event: null };

  api.progress(0, 3);

  function stepChoices(title, items, key, next) {
    api.progress(Object.values(chosen).filter(Boolean).length, 3);
    api.content(`
      <div class="prompt-row">
        <div class="prompt-copy">
          <p class="round-tag">Өөрийн үлгэр</p>
          <p class="prompt">${title}</p>
        </div>
        <button class="icon-btn speak" type="button" data-say aria-label="Асуултыг дахин сонсох">🔊</button>
      </div>

      <div class="choices pick-grid count-${items.length}">
        ${items
          .map(
            (item) => `
          <button class="choice" type="button" data-pick="${item.id}">
            <span class="choice-img"><img src="${asset(item.asset).src}" alt="${item.name}" draggable="false" /></span>
            <span class="choice-label">${item.name}</span>
          </button>`,
          )
          .join('')}
      </div>
    `);

    api.root.querySelector('[data-say]').addEventListener('click', () => speak(title));
    api.root.querySelectorAll('[data-pick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        chosen[key] = items.find((i) => i.id === btn.dataset.pick);
        sfx('ok');
        api.star();
        next();
      });
    });

    speak(title);
  }

  function stepHero() {
    stepChoices('Үлгэрийн дүрээ сонгоорой.', STORY_HEROES, 'hero', stepPlace);
  }

  function stepPlace() {
    stepChoices('Үлгэр хаана болох вэ? Газраа сонгоорой.', PLACES, 'place', stepEvent);
  }

  function stepEvent() {
    stepChoices('Юу тохиолдох болохыг сонгоорой.', STORY_EVENTS, 'event', showStory);
  }

  function showStory() {
    const lines = buildStory(chosen);
    const text = lines.join(' ');
    api.progress(3, 3);

    api.content(`
      <div class="prompt-row">
        <div class="prompt-copy">
          <p class="round-tag">Миний үлгэр</p>
          <p class="prompt">Чиний үлгэр бэлэн боллоо! Сайн байна.</p>
        </div>
        <button class="icon-btn speak" type="button" data-say aria-label="Үлгэрийг дахин сонсох">🔊</button>
      </div>

      <div class="story-card">
        <div class="story-art">
          <img class="story-pic" src="${asset(chosen.hero.asset).src}" alt="${chosen.hero.name}" />
          <img class="story-pic" src="${asset(chosen.place.asset).src}" alt="${chosen.place.name}" />
          <img class="story-pic" src="${asset(chosen.event.asset).src}" alt="${chosen.event.name}" />
        </div>
        <div class="story-text">${lines.map((line) => `<p>${line}</p>`).join('')}</div>
      </div>

      <div class="story-actions">
        <button class="big-btn" type="button" data-hear>🔊 Сонсох</button>
        <button class="big-btn" type="button" data-again>Шинээр бүтээх</button>
        <button class="big-btn primary" type="button" data-done>Дуусгах ✓</button>
      </div>
    `);

    api.root.querySelector('[data-hear]').addEventListener('click', () => speak(text));
    api.root.querySelector('[data-say]').addEventListener('click', () => speak(text));
    api.root.querySelector('[data-again]').addEventListener('click', () => {
      chosen.hero = null;
      chosen.place = null;
      chosen.event = null;
      api.progress(0, 3);
      stepHero();
    });
    api.root.querySelector('[data-done]').addEventListener('click', () => {
      api.finish({ correct: 3, total: 3 });
    });

    speak(text);
  }

  stepHero();
}
