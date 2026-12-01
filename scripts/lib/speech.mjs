// Апп-аас ЧАНГААР хэлэгдэх БҮХ текстийг нэг дор цуглуулна.
// - Агуулгын модулиуд (quiz/hidden/story/build) — дэлгэцэнд гарч байгаа л текст.
// - Гараар бичигдсэн тоглоомуудын динамик өгүүлбэрүүд (STATIC_SPEECH).
// - Эх код дахь speak('...') болон prompt:/success:/retry: гэх мэт литералууд.
// gen-tts.mjs энэ жагсаалтаар mp3 үүсгэж, validate-content.mjs mp3 бүр байгаа эсэхийг шалгана.

import fs from 'node:fs';

import { QUIZ } from '../../src/content/quiz.js';
import { hiddenRounds } from '../../src/content/hidden.js';
import { STORY, storyText } from '../../src/content/story.js';
import { allStories } from '../../src/content/build.js';

export const VOICE = 'mn-MN-BataaNeural';

export const normalize = (text) => String(text).replace(/\s+/g, ' ').trim();

// src/tts.js-тэй ЯГ ижил хэш (mp3 файлын нэр).
export function hashText(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

// src/tts.js-тэй ижил хуваалт (240 тэмдэгт).
export function splitText(text) {
  const clean = normalize(text);
  if (clean.length <= 240) return clean ? [clean] : [];

  const parts = [];
  let current = '';
  clean.split(/(?<=[.!?…])\s+/).forEach((sentence) => {
    if (!sentence) return;
    if (sentence.length > 240) {
      if (current) {
        parts.push(current);
        current = '';
      }
      for (let i = 0; i < sentence.length; i += 220) parts.push(sentence.slice(i, i + 220));
      return;
    }
    if ((current + ' ' + sentence).trim().length > 240) {
      parts.push(current);
      current = sentence;
    } else {
      current = `${current} ${sentence}`.trim();
    }
  });
  if (current) parts.push(current);
  return parts;
}

// Гараар бичигдсэн (агуулгын модульд ороогүй) тоглоомуудын чанга хэлэх текст.
export const STATIC_SPEECH = [
  // Ферм
  'Амьтан бүрийг зөв хоолоор нь хооллоё.',
  'Хэдэн амьтан байгааг хамтдаа тоолъё.',
  'Эхлээд амьтнаа сонгоорой.',
  'Дахин тоолж үзээрэй.',
  // Хэлбэр
  'Хэлбэр бүрийг тохирох нүхэнд нь хийж өгөөч.',
  'Энэ нүх өөр хэлбэрийнх байна. Дахин хараарай.',
  'Бүх хэлбэр зөв орлоо. Сайн байна.',
  // Гэр
  'Гэрээ зөв дарааллаар босгоё.',
  'Гэр бэлэн боллоо! Сайн байна.',
  // Үлгэр, бүтээгч
  'Үлгэрийг сонсоё.',
  'Үлгэрийн дүрээ сонгоорой.',
  'Үлгэр хаана болох вэ? Газраа сонгоорой.',
  'Юу тохиолдох болохыг сонгоорой.',
  'Чиний үлгэр бэлэн боллоо! Сайн байна.',
  'Хаана тоглох вэ? Газраа сонгоорой.',
  'Зургаа дарж амьтдаа байрлуулаарай.',
  'Сайн байна! Дахин нэг амьтан нэмж болно.',
  // Санах ой, агуулга
  'Ижил хосыг олж өгөөч.',
  'Одоо зургаан хосыг олж өгөөч.',
];

// Динамикаар бүрддэг өгүүлбэрүүд (гараар бичигдсэн тоглоомууд).
const FARM = [
  { name: 'Үхэр', food: 'өвс' },
  { name: 'Тахиа', food: 'үр тариа' },
  { name: 'Туулай', food: 'лууван' },
];
const FOODS = ['өвс', 'үр тариа', 'лууван'];
const GER_PARTS = ['Хана', 'Тооно', 'Унь', 'Дээвэр, туурга', 'Бүрээс'];
const SHAPES = [
  { id: 'circle', name: 'Дугуй' },
  { id: 'square', name: 'Дөрвөлжин' },
  { id: 'triangle', name: 'Гурвалжин' },
  { id: 'star', name: 'Од' },
];
const COLORS = ['Улаан', 'Улбар шар', 'Шар', 'Ногоон', 'Цэнхэр', 'Ягаан'];

export const DYNAMIC_SPEECH = [
  ...FARM.flatMap((animal) => [
    `${animal.name} ${animal.food} идлээ.`,
    ...FOODS.filter((food) => food !== animal.food).map((food) => `${animal.name} ${food} идэхгүй.`),
  ]),
  `Тийм ээ! ${FARM.length} амьтан байна.`,
  ...GER_PARTS.map((part) => `${part} бэлэн боллоо.`),
  ...SHAPES.map((shape) => `${shape.name} зөв нүхэндээ орлоо.`),
  ...COLORS.flatMap((color) => [color, `${color} өнгө орлоо.`]),
  'Тийм ээ! Бэлэг авсан болохоор баяртай царай байна.',
  'Зөв! Цамхаг нурсан болохоор гунигтай байна.',
  'Тийм ээ! Найзтайгаа тоглоход баяртай байна.',
];

const SOURCE_FILES = [
  'src/data.js',
  'src/main.js',
  'src/demos.js',
  ...fs
    .readdirSync('src/games')
    .filter((name) => name.endsWith('.js'))
    .map((name) => `src/games/${name}`),
];

function add(set, raw) {
  const text = normalize(raw);
  if (text.length < 3 || text.length > 280) return;
  if (!/[А-Яа-яӨөҮүЁё]/.test(text)) return;
  if (text.includes('${')) return;
  set.add(text);
}

export function collectSpeech() {
  const texts = new Set();

  // 1. Агуулгын модулиуд
  Object.values(QUIZ).forEach((game) => {
    game.rounds.forEach((round) => {
      [round.prompt, round.success, round.retry, round.teach, round.found].forEach((value) => {
        if (value) add(texts, value);
      });
      if (round.teach) add(texts, `${round.prompt} “${round.teach}” гэж хэлээрэй.`);
    });
  });

  hiddenRounds().forEach((round) => {
    [round.prompt, round.found, round.retry].forEach((value) => value && add(texts, value));
  });

  STORY.sentences.forEach((line) => add(texts, line));
  add(texts, storyText());
  [STORY.ask, STORY.ending].forEach((question) => {
    [question.prompt, question.success, question.retry].forEach((value) => value && add(texts, value));
  });

  allStories().forEach(({ lines }) => {
    lines.forEach((line) => add(texts, line));
    add(texts, lines.join(' '));
  });

  // 2. Гараар бичигдсэн тоглоомууд
  [...STATIC_SPEECH, ...DYNAMIC_SPEECH].forEach((text) => add(texts, text));

  // 3. Эх код дахь литералууд (speak('...'), prompt: '...' гэх мэт)
  for (const file of SOURCE_FILES) {
    const src = fs.readFileSync(file, 'utf8');
    for (const match of src.matchAll(/speak\(\s*(['"])((?:\\.|(?!\1).)*?)\1\s*\)/g)) add(texts, match[2]);
    for (const match of src.matchAll(/\b(?:prompt|success|retry|teach|found|msg)\s*:\s*(['"])((?:\\.|(?!\1).)*?)\1/g)) {
      add(texts, match[2]);
    }
  }

  return [...texts];
}
