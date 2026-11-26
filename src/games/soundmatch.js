import { playAnimal } from '../audio.js';
import { startQuiz } from './quiz.js';

const ROUNDS = [
  {
    id: 'sn1',
    animal: 'cow',
    prompt: 'Энэ ямар амьтны дуу вэ?',
    scene: {
      html: '<button class="sound-orb" type="button" data-play aria-label="Дуу сонсох">🔊<span>Дарж сонс</span></button>',
    },
    choices: [
      { id: 'cow', emoji: '🐄', label: 'Үхэр', correct: true },
      { id: 'dog', emoji: '🐕', label: 'Нохой' },
      { id: 'bird', emoji: '🐦', label: 'Шувуу' },
    ],
    success: 'Тийм ээ! Үхэр мүү гэж дугардаг.',
    retry: 'Дахин сонсоод харья.',
    bind(root, round) {
      root.querySelector('[data-play]').addEventListener('click', () => playAnimal(round.animal));
      setTimeout(() => playAnimal(round.animal), 500);
    },
  },
  {
    id: 'sn2',
    animal: 'bird',
    prompt: 'Энэ ямар амьтны дуу вэ?',
    scene: {
      html: '<button class="sound-orb" type="button" data-play aria-label="Дуу сонсох">🔊<span>Дарж сонс</span></button>',
    },
    choices: [
      { id: 'cat', emoji: '🐈', label: 'Муур' },
      { id: 'bird', emoji: '🐦', label: 'Шувуу', correct: true },
      { id: 'cow', emoji: '🐄', label: 'Үхэр' },
    ],
    success: 'Зөв! Шувуу жиргэж байна.',
    retry: 'Дуу өндөр, жиргэж байна. Дахин сонс.',
    bind(root, round) {
      root.querySelector('[data-play]').addEventListener('click', () => playAnimal(round.animal));
      setTimeout(() => playAnimal(round.animal), 500);
    },
  },
  {
    id: 'sn3',
    animal: 'dog',
    prompt: 'Энэ ямар амьтны дуу вэ?',
    scene: {
      html: '<button class="sound-orb" type="button" data-play aria-label="Дуу сонсох">🔊<span>Дарж сонс</span></button>',
    },
    choices: [
      { id: 'dog', emoji: '🐕', label: 'Нохой', correct: true },
      { id: 'cat', emoji: '🐈', label: 'Муур' },
      { id: 'bird', emoji: '🐦', label: 'Шувуу' },
    ],
    success: 'Сайн байна! Нохой хав хав гэж дугардаг.',
    retry: 'Хоёр богино дуу сонсогдлоо. Дахин сонс.',
    bind(root, round) {
      root.querySelector('[data-play]').addEventListener('click', () => playAnimal(round.animal));
      setTimeout(() => playAnimal(round.animal), 500);
    },
  },
  {
    id: 'sn4',
    animal: 'cat',
    prompt: 'Энэ ямар амьтны дуу вэ?',
    scene: {
      html: '<button class="sound-orb" type="button" data-play aria-label="Дуу сонсох">🔊<span>Дарж сонс</span></button>',
    },
    choices: [
      { id: 'cow', emoji: '🐄', label: 'Үхэр' },
      { id: 'cat', emoji: '🐈', label: 'Муур', correct: true },
      { id: 'dog', emoji: '🐕', label: 'Нохой' },
    ],
    success: 'Тийм ээ! Муур мяу гэж дугардаг.',
    retry: 'Дуу урт, зөөлөн байна. Дахин сонс.',
    bind(root, round) {
      root.querySelector('[data-play]').addEventListener('click', () => playAnimal(round.animal));
      setTimeout(() => playAnimal(round.animal), 500);
    },
  },
];

export function startSoundMatch(api) {
  startQuiz(api, { rounds: ROUNDS });
}
