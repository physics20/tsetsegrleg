import { playAnimal } from '../audio.js';
import { QUIZ } from '../content/quiz.js';
import { startQuiz } from './quiz.js';

// Дуу эхлээд сонсогдоно (асуултыг чанга уншихгүй) — дуу хоолойтой давхцахгүй.
function bindSound(root, round) {
  const kind = round.sound.split('/')[1];
  root.querySelector('[data-play]').addEventListener('click', () => playAnimal(kind));
  setTimeout(() => playAnimal(kind), 400);
}

const rounds = QUIZ.soundmatch.rounds.map((round) => ({
  ...round,
  quiet: true,
  scene: {
    html: '<button class="sound-orb" type="button" data-play aria-label="Дуу сонсох">🔊<span>Дарж сонс</span></button>',
  },
  bind: bindSound,
}));

export function startSoundMatch(api) {
  startQuiz(api, { rounds });
}
