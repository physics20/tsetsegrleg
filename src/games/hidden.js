import { sfx, speak } from '../audio.js';
import { burst } from '../effects.js';
import { pic } from '../illustrations.js';

const TASKS = [
  {
    key: 'rabbit',
    prompt: 'Модны ард байгаа туулайг ол.',
    found: 'Тийм ээ! Туулай модны ард байна.',
    retry: 'Модны хажууд дахин хар.',
  },
  {
    key: 'ball',
    prompt: 'Өвсөн дунд байгаа бөмбөгийг ол.',
    found: 'Оллоо! Бөмбөг өвсөн дунд байна.',
    retry: 'Ногоон өвсөн дунд хар дахин.',
  },
  {
    key: 'bird',
    prompt: 'Чулууны дээр байгаа шувууг ол.',
    found: 'Сайн байна! Шувуу чулууны дээр сууж байна.',
    retry: 'Саарал чулууны оройг хар.',
  },
];

export function startHidden(api) {
  let index = 0;
  let locked = false;
  let timer = null;

  api.progress(0, TASKS.length);

  function feedback(text, kind) {
    const el = api.root.querySelector('#feedback');
    if (!el) return;
    el.className = `feedback show ${kind}`;
    el.innerHTML = `<p>${text}</p>`;
  }

  function draw() {
    const task = TASKS[index];
    locked = false;
    api.progress(index, TASKS.length);

    api.content(`
      <div class="prompt-row">
        <div class="prompt-copy">
          <p class="round-tag">Хайж олох</p>
          <p class="prompt">${task.prompt}</p>
        </div>
        <button class="icon-btn speak" type="button" data-say aria-label="Дахин сонсох">🔊</button>
      </div>

      <div class="search-scene">
        <span class="scene-sun" aria-hidden="true"></span>
        <span class="scene-cloud c1" aria-hidden="true"></span>
        <span class="scene-cloud c2" aria-hidden="true"></span>
        <span class="scene-flower f1" aria-hidden="true"></span>
        <span class="scene-flower f2" aria-hidden="true"></span>
        <span class="scene-flower f3" aria-hidden="true"></span>

        <span class="prop bush" style="left:7%;top:87%">${pic('🌿')}</span>
        <span class="prop rock" style="left:77%;top:75%">${pic('🪨')}</span>
        <button class="find find-rabbit" type="button" data-find="rabbit" style="left:18%;top:63%" aria-label="Туулай">${pic('🐰')}</button>
        <span class="prop tree" style="left:27%;top:42%">${pic('🌳')}</span>
        <span class="prop grass" style="left:48%;top:88%">${pic('🌿')}</span>
        <button class="find" type="button" data-find="apple" style="left:30%;top:31%" aria-label="Алим">${pic('🍎')}</button>
        <button class="find" type="button" data-find="ball" style="left:54%;top:77%" aria-label="Бөмбөг">${pic('⚽')}</button>
        <button class="find" type="button" data-find="bird" style="left:77%;top:62%" aria-label="Шувуу">${pic('🐦')}</button>
        <button class="find" type="button" data-find="butterfly" style="left:88%;top:25%" aria-label="Эрвээхэй">${pic('🦋')}</button>
      </div>

      <div class="feedback" id="feedback" role="status" aria-live="polite"></div>
    `);

    api.root.querySelector('[data-say]').addEventListener('click', () => speak(task.prompt));

    api.root.querySelectorAll('[data-find]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (locked) return;
        if (btn.dataset.find === task.key) {
          locked = true;
          btn.classList.add('found');
          burst(btn);
          api.star();
          sfx('win');
          feedback(task.found, 'good');
          speak(task.found);
          timer = setTimeout(() => {
            index += 1;
            if (index >= TASKS.length) {
              api.finish({ correct: TASKS.length, total: TASKS.length });
            } else {
              draw();
            }
          }, 1600);
        } else {
          sfx('nope');
          btn.classList.add('shake');
          setTimeout(() => btn.classList.remove('shake'), 500);
          feedback(task.retry, 'bad');
          speak(task.retry);
        }
      });
    });

    speak(task.prompt);
  }

  draw();
}
