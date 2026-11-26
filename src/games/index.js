import { startFeelings } from './feelings.js';
import { startManners } from './manners.js';
import { startHidden } from './hidden.js';
import { startFlashlight } from './flashlight.js';
import { startDifferences } from './differences.js';
import { startFarm } from './farm.js';
import { startMarket } from './market.js';
import { startGer } from './ger.js';
import { startSoundMatch } from './soundmatch.js';
import { startFirstLetter } from './firstletter.js';
import { startStory } from './story.js';
import { startMemory } from './memory.js';
import { startPattern } from './pattern.js';
import { startShapes } from './shapes.js';
import { startColoring } from './coloring.js';
import { startSceneBuilder } from './scenebuilder.js';
import { startStoryBuilder } from './storybuilder.js';

export const GAMES = {
  feelings: {
    id: 'feelings',
    title: 'Миний сэтгэл',
    meta: 'Царай таних · 3 түвшин',
    emoji: '💛',
    art: '/img/bunny-happy.jpg',
    start: startFeelings,
  },
  manners: {
    id: 'manners',
    title: 'Баярлалаа, уучлаарай',
    meta: 'Сайн үг · 2 дүр зураг',
    emoji: '💝',
    art: '/img/icon-thanks.jpg',
    start: startManners,
  },
  hidden: {
    id: 'hidden',
    title: 'Нуугдсан эрдэнэ',
    meta: 'Байрлал · дээр, доор, хажууд',
    emoji: '🔍',
    start: startHidden,
  },
  flashlight: {
    id: 'flashlight',
    title: 'Гэрлээр хайх',
    meta: 'Үсэг, дүрс таних',
    emoji: '🔦',
    start: startFlashlight,
  },
  differences: {
    id: 'differences',
    title: 'Ялгаатайг ол',
    meta: 'Анхаарал · 3 ялгаа',
    emoji: '🧐',
    start: startDifferences,
  },
  farm: {
    id: 'farm',
    title: 'Миний ферм',
    meta: 'Амьтан, хоол, тоолол',
    emoji: '🚜',
    start: startFarm,
  },
  market: {
    id: 'market',
    title: 'Зах дээр ярилцъя',
    meta: 'Мэргэжил, хүнс, тоо',
    emoji: '🧺',
    start: startMarket,
  },
  ger: {
    id: 'ger',
    title: 'Гэр барья',
    meta: 'Монгол ахуй · дараалал',
    emoji: '🏕️',
    start: startGer,
  },
  soundmatch: {
    id: 'soundmatch',
    title: 'Дууг таа',
    meta: 'Дуу таних · 4 амьтан',
    emoji: '👂',
    start: startSoundMatch,
  },
  firstletter: {
    id: 'firstletter',
    title: 'Эхний авиаг ол',
    meta: 'Үсэг · эхний авиа',
    emoji: '🔤',
    start: startFirstLetter,
  },
  story: {
    id: 'story',
    title: 'Үлгэр сонсоод дүр сонго',
    meta: 'Ойлгож, дүр сонгох',
    emoji: '📖',
    start: startStory,
  },
  memory: {
    id: 'memory',
    title: 'Хос олох',
    meta: 'Ой тогтоолт · 4–6 хос',
    emoji: '🃏',
    start: startMemory,
  },
  pattern: {
    id: 'pattern',
    title: 'Дараагийнх нь юу вэ?',
    meta: 'Хэв маяг, дараалал',
    emoji: '🔴',
    start: startPattern,
  },
  shapes: {
    id: 'shapes',
    title: 'Хэлбэрт тохируул',
    meta: 'Дүрс, хэмжээ',
    emoji: '🔺',
    start: startShapes,
  },
  coloring: {
    id: 'coloring',
    title: 'Өнгө оруулъя',
    meta: 'Өнгө, будалт',
    emoji: '🎨',
    start: startColoring,
  },
  scenebuilder: {
    id: 'scenebuilder',
    title: 'Миний дүр зураг',
    meta: 'Ой, далай, тал',
    emoji: '🏞️',
    start: startSceneBuilder,
  },
  storybuilder: {
    id: 'storybuilder',
    title: 'Өөрийн үлгэрээ бүтээ',
    meta: 'Дүр, газар, үйл явдал',
    emoji: '✨',
    start: startStoryBuilder,
  },
};

export const CATEGORIES = [
  { title: 'Сэтгэл ба сайхан үг', games: ['feelings', 'manners'] },
  { title: 'Хайж, олох', games: ['hidden', 'flashlight', 'differences'] },
  { title: 'Ферм ба ахуй', games: ['farm', 'market', 'ger'] },
  { title: 'Сонсох, ярих', games: ['soundmatch', 'firstletter', 'story'] },
  { title: 'Оюун ухаан', games: ['memory', 'pattern', 'shapes'] },
  { title: 'Бүтээлч', games: ['coloring', 'scenebuilder', 'storybuilder'] },
];
