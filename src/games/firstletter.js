import { startQuiz } from './quiz.js';

const ROUNDS = [
  {
    id: 'fl1',
    prompt: '«Алим» ямар үсгээр эхэлдэг вэ?',
    scene: { emoji: '🍎', size: 3 },
    choices: [
      { id: 'a', text: 'А', correct: true },
      { id: 'b', text: 'Б' },
      { id: 'o', text: 'О' },
    ],
    success: 'Зөв! Алим «А» үсгээр эхэлдэг.',
    retry: 'Амьдаа «А-а-а» гэж хэлж үз. Алим…',
  },
  {
    id: 'fl2',
    prompt: '«Банан» ямар үсгээр эхэлдэг вэ?',
    scene: { emoji: '🍌', size: 3 },
    choices: [
      { id: 'd', text: 'Д' },
      { id: 'b', text: 'Б', correct: true },
      { id: 'a', text: 'А' },
    ],
    success: 'Тийм ээ! Банан «Б» үсгээр эхэлдэг.',
    retry: 'Банан… «Бэ-э» гэж эхэлнэ.',
  },
  {
    id: 'fl3',
    prompt: '«Оймс» ямар үсгээр эхэлдэг вэ?',
    scene: { emoji: '🧦', size: 3 },
    choices: [
      { id: 'o', text: 'О', correct: true },
      { id: 'u', text: 'У' },
      { id: 'a', text: 'А' },
    ],
    success: 'Зөв! Оймс «О» үсгээр эхэлдэг.',
    retry: 'Оймс… «О-о» гэж эхэлнэ.',
  },
  {
    id: 'fl4',
    prompt: '«Нар» ямар үсгээр эхэлдэг вэ?',
    scene: { emoji: '☀️', size: 3 },
    choices: [
      { id: 'm', text: 'М' },
      { id: 'n', text: 'Н', correct: true },
      { id: 'a', text: 'А' },
    ],
    success: 'Тийм ээ! Нар «Н» үсгээр эхэлдэг.',
    retry: 'Нар… «Нэ-э» гэж эхэлнэ.',
  },
];

export function startFirstLetter(api) {
  startQuiz(api, { rounds: ROUNDS });
}
