import { pic } from '../illustrations.js';
import { startQuiz } from './quiz.js';

const sequence = (items) => ({
  html: `<div class="pattern-row">${items
    .map((item) => `<span class="pattern-item"><span class="pattern-card">${pic(item, { size: 1.8 })}</span></span>`)
    .join('')}<span class="pattern-item mystery">?</span></div>`,
});

const ROUNDS = [
  {
    id: 'pt1',
    prompt: 'Дараагийнх нь юу вэ?',
    scene: sequence(['🔴', '🔵', '🔴', '🔵']),
    choices: [
      { id: 'red', emoji: '🔴', label: 'Улаан' },
      { id: 'blue', emoji: '🔵', label: 'Цэнхэр', correct: true },
      { id: 'yellow', emoji: '🟡', label: 'Шар' },
    ],
    success: 'Тийм ээ! Улаан, цэнхэр гэж давтагдаж байна.',
    retry: 'Өнгөүүд ямар дараалалтай байна?',
  },
  {
    id: 'pt2',
    prompt: 'Дараагийнх нь юу вэ?',
    scene: sequence(['⭐', '🌙', '⭐', '🌙']),
    choices: [
      { id: 'star', emoji: '⭐', label: 'Од', correct: true },
      { id: 'moon', emoji: '🌙', label: 'Сар' },
      { id: 'sun', emoji: '☀️', label: 'Нар' },
    ],
    success: 'Зөв! Од, сар гэж ээлжлэн гарч байна.',
    retry: 'Одны дараа юу гардаг байсан бэ?',
  },
  {
    id: 'pt3',
    prompt: 'Дараагийнх нь юу вэ?',
    scene: sequence(['🟡', '🟢', '🟢', '🟡', '🟢', '🟢']),
    choices: [
      { id: 'yellow', emoji: '🟡', label: 'Шар', correct: true },
      { id: 'green', emoji: '🟢', label: 'Ногоон' },
      { id: 'red', emoji: '🔴', label: 'Улаан' },
    ],
    success: 'Сайн байна! Шар нэг, ногоон хоёр гэж давтагдана.',
    retry: 'Шар өнгө хэдэн удаа гардаг байсан бэ?',
  },
  {
    id: 'pt4',
    prompt: 'Дараагийнх нь юу вэ?',
    scene: sequence(['🐰', '🐻', '🐰', '🐻']),
    choices: [
      { id: 'rabbit', emoji: '🐰', label: 'Туулай', correct: true },
      { id: 'bear', emoji: '🐻', label: 'Бамбарууш' },
      { id: 'fox', emoji: '🦊', label: 'Үнэг' },
    ],
    success: 'Тийм ээ! Туулай, бамбарууш ээлжлэн гарч байна.',
    retry: 'Туулайны дараа хэн гардаг байсан бэ?',
  },
];

export function startPattern(api) {
  startQuiz(api, { rounds: ROUNDS });
}
