import { startQuiz } from './quiz.js';

const ROUNDS = [
  {
    id: 'mk1',
    tag: 'Мэргэжил',
    prompt: 'Эмч хүн юу хэрэглэдэг вэ?',
    scene: { emoji: '🧑‍⚕️', size: 3.2 },
    choices: [
      { id: 'steth', emoji: '🩺', label: 'Эмчийн хэрэгсэл', correct: true },
      { id: 'bread', emoji: '🍞', label: 'Талх' },
      { id: 'hammer', emoji: '🔨', label: 'Алх' },
    ],
    success: 'Зөв! Эмч хүүхдийг сонсдог, эмчилдэг.',
    retry: 'Эмч хүн хүнийг эмчилдэг. Аль нь эмчийн хэрэгсэл вэ?',
  },
  {
    id: 'mk2',
    tag: 'Мэргэжил',
    prompt: 'Тогооч юу хэрэглэдэг вэ?',
    scene: { emoji: '👩‍🍳', size: 3.2 },
    choices: [
      { id: 'pan', emoji: '🍳', label: 'Хайруулын таваг', correct: true },
      { id: 'scissors', emoji: '✂️', label: 'Хайч' },
      { id: 'broom', emoji: '🧹', label: 'Шүүр' },
    ],
    success: 'Тийм ээ! Тогооч хоол хийдэг.',
    retry: 'Тогооч хоол хийдэг. Юугаар хоол хийх вэ?',
  },
  {
    id: 'mk3',
    tag: 'Дэлгүүр',
    prompt: 'Талх авах гэж байна. Сагсанд юу хийх вэ?',
    scene: { emoji: '🧺', size: 3.2 },
    choices: [
      { id: 'bread', emoji: '🍞', label: 'Талх', correct: true },
      { id: 'shoe', emoji: '👟', label: 'Гутал' },
      { id: 'tooth', emoji: '🪥', label: 'Сойз' },
    ],
    success: 'Сайн байна! Талх сагсанд орлоо.',
    retry: 'Талх авна гэсэн. Аль нь талх вэ?',
  },
  {
    id: 'mk4',
    tag: 'Тоолол',
    prompt: 'Хэдэн алим байна вэ? Нэг, хоёр, гурав…',
    scene: { emoji: '🍎🍎🍎', size: 1.8 },
    choices: [
      { id: 'two', text: '2' },
      { id: 'three', text: '3', correct: true },
      { id: 'four', text: '4' },
    ],
    success: 'Зөв! Гурван алим байна.',
    retry: 'Хуруугаараа тоолж үз.',
  },
  {
    id: 'mk5',
    tag: 'Тоолол',
    prompt: 'Хэдэн зоос байна вэ?',
    scene: { emoji: '🪙🪙', size: 1.8 },
    choices: [
      { id: 'one', text: '1' },
      { id: 'two', text: '2', correct: true },
      { id: 'three', text: '3' },
    ],
    success: 'Тийм ээ! Хоёр зоос байна.',
    retry: 'Дахин тоолж үз.',
  },
];

export function startMarket(api) {
  startQuiz(api, { rounds: ROUNDS });
}
