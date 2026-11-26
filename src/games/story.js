import { sfx, speak } from '../audio.js';
import { pic } from '../illustrations.js';

const STORY =
  'Ойн захад бяцхан туулай амьдардаг байв. Нэг өдөр тэр нарийн гүүрэн дээр хөгшин зараатай таарлаа. Зараа “Намайг гарахыг хүлээж өгөөч” гэж гуйв. Туулай замаа тавьж өгөв.';

const CHARACTERS = [
  { id: 'rabbit', emoji: '🐰', label: 'Туулай', correct: true },
  { id: 'hedgehog', emoji: '🦔', label: 'Зараа', correct: true },
  { id: 'fox', emoji: '🦊', label: 'Үнэг', correct: false },
];

export function startStory(api) {
  let phase = 'read';
  const picked = new Set();
  let locked = false;

  api.progress(0, 3);

  function drawRead() {
    api.content(`
      <div class="prompt-row">
        <div class="prompt-copy">
          <p class="round-tag">Үлгэр</p>
          <p class="prompt">Үлгэрийг сонсоё.</p>
        </div>
        <button class="icon-btn speak" type="button" data-say aria-label="Дахин сонсох">🔊</button>
      </div>

      <div class="story-card">
        <div class="story-art">${pic('🐰')} ${pic('🦔')}</div>
        <p class="story-text">${STORY}</p>
      </div>

      <div class="story-actions">
        <button class="big-btn" type="button" data-hear>🔊 Сонсох</button>
        <button class="big-btn primary" type="button" data-go>Ойлголоо →</button>
      </div>
    `);

    api.root.querySelector('[data-hear]').addEventListener('click', () => speak(STORY));
    api.root.querySelector('[data-say]').addEventListener('click', () => speak(STORY));
    api.root.querySelector('[data-go]').addEventListener('click', () => {
      phase = 'who';
      api.progress(1, 3);
      drawWho();
    });
    speak(STORY);
  }

  function drawWho() {
    api.content(`
      <div class="prompt-row">
        <div class="prompt-copy">
          <p class="round-tag">Ойлголт</p>
          <p class="prompt">Үлгэрт хэн гарсан бэ? Зөвийг бүгдийг сонго.</p>
        </div>
        <button class="icon-btn speak" type="button" data-say aria-label="Дахин сонсох">🔊</button>
      </div>

      <div class="choices count-3">
        ${CHARACTERS.map(
          (c) => `
          <button class="choice" type="button" data-char="${c.id}">
            <span class="choice-img">${pic(c.emoji, { size: 1.9 })}</span>
            <span class="choice-label">${c.label}</span>
            <span class="tick" aria-hidden="true">✓</span>
          </button>`,
        ).join('')}
      </div>

      <div class="feedback" id="feedback" role="status" aria-live="polite"></div>
    `);

    const prompt = 'Үлгэрт хэн гарсан бэ? Зөвийг бүгдийг сонго.';
    api.root.querySelector('[data-say]').addEventListener('click', () => speak(prompt));

    api.root.querySelectorAll('[data-char]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const character = CHARACTERS.find((c) => c.id === btn.dataset.char);
        if (locked || picked.has(character.id)) return;

        if (character.correct) {
          picked.add(character.id);
          btn.classList.add('correct');
          api.star();
          sfx('ok');
          if (picked.size === 2) {
            locked = true;
            sfx('win');
            feedback('Тийм ээ! Туулай, зараа хоёр гарсан байна.', 'good');
            speak('Тийм ээ! Туулай, зараа хоёр гарсан байна.');
            setTimeout(drawEnding, 1700);
          }
        } else {
          sfx('nope');
          btn.classList.add('shake');
          setTimeout(() => btn.classList.remove('shake'), 500);
          feedback('Үлгэрт үнэг байхгүй шүү. Дахин сонсоод хар.', 'bad');
          speak('Үлгэрт үнэг байхгүй. Дахин сонсоод хар.');
        }
      });
    });

    speak(prompt);
  }

  function drawEnding() {
    phase = 'ending';
    locked = false;
    api.progress(2, 3);

    api.content(`
      <div class="prompt-row">
        <div class="prompt-copy">
          <p class="round-tag">Төгсгөл</p>
          <p class="prompt">Туулай зараанд юу хийв?</p>
        </div>
        <button class="icon-btn speak" type="button" data-say aria-label="Дахин сонсох">🔊</button>
      </div>

      <div class="choices count-2">
        <button class="choice" type="button" data-end="kind">
          <span class="choice-img">${pic('🤝', { size: 1.8 })}</span>
          <span class="choice-label">Зам тавьж өгөв</span>
          <span class="tick" aria-hidden="true">✓</span>
        </button>
        <button class="choice" type="button" data-end="run">
          <span class="choice-img">${pic('🏃', { size: 1.8 })}</span>
          <span class="choice-label">Зугтаж одов</span>
          <span class="tick" aria-hidden="true">✓</span>
        </button>
      </div>

      <div class="feedback" id="feedback" role="status" aria-live="polite"></div>
    `);

    const prompt = 'Туулай зараанд юу хийв?';
    api.root.querySelector('[data-say]').addEventListener('click', () => speak(prompt));

    api.root.querySelectorAll('[data-end]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (locked) return;

        if (btn.dataset.end === 'kind') {
          locked = true;
          btn.classList.add('correct');
          api.star();
          sfx('win');
          feedback(
            'Туулай замаа тавьж өглөө. Зараа “Баярлалаа” гээд явлаа. Хоёулаа баяртай байв.',
            'good',
          );
          speak(
            'Туулай замаа тавьж өглөө. Зараа баярлалаа гээд явлаа. Хоёулаа баяртай байв.',
          );
          setTimeout(() => api.finish({ correct: 3, total: 3 }), 3000);
        } else {
          sfx('nope');
          btn.classList.add('shake');
          setTimeout(() => btn.classList.remove('shake'), 500);
          feedback(
            'Тэгвэл зараа гүүрэн дээр удаан хүлээж, гунигтай болно. Сайхан сэтгэлээр зам тавьж өгье.',
            'bad',
          );
          speak('Зараа гунигтай болно. Сайхан сэтгэлээр зам тавьж өгье.');
        }
      });
    });

    speak(prompt);
  }

  function feedback(text, kind) {
    const el = api.root.querySelector('#feedback');
    if (!el) return;
    el.className = `feedback show ${kind}`;
    el.innerHTML = `<p>${text}</p>`;
  }

  drawRead();
}
