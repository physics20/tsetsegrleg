import { sfx, speak } from '../audio.js';
import { pic } from '../illustrations.js';

const HEROES = [
  { id: 'rabbit', emoji: '🐰', name: 'Туулай' },
  { id: 'bear', emoji: '🐻', name: 'Бамбарууш' },
  { id: 'fox', emoji: '🦊', name: 'Үнэг' },
];

const PLACES = [
  { id: 'forest', emoji: '🌳', name: 'Ой', loc: 'ойд' },
  { id: 'sea', emoji: '🌊', name: 'Далай', loc: 'далай дээр' },
  { id: 'steppe', emoji: '🏔️', name: 'Тал', loc: 'талд' },
];

const EVENTS = [
  { id: 'ball', emoji: '⚽', name: 'Бөмбөгөө олов', text: 'бөмбөгөө олж, баяртайгаар тоглов' },
  { id: 'friend', emoji: '🤝', name: 'Найзтайгаа танилцав', text: 'шинэ найзтайгаа танилцаж, хамт тоглов' },
  { id: 'flower', emoji: '🌷', name: 'Цэцэг олов', text: 'үзэсгэлэнтэй цэцэг олж, гэртээ аваачив' },
];

export function startStoryBuilder(api) {
  const chosen = { hero: null, place: null, event: null };

  api.progress(0, 3);

  function stepChoices(title, items, onPick) {
    api.progress(Object.values(chosen).filter(Boolean).length, 3);
    api.content(`
      <div class="prompt-row">
        <div class="prompt-copy">
          <p class="round-tag">Өөрийн үлгэр</p>
          <p class="prompt">${title}</p>
        </div>
        <button class="icon-btn speak" type="button" data-say aria-label="Дахин сонсох">🔊</button>
      </div>

      <div class="choices count-3">
        ${items
          .map(
            (item) => `
          <button class="choice" type="button" data-pick="${item.id}">
            <span class="choice-img">${pic(item.emoji, { size: 1.8 })}</span>
            <span class="choice-label">${item.name}</span>
          </button>`,
          )
          .join('')}
      </div>
    `);

    api.root.querySelector('[data-say]').addEventListener('click', () => speak(title));
    api.root.querySelectorAll('[data-pick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = items.find((i) => i.id === btn.dataset.pick);
        sfx('ok');
        api.star();
        onPick(item);
      });
    });

    speak(title);
  }

  function stepHero() {
    stepChoices('Үлгэрийн дүрээ сонго.', HEROES, (hero) => {
      chosen.hero = hero;
      stepPlace();
    });
  }

  function stepPlace() {
    stepChoices('Үлгэр хаана болох вэ?', PLACES, (place) => {
      chosen.place = place;
      stepEvent();
    });
  }

  function stepEvent() {
    stepChoices('Юу тохиолдох вэ?', EVENTS, (event) => {
      chosen.event = event;
      showStory();
    });
  }

  function showStory() {
    const { hero, place, event } = chosen;
    const text = `Нэг удаа ${hero.name} ${place.loc} амьдардаг байв. Нэг өдөр тэр ${event.text}. Тэгээд баяртайгаар гэртээ харив.`;
    api.progress(3, 3);

    api.content(`
      <div class="prompt-row">
        <div class="prompt-copy">
          <p class="round-tag">Миний үлгэр</p>
          <p class="prompt">Чиний үлгэр бэлэн боллоо!</p>
        </div>
        <button class="icon-btn speak" type="button" data-say aria-label="Дахин сонсох">🔊</button>
      </div>

      <div class="story-card">
        <div class="story-art">${pic(hero.emoji)} ${pic(place.emoji)} ${pic(event.emoji)}</div>
        <p class="story-text">${text}</p>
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
