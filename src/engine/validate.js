// Автомат шалгалт — нэг модуль, бүх 7 загвар.
// Алдаа → тоглоом нийтлэгдэхгүй; анхааруулга → зөвшөөрөгдөнө.

import { computePosition, DEPTH_WORDS, isPositionWord, POSITION_WORDS, rectsOverlap } from './position.js';
import { itemById, itemLabel, roundSpeech, wordCount } from './prompt.js';

export const GAME_TEMPLATES = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
export const MAX_LABEL_WORDS = 8;
export const MIN_CHOICES = 2;
export const MAX_CHOICES = 3;
export const MAX_ROUNDS = 2;
const CYRILLIC = /[А-Яа-яӨөҮүЁё]/;
const LATIN = /[A-Za-z]/;

function err(code, path, message) {
  return { code, path, message };
}

function checkText(list, path, text, { required = true, maxWords = MAX_LABEL_WORDS } = {}) {
  const value = String(text || '').trim();
  if (!value) {
    if (required) list.push(err('text.missing', path, 'Текст хоосон байна.'));
    return;
  }
  if (!CYRILLIC.test(value)) {
    list.push(err('text.mongolian', path, 'Монгол (кирилл) текст хэрэгтэй.'));
  } else if (LATIN.test(value)) {
    list.push(err('text.latin', path, 'Латин үсэг холилдсон байна.'));
  }
  if (wordCount(value) > maxWords) {
    list.push(err('text.words', path, `Хэт урт: ${MAX_LABEL_WORDS} үгээс бага байх ёстой.`));
  }
}

function hasImage(value) {
  const text = String(value || '').trim();
  return (
    Boolean(text) &&
    (text.startsWith('data:image/') ||
      text.startsWith('http') ||
      // Проектын бэлэн зураг public/ дотор root-relative замтай байна.
      text.startsWith('/') ||
      /^[A-Za-z0-9_-]{6,}$/.test(text))
  );
}

function checkChoices(list, round, path, { requireImages = true, requireOneCorrect = true } = {}) {
  const choices = Array.isArray(round?.choices) ? round.choices : [];
  if (choices.length < MIN_CHOICES || choices.length > MAX_CHOICES) {
    list.push(err('choices.count', `${path}.choices`, `Сонголт ${MIN_CHOICES}–${MAX_CHOICES} байх ёстой.`));
  }
  choices.forEach((choice, i) => {
    if (!hasImage(choice?.image)) list.push(err('choice.image', `${path}.choices[${i}]`, 'Сонголт бүр зурагтай байх ёстой.'));
    checkText(list, `${path}.choices[${i}].alt`, choice?.alt, { required: false });
    if (choice?.label) checkText(list, `${path}.choices[${i}].label`, choice.label);
    if (requireImages && !choice?.alt) {
      list.push(err('choice.alt', `${path}.choices[${i}]`, 'Зургийн alt текст хэрэгтэй.'));
    }
  });
  if (requireOneCorrect) {
    const correct = choices.filter((choice) => choice?.correct === true || choice?.id === round?.answerId);
    if (correct.length !== 1) {
      list.push(err('choices.correct', `${path}.answerId`, 'Зөв хариулт яг нэг байх ёстой.'));
    }
  }
}

function checkScene(list, round, path) {
  const items = Array.isArray(round?.scene?.items) ? round.scene.items : [];
  if (items.length < 2) {
    list.push(err('scene.items', `${path}.scene`, 'Сценд дор хаяж 2 объект хэрэгтэй.'));
  }
  items.forEach((item, i) => {
    ['x', 'y'].forEach((axis) => {
      const value = Number(item?.[axis]);
      if (!Number.isFinite(value) || value < 0 || value > 100) {
        list.push(err('scene.coords', `${path}.scene.items[${i}].${axis}`, 'Координат 0–100 хооронд байх ёстой.'));
      }
    });
    if (!hasImage(item?.image)) list.push(err('scene.image', `${path}.scene.items[${i}]`, 'Объект зурагтай байх ёстой.'));
    if (!String(item?.alt || '').trim()) {
      list.push(err('scene.alt', `${path}.scene.items[${i}]`, 'Объект alt тексттай байх ёстой.'));
    }
  });
  return items;
}

function checkPosition(list, round, path, items) {
  if (round?.positionWord && !isPositionWord(round.positionWord)) {
    list.push(err('position.word', `${path}.positionWord`, `Байрлалын үг: ${POSITION_WORDS.join(', ')}.`));
    return;
  }
  if (!round?.positionWord) return;
  const anchor = itemById(items, round.anchorId);
  const target = itemById(items, round.targetId);
  if (!anchor || !target) {
    list.push(err('position.target', `${path}.targetId`, 'Байрлалын объектууд олдсонгүй.'));
    return;
  }
  if (DEPTH_WORDS.has(round.positionWord)) {
    const az = Number(anchor.z) || 0;
    const bz = Number(target.z) || 0;
    if (Math.abs(bz - az) < 0.01) {
      list.push(err('position.depth', `${path}.positionWord`, 'Ард/урд нь z гүнээр ялгаатай байх ёстой.'));
    }
    if (!rectsOverlap(anchor, target)) {
      list.push(err('position.overlap', `${path}.positionWord`, 'Ард/урд нь дүрсэн дээр давхцах ёстой.'));
    }
    return;
  }
  const computed = computePosition(anchor, target);
  if (computed !== round.positionWord) {
    list.push(
      err('position.mismatch', `${path}.positionWord`, `Координат «${computed}» гэж байна, «${round.positionWord}» гэж бичсэн.`),
    );
  }
}

function checkRounds(list, game) {
  const rounds = Array.isArray(game?.rounds) ? game.rounds : [];
  if (!rounds.length) list.push(err('rounds.empty', 'rounds', 'Дор хаяж нэг үе хэрэгтэй.'));
  if (rounds.length > MAX_ROUNDS) {
    list.push(err('rounds.count', 'rounds', `Үе ${MAX_ROUNDS}-аас ихгүй байх ёстой.`));
  }

  rounds.forEach((round, index) => {
    const path = `rounds[${index}]`;
    const speech = roundSpeech(game?.template, round);
    if (!speech) list.push(err('speech.missing', `${path}.speech`, 'Дуулах текст үүссэнгүй.'));
    else if (wordCount(speech) > 20) list.push(err('speech.long', `${path}.speech`, 'Дуулах текст хэт урт.'));

    switch (game?.template) {
      case 'T1':
      case 'T6': {
        checkChoices(list, round, path);
        break;
      }
      case 'T2': {
        const items = checkScene(list, round, path);
        if (!itemById(items, round?.targetId)) {
          list.push(err('target.missing', `${path}.targetId`, 'Олох объект сонгоогүй.'));
        }
        checkPosition(list, round, path, items);
        break;
      }
      case 'T3': {
        const items = checkScene(list, round, path);
        const pairs = Array.isArray(round?.pairs) ? round.pairs : [];
        if (pairs.length < 2) list.push(err('pairs.count', `${path}.pairs`, 'Дор хаяж 2 хос хэрэгтэй.'));
        pairs.forEach((pair, i) => {
          if (!itemById(items, pair?.leftId) || !itemById(items, pair?.rightId)) {
            list.push(err('pairs.item', `${path}.pairs[${i}]`, 'Хосын объект олдсонгүй.'));
          }
        });
        break;
      }
      case 'T4': {
        const steps = Array.isArray(round?.steps) ? round.steps : [];
        if (steps.length < 2 || steps.length > 5) {
          list.push(err('steps.count', `${path}.steps`, 'Алхам 2–5 байх ёстой.'));
        }
        steps.forEach((step, i) => {
          if (!hasImage(step?.image)) list.push(err('step.image', `${path}.steps[${i}]`, 'Алхам бүр зурагтай байх ёстой.'));
          if (String(step?.label || '').trim()) checkText(list, `${path}.steps[${i}].label`, step.label);
        });
        break;
      }
      case 'T5': {
        const cards = Array.isArray(round?.cards) ? round.cards : [];
        if (cards.length < 4 || cards.length > 8 || cards.length % 2 !== 0) {
          list.push(err('cards.count', `${path}.cards`, 'Хөзөр 4–8, тэгш тоо байх ёстой.'));
        }
        const ids = new Set(cards.map((card) => card?.pairId));
        ids.forEach((id) => {
          const count = cards.filter((card) => card?.pairId === id).length;
          if (count !== 2) list.push(err('cards.pair', `${path}.cards`, 'Хос бүр яг 2 хөзөртэй байх ёстой.'));
        });
        cards.forEach((card, i) => {
          if (!hasImage(card?.image)) list.push(err('card.image', `${path}.cards[${i}]`, 'Хөзөр зурагтай байх ёстой.'));
        });
        break;
      }
      case 'T7': {
        const mode = round?.mode;
        if (!['color', 'scene', 'story'].includes(mode)) {
          list.push(err('creative.mode', `${path}.mode`, 'Бүтээлийн төрөл буруу.'));
        }
        if (mode === 'color' && !hasImage(round?.image)) {
          list.push(err('creative.image', `${path}.image`, 'Будах зураг хэрэгтэй.'));
        }
        if (mode === 'scene' || mode === 'story') {
          const items = checkScene(list, round, path);
          if (mode === 'scene') checkPosition(list, round, path, items);
        }
        break;
      }
      default:
        list.push(err('template.invalid', 'template', 'Загвар T1–T7 байх ёстой.'));
    }
  });

  // Нийтэд хэрэгтэй: дор хаяж нэг дуу (бичлэг эсвэл TTS текст) байх.
  const hasAudio = rounds.some((round) => Boolean(round?.audioId) || Boolean(roundSpeech(game?.template, round)));
  if (!hasAudio) list.push(err('audio.missing', 'rounds', 'Дуу байхгүй.'));
}

export function validateGame(game) {
  const errors = [];
  const warnings = [];

  if (!game || typeof game !== 'object') {
    return { ok: false, errors: [err('game.missing', 'game', 'Тоглоом хоосон.')], warnings };
  }
  if (!GAME_TEMPLATES.includes(game.template)) {
    errors.push(err('template.invalid', 'template', 'Загвар T1–T7 байх ёстой.'));
  }
  const title = String(game.title || '').trim();
  if (!title) errors.push(err('title.missing', 'title', 'Нэр хоосон.'));
  else if (title.length > 60) errors.push(err('title.long', 'title', 'Нэр 60 тэмдэгтээс бага байх ёстой.'));
  else if (LATIN.test(title)) warnings.push(err('title.latin', 'title', 'Нэрэнд латин үсэг байна.'));

  if (!['draft', 'published'].includes(game.status || 'draft')) {
    errors.push(err('status.invalid', 'status', 'Төлөв draft эсвэл published байна.'));
  }

  checkRounds(errors, game);
  return { ok: errors.length === 0, errors, warnings };
}

// Нэг алдааны кодыг шалгах туслах (тест, UI-д).
export function hasError(result, code) {
  return Boolean(result?.errors?.some((e) => e.code === code));
}
