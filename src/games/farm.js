import { sfx, speak } from '../audio.js';
import { burst } from '../effects.js';
import { pic } from '../illustrations.js';

const ANIMALS = [
  { id: 'cow', emoji: '🐄', name: 'Үхэр', food: 'grass', foodName: 'өвс' },
  { id: 'hen', emoji: '🐔', name: 'Тахиа', food: 'corn', foodName: 'үр тариа' },
  { id: 'rabbit', emoji: '🐰', name: 'Туулай', food: 'carrot', foodName: 'лууван' },
];

const FOODS = [
  { id: 'grass', emoji: '🌿', name: 'өвс' },
  { id: 'corn', emoji: '🌽', name: 'үр тариа' },
  { id: 'carrot', emoji: '🥕', name: 'лууван' },
];

export function startFarm(api) {
  let selected = null;
  let fed = 0;
  let phase = 'feed';

  api.progress(0, 2);

  function draw() {
    api.content(`
      <div class="prompt-row">
        <div class="prompt-copy">
          <p class="round-tag">Миний ферм</p>
          <p class="prompt">${phase === 'feed' ? 'Амьтан бүрийг зөв хоолоор хооллоё.' : 'Хэдэн амьтан байна вэ?'}</p>
        </div>
        <button class="icon-btn speak" type="button" data-say aria-label="Дахин сонсох">🔊</button>
      </div>

      <div class="farm">
        <div class="farm-yard">
          <span class="farm-barn" aria-hidden="true">🏡</span>
          <div class="pen">
            ${ANIMALS.map(
              (a) => `
              <button class="animal" type="button" data-animal="${a.id}" aria-label="${a.name}">
                <span class="animal-emoji">${pic(a.emoji)}</span>
                <span class="animal-name">${a.name}</span>
                <span class="heart" aria-hidden="true">💛</span>
              </button>`,
            ).join('')}
          </div>
        </div>

        ${phase === 'feed'
          ? `<div class="food-tray" id="foods">
               ${FOODS.map(
                 (f) => `
                 <button class="food" type="button" data-food="${f.id}" aria-label="${f.name}">
                   <span>${pic(f.emoji)}</span>
                 </button>`,
               ).join('')}
             </div>`
          : `<div class="num-pad" id="numbers">
               ${[2, 3, 4]
                 .map((n) => `<button class="num-btn" type="button" data-num="${n}">${n}</button>`)
                 .join('')}
             </div>`}
      </div>

      <div class="feedback" id="feedback" role="status" aria-live="polite"></div>
    `);

    api.root.querySelector('[data-say]').addEventListener('click', () => {
      speak(
        phase === 'feed'
          ? 'Амьтан бүрийг зөв хоолоор хооллоё.'
          : 'Хэдэн амьтан байна вэ?',
      );
    });

    if (phase === 'feed') {
      api.root.querySelectorAll('[data-animal]').forEach((btn) => {
        btn.addEventListener('click', () => {
          api.root.querySelectorAll('[data-animal]').forEach((b) => b.classList.remove('selected'));
          selected = btn.dataset.animal;
          btn.classList.add('selected');
          sfx('tap');
        });
      });

      api.root.querySelectorAll('[data-food]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const animal = ANIMALS.find((a) => a.id === selected);
          if (!animal) {
            feedback('Эхлээд амьтныг сонго.', 'bad');
            speak('Эхлээд амьтныг сонго.');
            return;
          }
          if (btn.dataset.food !== animal.food) {
            sfx('nope');
            btn.classList.add('shake');
            setTimeout(() => btn.classList.remove('shake'), 500);
            feedback(`${animal.name} ${LOOKUP(btn.dataset.food)} иддэггүй шүү.`, 'bad');
            speak(`${animal.name} ${LOOKUP(btn.dataset.food)} иддэггүй. Өөр хоол сонго.`);
            return;
          }

          const animalEl = api.root.querySelector(`[data-animal="${animal.id}"]`);
          animalEl?.classList.add('fed');
          animalEl?.classList.remove('selected');
          if (animalEl) burst(animalEl);
          btn.disabled = true;
          btn.classList.add('used');
          selected = null;
          fed += 1;
          api.star();
          sfx('ok');
          feedback(`${animal.name} ${animal.foodName} идлээ.`, 'good');
          speak(`${animal.name} ${animal.foodName} идлээ.`);

          if (fed === ANIMALS.length) {
            phase = 'count';
            api.progress(1, 2);
            setTimeout(draw, 1400);
          }
        });
      });
    } else {
      api.root.querySelectorAll('[data-num]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (Number(btn.dataset.num) === ANIMALS.length) {
            api.star();
            sfx('win');
            feedback(`Тийм ээ! ${ANIMALS.length} амьтан байна.`, 'good');
            speak(`Тийм ээ! ${ANIMALS.length} амьтан байна.`);
            setTimeout(() => api.finish({ correct: 2, total: 2 }), 1600);
          } else {
            sfx('nope');
            btn.classList.add('shake');
            setTimeout(() => btn.classList.remove('shake'), 500);
            feedback('Дахин тоолж үз. Нэг, хоёр, гурав…', 'bad');
            speak('Дахин тоолж үз.');
          }
        });
      });
    }

    speak(phase === 'feed' ? 'Амьтан бүрийг зөв хоолоор хооллоё.' : 'Хэдэн амьтан байна вэ?');
  }

  function LOOKUP(id) {
    return FOODS.find((f) => f.id === id)?.name ?? 'тэр';
  }

  function feedback(text, kind) {
    const el = api.root.querySelector('#feedback');
    if (!el) return;
    el.className = `feedback show ${kind}`;
    el.innerHTML = `<p>${text}</p>`;
  }

  draw();
}
