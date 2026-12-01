import { asset } from '../content/assets.js';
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
import { BUILTIN_GAMES, builtinDocs } from '../engine/builtin.js';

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
    meta: 'Байрлал · ард, дээр',
    emoji: '🔍',
    art: asset('cut/tree').src,
    start: startHidden,
  },
  flashlight: {
    id: 'flashlight',
    title: 'Гэрлээр хайх',
    meta: 'Үсэг, дүрс таних',
    emoji: '🔦',
    art: asset('game/flashlight').src,
    start: startFlashlight,
  },
  differences: {
    id: 'differences',
    title: 'Ялгаатайг ол',
    meta: 'Анхаарал · 3 ялгаа',
    emoji: '🧐',
    art: asset('game/differences').src,
    start: startDifferences,
  },
  farm: {
    id: 'farm',
    title: 'Миний ферм',
    meta: 'Амьтан, хоол, тоолол',
    emoji: '🚜',
    art: asset('game/farm').src,
    start: startFarm,
  },
  market: {
    id: 'market',
    title: 'Зах дээр ярилцъя',
    meta: 'Мэргэжил, хүнс, тоо',
    emoji: '🧺',
    art: asset('game/market').src,
    start: startMarket,
  },
  ger: {
    id: 'ger',
    title: 'Гэр барья',
    meta: 'Монгол ахуй · дараалал',
    emoji: '🏕️',
    art: asset('game/ger').src,
    start: startGer,
  },
  soundmatch: {
    id: 'soundmatch',
    title: 'Дууг таа',
    meta: 'Дуу таних · 4 амьтан',
    emoji: '👂',
    art: asset('game/soundmatch').src,
    start: startSoundMatch,
  },
  firstletter: {
    id: 'firstletter',
    title: 'Эхний авиаг ол',
    meta: 'Үсэг · эхний авиа',
    emoji: '🔤',
    art: asset('game/firstletter').src,
    start: startFirstLetter,
  },
  story: {
    id: 'story',
    title: 'Үлгэр сонсоод дүр сонго',
    meta: 'Ойлгож, дүр сонгох',
    emoji: '📖',
    art: asset('game/story').src,
    start: startStory,
  },
  memory: {
    id: 'memory',
    title: 'Хос олох',
    meta: 'Ой тогтоолт · 4–6 хос',
    emoji: '🃏',
    art: asset('game/memory').src,
    start: startMemory,
  },
  pattern: {
    id: 'pattern',
    title: 'Дараагийнх нь юу вэ?',
    meta: 'Хэв маяг, дараалал',
    emoji: '🔴',
    art: asset('game/pattern').src,
    start: startPattern,
  },
  shapes: {
    id: 'shapes',
    title: 'Хэлбэрт тохируул',
    meta: 'Дүрс, хэмжээ',
    emoji: '🔺',
    art: asset('game/shapes').src,
    start: startShapes,
  },
  coloring: {
    id: 'coloring',
    title: 'Өнгө оруулъя',
    meta: 'Өнгө, будалт',
    emoji: '🎨',
    art: asset('game/coloring').src,
    start: startColoring,
  },
  scenebuilder: {
    id: 'scenebuilder',
    title: 'Миний дүр зураг',
    meta: 'Ой, далай, тал',
    emoji: '🏞️',
    art: asset('game/scenebuilder').src,
    start: startSceneBuilder,
  },
  storybuilder: {
    id: 'storybuilder',
    title: 'Өөрийн үлгэрээ бүтээ',
    meta: 'Дүр, газар, үйл явдал',
    emoji: '✨',
    art: asset('game/storybuilder').src,
    start: startStoryBuilder,
  },
};

// Бэлэн тоглоом бүрийн хөдөлгүүрийн (T1–T7) баримтууд — ижил id-аар холбогдоно.
export { BUILTIN_GAMES };
export const ENGINE_GAMES = Object.fromEntries(
  BUILTIN_GAMES.map((game) => [game.id, { template: game.template, docs: builtinDocs(game.id) }]),
);

export const CATEGORIES = [
  { title: 'Сэтгэл ба сайхан үг', games: ['feelings', 'manners'] },
  { title: 'Хайж, олох', games: ['hidden', 'flashlight', 'differences'] },
  { title: 'Ферм ба ахуй', games: ['farm', 'market', 'ger'] },
  { title: 'Сонсох, ярих', games: ['soundmatch', 'firstletter', 'story'] },
  { title: 'Оюун ухаан', games: ['memory', 'pattern', 'shapes'] },
  { title: 'Бүтээлч', games: ['coloring', 'scenebuilder', 'storybuilder'] },
];
