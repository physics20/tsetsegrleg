// Бэлэн 17 тоглоом → T1–T7 нэг схем (migration).
// Хөдөлгүүрийн дүрэм нэг баримтад 1–2 үе зөвшөөрдөг тул урт тоглоом бүр
// хэд хэдэн баримт (`parts`) болно. Каталог нь хуучин 17 id-г хадгалж,
// баримт бүр нь `validateGame`-д алдаагүй дамжина.
//
// Хуучин тоглоомын агуулга `src/content/*`-д нэг л удаа байна; энэ модуль
// зөвхөн түүнийг схем рүү хөрвүүлнэ. Хуучин renderer (`src/games/*`) өөрчлөгдөхгүй.

import { ASSETS, asset } from '../content/assets.js';
import { QUIZ } from '../content/quiz.js';
import { STORY } from '../content/story.js';
import { HIDDEN_SCENE, hiddenRounds, relation } from '../content/hidden.js';
import { PLACES, STORY_EVENTS, STORY_HEROES } from '../content/build.js';
import {
  COLORING_COLORS,
  COLORING_PARTS,
  DIFFERENCE_PUZZLES,
  FARM_ANIMALS,
  FARM_FOODS,
  FLASHLIGHT_ROUNDS,
  GER_PARTS,
  MEMORY_LEVELS,
  SCENE_STICKERS,
  SHAPES,
} from '../content/legacy.js';
import { artSrc } from '../illustrations.js';
import { normalizeGame } from './schema.js';

// 17 тоглоомын загварын зураглал (Үе 0-ийн 1.2 хүснэгт).
export const BUILTIN_TEMPLATES = {
  feelings: 'T1',
  manners: 'T6',
  hidden: 'T2',
  flashlight: 'T2',
  differences: 'T2',
  farm: 'T3',
  market: 'T1',
  ger: 'T4',
  soundmatch: 'T1',
  firstletter: 'T1',
  story: 'T1',
  memory: 'T5',
  pattern: 'T1',
  shapes: 'T3',
  coloring: 'T7',
  scenebuilder: 'T7',
  storybuilder: 'T7',
};

const TITLES = {
  feelings: 'Миний сэтгэл',
  manners: 'Баярлалаа, уучлаарай',
  hidden: 'Нуугдсан эрдэнэ',
  flashlight: 'Гэрлээр хайх',
  differences: 'Ялгаатайг ол',
  farm: 'Миний ферм',
  market: 'Зах дээр ярилцъя',
  ger: 'Гэр барья',
  soundmatch: 'Дууг таа',
  firstletter: 'Эхний авиаг ол',
  story: 'Үлгэр сонсоод дүр сонго',
  memory: 'Хос олох',
  pattern: 'Дараагийнх нь юу вэ?',
  shapes: 'Хэлбэрт тохируул',
  coloring: 'Өнгө оруулъя',
  scenebuilder: 'Миний дүр зураг',
  storybuilder: 'Өөрийн үлгэрээ бүтээ',
};

// Зургийн зам → alt (asset бүртгэлээс). Ингэснээр alt гараар давхар бичихгүй.
const EMOJI_LETTERS = { А: 'a', Б: 'b', Г: 'g', Д: 'd', Е: 'e', М: 'm', Н: 'n', О: 'o', У: 'u' };

function figureOf(emoji) {
  const src = artSrc(emoji);
  if (!src) return null;
  const file = src.split('/').pop().split('.')[0];
  const entry = ASSETS[`art/${file}`];
  return { image: entry?.src || src, alt: entry?.alt || '' };
}

function letterImage(letter) {
  return `letter_${EMOJI_LETTERS[letter] || 'x'}`;
}

// Дохио/үсэг/өнгө ч бай, сонголт бүр хөдөлгүүрт «харагдах дүрс»-тэй байх ёстой.
function choiceOf(answer, index) {
  const choice = {
    id: String(answer.id),
    label: answer.label || '',
    correct: answer.correct === true,
  };

  if (answer.asset) {
    const entry = asset(answer.asset);
    choice.image = entry.src;
    choice.alt = answer.label || entry.alt;
    if (answer.count) {
      choice.count = answer.count;
      choice.alt = `${answer.label} · ${answer.count}`;
    }
    return choice;
  }

  if (answer.swatch) {
    choice.image = `swatch_${answer.id}`;
    choice.swatch = answer.swatch;
    choice.alt = answer.label;
    return choice;
  }

  if (answer.letter) {
    choice.image = letterImage(answer.letter);
    choice.letter = answer.letter;
    choice.alt = `${answer.label || answer.letter} үсэг`;
    return choice;
  }

  const figure = figureOf(answer.emoji || '');
  choice.image = figure?.image || `pick_${index}_${answer.id}`;
  choice.alt = choice.alt || figure?.alt || 'Зураг';
  return choice;
}

function pickRound(round, { kind = 'pick', extra = {} } = {}) {
  return {
    kind,
    speech: round.prompt,
    choices: round.answers.map(choiceOf),
    answerId: (round.answers.find((answer) => answer.correct) || {}).id || '',
    ...extra,
    legacy: {
      roundId: round.id,
      level: round.level,
      tag: round.tag || '',
      scene: round.scene || null,
      sound: round.sound || '',
      sequence: round.sequence || null,
      success: round.success || '',
      retry: round.retry || '',
    },
  };
}

function quizParts(key, template = 'T1', options = {}) {
  return QUIZ[key].rounds.map((round) => ({
    key: round.id,
    round: pickRound(round, options),
  }));
}

function sceneItem(id, entry, { x, y, w = 18, h = 18, z = 1, extra = {} } = {}) {
  return { id, label: entry.alt, alt: entry.alt, image: entry.image, x, y, w, h, z, ...extra };
}

function emojiItem(emoji, id, position) {
  const figure = figureOf(emoji);
  if (figure) return sceneItem(id, figure, position);
  return {
    id,
    label: emoji,
    alt: `${emoji} үсэг`,
    image: letterImage(emoji),
    letter: emoji,
    ...position,
  };
}

/* ---------------- T5: Хос олох ---------------- */

const PAIR_COUNT_WORD = { 2: 'Хоёр', 3: 'Гурван', 4: 'Дөрвөн' };

function memoryParts() {
  const parts = [];
  MEMORY_LEVELS.forEach((emojis, level) => {
    // T5 нэг баримтад 4–8 хөзөр (2–4 хос) зөвшөөрнө — түвшинг хэсэг болгоно.
    for (let start = 0; start < emojis.length; start += 4) {
      const chunk = emojis.slice(start, start + 4);
      parts.push({
        key: `L${level + 1}_${start / 4 + 1}`,
        round: {
          kind: 'pairs',
          speech: `${PAIR_COUNT_WORD[chunk.length] || chunk.length} хосыг олж өгөөч.`,
          cards: chunk.flatMap((emoji, i) => {
            const figure = figureOf(emoji);
            const card = { pairId: `p${start + i}`, image: figure.image, alt: figure.alt };
            return [
              { ...card, id: `c${start + i}a` },
              { ...card, id: `c${start + i}b` },
            ];
          }),
          legacy: { level: level + 1, emojis: chunk },
        },
      });
    }
  });
  return parts;
}

/* ---------------- T3: Ферм ба хэлбэр ---------------- */

function farmRound() {
  const items = [];
  FARM_ANIMALS.forEach((animal, i) => {
    const figure = figureOf(animal.emoji);
    items.push(
      sceneItem(`animal_${animal.id}`, figure, { x: 20 + i * 30, y: 72, w: 18, h: 18, extra: { label: animal.name } }),
    );
  });
  FARM_FOODS.forEach((food, i) => {
    const figure = figureOf(food.emoji);
    items.push(
      sceneItem(`food_${food.id}`, figure, { x: 20 + i * 30, y: 26, w: 18, h: 18, extra: { label: food.name } }),
    );
  });

  return {
    key: 'feed',
    round: {
      kind: 'match',
      speech: 'Амьтан бүрийг зөв хоолоор нь хооллоё.',
      scene: { background: asset('scene/steppe').src, items },
      pairs: FARM_ANIMALS.map((animal) => ({
        leftId: `animal_${animal.id}`,
        rightId: `food_${animal.food}`,
        label: animal.name,
      })),
      legacy: { phase: 'feed', countAnimals: FARM_ANIMALS.length },
    },
  };
}

function shapesRound() {
  const items = SHAPES.flatMap((shape, i) => [
    {
      id: `hole_${shape.id}`,
      label: shape.name,
      alt: `${shape.name} нүх`,
      image: `shape_${shape.id}`,
      shape: shape.id,
      x: 20 + i * 20,
      y: 25,
      w: 14,
      h: 14,
    },
    {
      id: `piece_${shape.id}`,
      label: shape.name,
      alt: shape.name,
      image: `shape_${shape.id}`,
      shape: shape.id,
      x: 20 + i * 20,
      y: 72,
      w: 14,
      h: 14,
    },
  ]);

  return {
    key: 'fit',
    round: {
      kind: 'match',
      speech: 'Хэлбэр бүрийг тохирох нүхэнд нь хийж өгөөч.',
      scene: { background: '', items },
      pairs: SHAPES.map((shape) => ({
        leftId: `piece_${shape.id}`,
        rightId: `hole_${shape.id}`,
        label: shape.name,
      })),
      legacy: { shapes: SHAPES.map((shape) => shape.id) },
    },
  };
}

/* ---------------- T4: Гэр барья ---------------- */

function gerRound() {
  return {
    key: 'build',
    round: {
      kind: 'sequence',
      speech: 'Гэрээ зөв дарааллаар босгоё.',
      steps: [...GER_PARTS]
        .sort((a, b) => a.step - b.step)
        .map((part) => ({ id: part.id, image: part.art, label: part.name, hint: part.msg })),
      legacy: { parts: GER_PARTS.map((part) => part.id) },
    },
  };
}

/* ---------------- T2: Нуугдсан эрдэнэ, гэрэл, ялгаа ---------------- */

function hiddenParts() {
  return hiddenRounds().map((task) => {
    const target = HIDDEN_SCENE.objects.find((object) => object.id === task.objectId);
    const rel = relation(target);
    const depth = rel && (rel.word === 'ард' || rel.word === 'урд');

    const items = HIDDEN_SCENE.objects.map((object) => {
      let z = 1;
      if (depth && rel.ref.id === object.id) z = rel.word === 'ард' ? 2 : 0;
      if (depth && object.id === target.id) z = rel.word === 'ард' ? 1 : 2;
      const entry = asset(object.asset);
      return {
        id: object.id,
        label: object.label,
        alt: entry.alt,
        image: entry.src,
        x: object.x,
        // y/h нь өргөний нэгжид (scene.aspect-аар) — шалгалтын геометртэй ижил.
        y: Number((object.y / HIDDEN_SCENE.aspect).toFixed(2)),
        w: object.w,
        h: Number((object.w * (object.ratio ?? 1)).toFixed(2)),
        z,
      };
    });

    return {
      key: task.id,
      round: {
        kind: 'find',
        speech: task.prompt,
        scene: { background: asset(HIDDEN_SCENE.background).src, items },
        targetId: task.objectId,
        anchorId: rel ? rel.ref.id : '',
        positionWord: rel ? rel.word : '',
        legacy: { taskId: task.id, found: task.found, retry: task.retry, groundPhrase: task.groundPhrase || '' },
      },
    };
  });
}

function flashlightParts() {
  return FLASHLIGHT_ROUNDS.map((round, index) => {
    const extras = round.cells.filter((cell) => cell !== round.target && (figureOf(cell) || EMOJI_LETTERS[cell]));
    const items = [
      emojiItem(round.target, 'target', { x: 30, y: 50 }),
      emojiItem(extras[0], 'other1', { x: 65, y: 50 }),
      emojiItem(extras[1], 'other2', { x: 50, y: 22 }),
    ];

    return {
      key: `f${index + 1}`,
      round: {
        kind: 'find',
        speech: round.prompt,
        scene: { background: '', items },
        targetId: 'target',
        anchorId: '',
        positionWord: '',
        legacy: { found: round.found, cells: round.cells },
      },
    };
  });
}

function differenceParts() {
  const parts = [];
  DIFFERENCE_PUZZLES.forEach((puzzle, puzzleIndex) => {
    puzzle.left.forEach((left, cellIndex) => {
      if (left === puzzle.right[cellIndex]) return;
      parts.push({
        key: `p${puzzleIndex + 1}_${cellIndex + 1}`,
        round: {
          kind: 'find',
          speech: 'Хоёр зургийн 3 ялгааг олж өгөөч.',
          scene: {
            background: '',
            items: [
              emojiItem(left, 'left', { x: 32, y: 50, w: 26, h: 26 }),
              emojiItem(puzzle.right[cellIndex], 'right', { x: 68, y: 50, w: 26, h: 26 }),
            ],
          },
          targetId: 'right',
          anchorId: 'left',
          positionWord: 'баруун',
          legacy: { puzzle: puzzleIndex + 1, cell: cellIndex + 1, left, right: puzzle.right[cellIndex] },
        },
      });
    });
  });
  return parts;
}

/* ---------------- T7: Бүтээ ---------------- */

function coloringRound() {
  return {
    key: 'paint',
    round: {
      kind: 'creative',
      mode: 'color',
      image: asset('game/coloring').src,
      speech: 'Өнгөө сонгоод цэцгийг будаарай.',
      legacy: {
        colors: COLORING_COLORS,
        parts: COLORING_PARTS,
      },
    },
  };
}

function scenebuilderRound() {
  const items = SCENE_STICKERS.slice(0, 3).map((id, i) => {
    const entry = asset(id);
    return {
      id: id.split('/')[1],
      label: entry.alt,
      alt: entry.alt,
      image: entry.src,
      x: 30 + i * 20,
      y: 58,
      w: 16,
      h: 16,
    };
  });

  return {
    key: 'scene',
    round: {
      kind: 'creative',
      mode: 'scene',
      speech: 'Хаана тоглох вэ? Газраа сонгоорой.',
      scene: { background: asset('scene/forest').src, items },
      positionWord: '',
      legacy: { places: PLACES.map((place) => place.id), stickers: SCENE_STICKERS },
    },
  };
}

function storybuilderRound() {
  const items = [
    { entry: asset(STORY_HEROES[0].asset), x: 26, y: 50 },
    { entry: asset(PLACES[0].asset), x: 50, y: 50 },
    { entry: asset(STORY_EVENTS[0].asset), x: 74, y: 50 },
  ].map((item, i) => ({
    id: `part${i + 1}`,
    label: item.entry.alt,
    alt: item.entry.alt,
    image: item.entry.src,
    x: item.x,
    y: item.y,
    w: 18,
    h: 18,
  }));

  return {
    key: 'story',
    round: {
      kind: 'creative',
      mode: 'story',
      speech: 'Үлгэрийн дүрээ сонгоорой.',
      scene: { background: '', items },
      pages: [],
      legacy: {
        heroes: STORY_HEROES.map((hero) => hero.id),
        places: PLACES.map((place) => place.id),
        events: STORY_EVENTS.map((event) => event.id),
      },
    },
  };
}

/* ---------------- Каталог ---------------- */

const ORDER = [
  'feelings',
  'manners',
  'hidden',
  'flashlight',
  'differences',
  'farm',
  'market',
  'ger',
  'soundmatch',
  'firstletter',
  'story',
  'memory',
  'pattern',
  'shapes',
  'coloring',
  'scenebuilder',
  'storybuilder',
];

const PARTS = {
  feelings: () => quizParts('feelings'),
  manners: () => quizParts('manners', 'T6', { kind: 'say' }),
  hidden: hiddenParts,
  flashlight: flashlightParts,
  differences: differenceParts,
  farm: () => [farmRound()],
  market: () => quizParts('market'),
  ger: () => [gerRound()],
  soundmatch: () =>
    quizParts('soundmatch').map((part) => ({
      ...part,
      round: { ...part.round, audioId: part.round.legacy.sound, legacy: { ...part.round.legacy, quiet: true } },
    })),
  firstletter: () => quizParts('firstletter'),
  story: () => [
    { key: 'ask', round: pickRound(STORY.ask) },
    { key: 'ending', round: pickRound(STORY.ending) },
  ],
  memory: memoryParts,
  pattern: () => quizParts('pattern'),
  shapes: () => [shapesRound()],
  coloring: () => [coloringRound()],
  scenebuilder: () => [scenebuilderRound()],
  storybuilder: () => [storybuilderRound()],
};

function buildGame(id) {
  const template = BUILTIN_TEMPLATES[id];
  const title = TITLES[id];
  const parts = PARTS[id]();

  const docs = parts.map((part, index) =>
    normalizeGame(
      {
        id: `lg_${id}_${part.key}`,
        teacherId: 'builtin',
        template,
        title: parts.length > 1 ? `${title} · ${index + 1}` : title,
        status: 'published',
        rounds: [part.round],
      },
      { id: `lg_${id}_${part.key}`, template, title },
    ),
  );

  return { id, title, template, parts: docs };
}

/** 17 бэлэн тоглоом: `{ id, title, template, parts: <engineGame>[] }`. */
export const BUILTIN_GAMES = ORDER.map(buildGame);

/** Бүх хөдөлгүүрийн баримт нэг жагсаалтад. */
export const BUILTIN_DOCS = BUILTIN_GAMES.flatMap((game) => game.parts);

/** id-аар нэг каталог бичлэг. */
export function builtinGame(id) {
  return BUILTIN_GAMES.find((game) => game.id === id) || null;
}

/** id-аар тухайн тоглоомын хөдөлгүүрийн баримтууд. */
export function builtinDocs(id) {
  return builtinGame(id)?.parts || [];
}
