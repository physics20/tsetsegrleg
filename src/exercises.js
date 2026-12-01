// «Зурагтай асуулт» дасгалын өгөгдлийн хэлбэр.
// Эхний хувилбарт зөвхөн нэг төрөл: асуулт + 2–3 зурагтай хариулт + нэг зөв.
//
//   {
//     id: 'ex…', title: '…', topic: '…', level: 1 | 2,
//     createdAt: ISO, status: 'draft' | 'published',
//     rounds: [{
//       question: '…',      // 8 үгээс богино
//       audioText: '',      // хоосон бол question-ыг уншина
//       imageSrc: '',       // заавал биш дүрс
//       options: [{ imageSrc, label }],  // 2–3, бүр зурагтай
//       correctIndex: 0,    // яг нэг зөв
//     }],                   // 1–8 үе
//   }
//
// Тоглохдоо `exerciseToRounds()` нь одоогийн `src/games/quiz.js` хөдөлгүүрийн
// үеийн хэлбэр рүү хөрвүүлнэ — `src/customquiz.js`-ийн `quizToRounds()` яг ижил
// `{ id, img, alt, correct }` сонголт ба `scene: { img }` дүрс ашигладаг.

import { wordCount } from './engine/prompt.js';

export const MAX_ROUNDS = 8;
export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 3;
export const MIN_PAIRS = 2;
export const MAX_PAIRS = 4;
export const MIN_STEPS = 3;
export const MAX_STEPS = 5;
export const MIN_CARDS = 3;
export const MAX_CARDS = 6;
export const MAX_QUESTION_LENGTH = 80;
export const MAX_AUDIO_LENGTH = 120;
export const MAX_TITLE_LENGTH = 40;
export const MAX_TOPIC_LENGTH = 24;
export const MAX_LABEL_LENGTH = 24;
export const MAX_QUESTION_WORDS = 7; // «8 үгээс богино»
export const LEVELS = [1, 2];
export const EXERCISE_STORE_PREFIX = 'misheel-exercises-v1:';

// Дасгалын төрлүүд. `ready:false` төрөл нь багшийн маягтад «Удахгүй» гэж
// харагдана; хуучин `type`-гүй дасгал автоматаар `pick` болно.
export const EXERCISE_TYPE_META = [
  {
    id: 'pick',
    title: 'Сонгох',
    description: 'Асуулт асуугаад 2–3 зурагтай хариултаас зөвийг сонгуулна.',
    art: '/img/game-differences.jpg',
    ready: true,
  },
  {
    id: 'match',
    title: 'Холбох',
    description: 'Зүүн зургийг баруун талын тохирох зураг руу холбоно.',
    art: '/img/game-farm.jpg',
    ready: true,
  },
  {
    id: 'sequence',
    title: 'Дараалал',
    description: 'Холилдсон зургуудыг зөв дарааллаар эгнүүлнэ.',
    art: '/img/game-ger.jpg',
    ready: true,
  },
  {
    id: 'pairs',
    title: 'Хос олох',
    description: 'Хаалттай картуудаас ижил хосыг олж нээнэ.',
    art: '/img/game-memory.jpg',
    ready: true,
  },
];

export const EXERCISE_TYPE_IDS = EXERCISE_TYPE_META.map((type) => type.id);

export function exerciseTypeMeta(type) {
  return EXERCISE_TYPE_META.find((item) => item.id === type) || EXERCISE_TYPE_META[0];
}

// Нэг миллисекундэд хэд хэдэн дасгал (жишээ нь «Хуулах») үүссэн ч id давхцахгүй.
let idCounter = 0;

export function newExerciseId(now = Date.now()) {
  idCounter = (idCounter + 1) % 1296;
  return `ex${now.toString(36)}${idCounter.toString(36).padStart(2, '0')}`;
}

export function emptyPair() {
  return {
    left: { imageSrc: '', label: '' },
    right: { imageSrc: '', label: '' },
  };
}

export function emptyStep() {
  return { imageSrc: '', label: '' };
}

export function emptyCard() {
  return { imageSrc: '', label: '' };
}

export function emptyRound(type = 'pick') {
  if (type === 'sequence') {
    return {
      question: '',
      audioText: '',
      steps: [emptyStep(), emptyStep(), emptyStep()],
    };
  }
  if (type === 'pairs') {
    return {
      question: '',
      audioText: '',
      cards: [emptyCard(), emptyCard(), emptyCard()],
    };
  }
  if (type === 'match') {
    return {
      question: '',
      audioText: '',
      pairs: [emptyPair(), emptyPair()],
    };
  }
  return {
    question: '',
    audioText: '',
    imageSrc: '',
    options: [
      { imageSrc: '', label: '' },
      { imageSrc: '', label: '' },
    ],
    correctIndex: 0,
  };
}

export function emptyExercise({ id = '', title = '', topic = '', level = 1, type = 'pick' } = {}) {
  return {
    kind: 'exercise',
    id: id || newExerciseId(),
    type: EXERCISE_TYPE_IDS.includes(type) ? type : 'pick',
    title: String(title).trim().slice(0, MAX_TITLE_LENGTH),
    topic: String(topic).trim().slice(0, MAX_TOPIC_LENGTH),
    level: Number(level) === 2 ? 2 : 1,
    createdAt: new Date().toISOString(),
    status: 'draft',
    rounds: [],
  };
}

export function normalizeOption(raw) {
  return {
    imageSrc: String(raw?.imageSrc || ''),
    label: String(raw?.label || '').trim().slice(0, MAX_LABEL_LENGTH),
  };
}

function normalizePair(raw) {
  return {
    left: normalizeOption(raw?.left),
    right: normalizeOption(raw?.right),
  };
}

export function normalizeRound(raw, type = 'pick') {
  const question = String(raw?.question || '').trim().slice(0, MAX_QUESTION_LENGTH);
  const audioText = String(raw?.audioText || '').trim().slice(0, MAX_AUDIO_LENGTH);

  if (type === 'sequence') {
    const steps = (Array.isArray(raw?.steps) ? raw.steps : [])
      .slice(0, MAX_STEPS)
      .map(normalizeOption);
    return { question, audioText, steps };
  }

  if (type === 'pairs') {
    const cards = (Array.isArray(raw?.cards) ? raw.cards : [])
      .slice(0, MAX_CARDS)
      .map(normalizeOption);
    return { question, audioText, cards };
  }

  if (type === 'match') {
    const pairs = (Array.isArray(raw?.pairs) ? raw.pairs : [])
      .slice(0, MAX_PAIRS)
      .map(normalizePair);
    return { question, audioText, pairs };
  }

  const options = (Array.isArray(raw?.options) ? raw.options : [])
    .slice(0, MAX_OPTIONS)
    .map(normalizeOption);
  const index = Number(raw?.correctIndex);
  return {
    question,
    audioText,
    imageSrc: String(raw?.imageSrc || ''),
    options,
    correctIndex:
      Number.isInteger(index) && index >= 0 && index < options.length ? index : 0,
  };
}

// Хадгалсан/гараар бичсэн өгөгдлийг ижил хэлбэрт оруулна (уншихад алдаа гаргахгүй).
export function normalizeExercise(raw) {
  if (!raw || typeof raw !== 'object') return emptyExercise();
  const type = EXERCISE_TYPE_IDS.includes(raw.type) ? raw.type : 'pick';
  const rounds = (Array.isArray(raw.rounds) ? raw.rounds : [])
    .slice(0, MAX_ROUNDS)
    .map((round) => normalizeRound(round, type));
  return {
    kind: 'exercise',
    id: String(raw.id || newExerciseId()),
    // Хуучин дасгалд `type` байхгүй — автоматаар «Сонгох».
    type,
    title: String(raw.title || '').trim().slice(0, MAX_TITLE_LENGTH),
    topic: String(raw.topic || '').trim().slice(0, MAX_TOPIC_LENGTH),
    level: Number(raw.level) === 2 ? 2 : 1,
    createdAt: String(raw.createdAt || new Date().toISOString()),
    status: raw.status === 'published' ? 'published' : 'draft',
    rounds,
  };
}

// Дуугаар унших текст: бичсэн бол түүнийг, хоосон бол асуултыг.
export function audioTextOf(round) {
  const explicit = String(round?.audioText || '').trim();
  if (explicit) return explicit.slice(0, MAX_AUDIO_LENGTH);
  return String(round?.question || '').trim().slice(0, MAX_QUESTION_LENGTH);
}

// `src/games/quiz.js`-ийн `startQuiz(api, { rounds })`-д шууд өгөх үеүүд.
// `quizToRounds()`-тэй ижил: сонголт бүр `{ id, img, alt, correct }`, дүрс нь
// `scene: { img, alt }`. `audio` талбар нь дуугаар унших текстыг тусгана.
function isImageValue(value) {
  const text = String(value || '').trim();
  return Boolean(text) && (text.startsWith('data:image/') || text.startsWith('http') || text.startsWith('/'));
}

// Нийтлэхээс өмнөх автомат шалгалт. Алдаа бүр аль үе, юуг засахыг хэлнэ.
export function validateExercise(exercise) {
  const errors = [];
  const rounds = Array.isArray(exercise?.rounds) ? exercise.rounds : [];
  const meta = exerciseTypeMeta(exercise?.type);
  const type = meta.id;

  if (!meta.ready) {
    errors.push({
      code: 'type.unavailable',
      path: 'type',
      message: `«${meta.title}» төрөл удахгүй нээгдэнэ. Одоогоор «Сонгох» төрлөөр үүсгэнэ үү.`,
    });
  }

  if (!String(exercise?.title || '').trim()) {
    errors.push({ code: 'title.missing', path: 'title', message: 'Дасгалын нэрээ бичнэ үү.' });
  }
  if (!rounds.length) {
    errors.push({ code: 'rounds.empty', path: 'rounds', message: 'Дор хаяж нэг үе нэмнэ үү.' });
  }
  if (rounds.length > MAX_ROUNDS) {
    errors.push({ code: 'rounds.count', path: 'rounds', message: `Үе ${MAX_ROUNDS}-аас ихгүй байх ёстой.` });
  }

  rounds.forEach((round, index) => {
    const number = index + 1;
    const question = String(round?.question || '').trim();
    if (!question) {
      errors.push({
        code: 'question.missing',
        path: `rounds[${index}].question`,
        message: `${number}-р үе: асуултаа бичнэ үү.`,
      });
    } else if (wordCount(question) > MAX_QUESTION_WORDS) {
      errors.push({
        code: 'question.words',
        path: `rounds[${index}].question`,
        message: `${number}-р үе: асуулт 8 үгээс богино байх ёстой (одоо ${wordCount(question)} үг).`,
      });
    }

    if (type === 'pairs') {
      const cards = Array.isArray(round?.cards) ? round.cards : [];
      if (cards.length < MIN_CARDS || cards.length > MAX_CARDS) {
        errors.push({
          code: 'cards.count',
          path: `rounds[${index}].cards`,
          message: `${number}-р үе: карт ${MIN_CARDS}–${MAX_CARDS} байх ёстой (одоо ${cards.length}).`,
        });
      }

      const seen = new Set();
      cards.forEach((card, cardIndex) => {
        const image = String(card?.imageSrc || '');
        if (!isImageValue(image)) {
          errors.push({
            code: 'card.image',
            path: `rounds[${index}].cards[${cardIndex}].imageSrc`,
            message: `${number}-р үе, ${cardIndex + 1}-р карт: зураг сонгоно уу.`,
          });
        }
        if (image) {
          if (seen.has(image)) {
            errors.push({
              code: 'card.duplicate',
              path: `rounds[${index}].cards[${cardIndex}].imageSrc`,
              message: `${number}-р үе: нэг зураг давхцаж байна. Карт бүр өөр зурагтай байх ёстой.`,
            });
          } else seen.add(image);
        }
      });
    } else if (type === 'sequence') {
      const steps = Array.isArray(round?.steps) ? round.steps : [];
      if (steps.length < MIN_STEPS || steps.length > MAX_STEPS) {
        errors.push({
          code: 'steps.count',
          path: `rounds[${index}].steps`,
          message: `${number}-р үе: алхам ${MIN_STEPS}–${MAX_STEPS} байх ёстой (одоо ${steps.length}).`,
        });
      }

      const seen = new Set();
      steps.forEach((step, stepIndex) => {
        const image = String(step?.imageSrc || '');
        if (!isImageValue(image)) {
          errors.push({
            code: 'step.image',
            path: `rounds[${index}].steps[${stepIndex}].imageSrc`,
            message: `${number}-р үе, ${stepIndex + 1}-р алхам: зураг сонгоно уу.`,
          });
        }
        if (image) {
          if (seen.has(image)) {
            errors.push({
              code: 'step.duplicate',
              path: `rounds[${index}].steps[${stepIndex}].imageSrc`,
              message: `${number}-р үе: нэг зураг хоёр алхамд давхцаж байна. Алхам бүр өөр зурагтай байх ёстой.`,
            });
          } else seen.add(image);
        }
      });
    } else if (type === 'match') {
      const pairs = Array.isArray(round?.pairs) ? round.pairs : [];
      if (pairs.length < MIN_PAIRS || pairs.length > MAX_PAIRS) {
        errors.push({
          code: 'pairs.count',
          path: `rounds[${index}].pairs`,
          message: `${number}-р үе: хос ${MIN_PAIRS}–${MAX_PAIRS} байх ёстой (одоо ${pairs.length}).`,
        });
      }

      const lefts = new Map();
      const rights = new Map();
      pairs.forEach((pair, pairIndex) => {
        const left = String(pair?.left?.imageSrc || '');
        const right = String(pair?.right?.imageSrc || '');
        if (!isImageValue(left)) {
          errors.push({
            code: 'pair.left.image',
            path: `rounds[${index}].pairs[${pairIndex}].left.imageSrc`,
            message: `${number}-р үе, ${pairIndex + 1}-р хос: зүүн зураг сонгоно уу.`,
          });
        }
        if (!isImageValue(right)) {
          errors.push({
            code: 'pair.right.image',
            path: `rounds[${index}].pairs[${pairIndex}].right.imageSrc`,
            message: `${number}-р үе, ${pairIndex + 1}-р хос: баруун зураг сонгоно уу.`,
          });
        }
        if (left) {
          if (lefts.has(left)) {
            errors.push({
              code: 'pair.left.duplicate',
              path: `rounds[${index}].pairs[${pairIndex}].left.imageSrc`,
              message: `${number}-р үе: зүүн зураг давхцаж байна (${pairIndex + 1}-р хос). Хос бүрийн зүүн зураг өөр байх ёстой.`,
            });
          } else lefts.set(left, pairIndex);
        }
        if (right) {
          if (rights.has(right)) {
            errors.push({
              code: 'pair.right.duplicate',
              path: `rounds[${index}].pairs[${pairIndex}].right.imageSrc`,
              message: `${number}-р үе: баруун зураг давхцаж байна (${pairIndex + 1}-р хос). Нэг зураг хоёр хосын хариулт болохгүй.`,
            });
          } else rights.set(right, pairIndex);
        }
      });
    } else {
      const options = Array.isArray(round?.options) ? round.options : [];
      if (options.length < MIN_OPTIONS || options.length > MAX_OPTIONS) {
        errors.push({
          code: 'options.count',
          path: `rounds[${index}].options`,
          message: `${number}-р үе: хариулт ${MIN_OPTIONS}–${MAX_OPTIONS} байх ёстой (одоо ${options.length}).`,
        });
      }

      options.forEach((option, optionIndex) => {
        if (!isImageValue(option?.imageSrc)) {
          errors.push({
            code: 'option.image',
            path: `rounds[${index}].options[${optionIndex}].imageSrc`,
            message: `${number}-р үе, ${optionIndex + 1}-р хариулт: зураг сонгоно уу.`,
          });
        }
      });

      const correct = round?.correctIndex;
      if (!Number.isInteger(correct) || correct < 0 || correct >= options.length) {
        errors.push({
          code: 'answer.correct',
          path: `rounds[${index}].correctIndex`,
          message: `${number}-р үе: зөв хариултыг яг нэг сонгоно уу.`,
        });
      }
    }
  });

  return { ok: errors.length === 0, errors };
}

/* ---------------- Локал хадгалалт (үүлэн синк нь дараагийн алхамд) ---------------- */

export function exerciseStoreKey(uid) {
  return `${EXERCISE_STORE_PREFIX}${uid || 'guest'}`;
}

export function readStoredExercises(uid) {
  try {
    if (typeof localStorage === 'undefined') return [];
    const value = JSON.parse(localStorage.getItem(exerciseStoreKey(uid)));
    return Array.isArray(value) ? value.map(normalizeExercise) : [];
  } catch {
    return [];
  }
}

export function writeStoredExercises(uid, list) {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(
      exerciseStoreKey(uid),
      JSON.stringify((Array.isArray(list) ? list : []).slice(0, 60)),
    );
    return true;
  } catch {
    return false;
  }
}

/* ---------------- Жагсаалтын туслахууд ---------------- */

/* ---------------- Локал сангийн багтаамж ---------------- */

// localStorage-ийн нийтлэг хязгаар ~5MB (UTF-16 тул тэмдэгт×2 байт гэж тооцно).
export const STORAGE_BUDGET_BYTES = 5 * 1024 * 1024;
export const STORAGE_WARN_RATIO = 0.6;
export const STORAGE_DANGER_RATIO = 0.8;

export function jsonBytes(value) {
  if (value === null || value === undefined) return 0;
  try {
    const text = JSON.stringify(value);
    return typeof text === 'string' ? text.length * 2 : 0;
  } catch {
    return 0;
  }
}

export function formatMB(bytes) {
  return `${(Number(bytes || 0) / (1024 * 1024)).toFixed(1)} MB`;
}

// Хадгалахаас өмнө багтаамжийг урьдчилан анхааруулна.
export function storageWarning({
  usageBytes = 0,
  pendingBytes = 0,
  budgetBytes = STORAGE_BUDGET_BYTES,
} = {}) {
  const total = Math.max(0, Number(usageBytes) || 0) + Math.max(0, Number(pendingBytes) || 0);
  const ratio = budgetBytes > 0 ? total / budgetBytes : 0;
  if (total > budgetBytes) {
    return {
      level: 'danger',
      ratio,
      total,
      message: `Локал сан бараг дүүрсэн (${formatMB(total)} / ${formatMB(budgetBytes)}). Хадгалалт амжилтгүй болж магадгүй — хуучин дасгал эсвэл том зургаа устгана уу.`,
    };
  }
  if (ratio >= STORAGE_DANGER_RATIO) {
    return {
      level: 'danger',
      ratio,
      total,
      message: `Локал сан ${Math.round(ratio * 100)}% дүүрсэн (${formatMB(total)} / ${formatMB(budgetBytes)}). Дараагийн том зураг багтахгүй байж магадгүй.`,
    };
  }
  if (ratio >= STORAGE_WARN_RATIO) {
    return {
      level: 'warn',
      ratio,
      total,
      message: `Локал сан ${Math.round(ratio * 100)}% дүүрсэн (${formatMB(total)} / ${formatMB(budgetBytes)}). Том зургуудыг цөөлөх нь зүйтэй.`,
    };
  }
  return { level: 'ok', ratio, total, message: '' };
}

/* ---------------- Хүүхдийн тоглолт ---------------- */

export const EXERCISE_GAME_PREFIX = 'exercise:';

export function exerciseGameId(id) {
  return `${EXERCISE_GAME_PREFIX}${String(id || '')}`;
}

// Зөвхөн нийтлэгдсэн дасгал хүүхдэд харагдана (ноорог нуугдана).
export function publishedExercises(list) {
  return (Array.isArray(list) ? list : []).filter(
    (item) => item && item.kind === 'exercise' && item.status === 'published',
  );
}

// `GAMES`-д бүртгэх тоглоомын тодорхойлолт — `startQuiz`-ийн үеүүдтэй.
export function exerciseToGame(exercise) {
  const type = exercise?.type || 'pick';
  const rounds = type === 'pick' ? exerciseToRounds(exercise) : [];
  if (type === 'pick' && !rounds.length) return null;
  const source = Array.isArray(exercise?.rounds) ? exercise.rounds : [];
  const cover =
    source.find((round) => round?.imageSrc)?.imageSrc ||
    source.flatMap((round) => round?.options || []).find((option) => option?.imageSrc)?.imageSrc ||
    source.flatMap((round) => round?.pairs || []).find((pair) => pair?.left?.imageSrc)?.left
      ?.imageSrc ||
    source.flatMap((round) => round?.cards || []).find((card) => card?.imageSrc)?.imageSrc ||
    '';
  return {
    id: exerciseGameId(exercise?.id),
    type,
    title: String(exercise?.title || 'Багшийн дасгал').slice(0, MAX_TITLE_LENGTH),
    meta: `Багшийн дасгал · ${source.length} үе`,
    emoji: '🧩',
    art: String(cover || ''),
    rounds,
  };
}

export function sortExercises(list) {
  return [...(Array.isArray(list) ? list : [])].sort((a, b) =>
    String(b.createdAt || '').localeCompare(String(a.createdAt || '')),
  );
}

export function upsertExercise(list, exercise) {
  const items = Array.isArray(list) ? list : [];
  const index = items.findIndex((item) => item.id === exercise.id);
  if (index < 0) return [exercise, ...items];
  return items.map((item, i) => (i === index ? exercise : item));
}

export function removeStoredExercise(list, id) {
  return (Array.isArray(list) ? list : []).filter((item) => item.id !== id);
}

export function duplicateExercise(exercise, now = Date.now()) {
  const base = normalizeExercise(exercise);
  return {
    ...base,
    id: newExerciseId(now),
    title: `${base.title || 'Дасгал'} (хуулбар)`.slice(0, MAX_TITLE_LENGTH),
    status: 'draft',
    createdAt: new Date(now).toISOString(),
  };
}

// «Холбох» төрлийн үеүүд — хүүхдийн `match.js` хөдөлгүүрт.
export function matchToRounds(exercise) {
  const base = normalizeExercise({ ...exercise, type: 'match' });
  const tag = String(base.title || '').slice(0, MAX_TITLE_LENGTH);
  return base.rounds
    .map((round, index) => ({
      id: `m${index}`,
      tag,
      prompt: String(round.question || '').slice(0, MAX_QUESTION_LENGTH),
      audio: audioTextOf(round),
      pairs: round.pairs,
    }))
    .filter(
      (round) =>
        round.prompt &&
        round.pairs.filter((pair) => pair.left.imageSrc && pair.right.imageSrc).length >=
          MIN_PAIRS,
    );
}

// «Дараалал» төрлийн үеүүд — хүүхдийн `sequence.js` хөдөлгүүрт.
export function sequenceToRounds(exercise) {
  const base = normalizeExercise({ ...exercise, type: 'sequence' });
  const tag = String(base.title || '').slice(0, MAX_TITLE_LENGTH);
  return base.rounds
    .map((round, index) => ({
      id: `s${index}`,
      tag,
      prompt: String(round.question || '').slice(0, MAX_QUESTION_LENGTH),
      audio: audioTextOf(round),
      // Хүүхдэд харуулахдаа холино; хөдөлгүүр зөв дарааллыг хадгална.
      steps: round.steps,
    }))
    .filter(
      (round) =>
        round.prompt &&
        round.steps.filter((step) => step.imageSrc).length >= MIN_STEPS,
    );
}

// «Хос олох» төрлийн үеүүд — хүүхдийн `pairs.js` хөдөлгүүрт.
export function pairsToRounds(exercise) {
  const base = normalizeExercise({ ...exercise, type: 'pairs' });
  const tag = String(base.title || '').slice(0, MAX_TITLE_LENGTH);
  return base.rounds
    .map((round, index) => ({
      id: `p${index}`,
      tag,
      prompt: String(round.question || '').slice(0, MAX_QUESTION_LENGTH),
      audio: audioTextOf(round),
      cards: round.cards,
    }))
    .filter(
      (round) =>
        round.cards.filter((card) => card.imageSrc).length >= MIN_CARDS,
    );
}

export function exerciseToRounds(exercise) {
  const source = Array.isArray(exercise?.rounds) ? exercise.rounds : [];
  const tag = String(exercise?.title || '').slice(0, MAX_TITLE_LENGTH);

  return source
    .map((round, index) => {
      const prompt = String(round?.question || '').trim().slice(0, MAX_QUESTION_LENGTH);
      const correct = Number(round?.correctIndex);
      const options = Array.isArray(round?.options)
        ? round.options.slice(0, MAX_OPTIONS)
        : [];

      // `games/quiz.js` нь `round.answers` уншдаг — quiz-format.js-тэй нэг талбар.
      const answers = options
        .map((option, optionIndex) => ({
          id: `c${optionIndex}`,
          img: String(option?.imageSrc || ''),
          alt: String(option?.label || ''),
          // `games/quiz.js` хариултын доор `a.label`-ыг харуулдаг.
          label: String(option?.label || '').trim().slice(0, 24),
          correct: optionIndex === correct,
        }))
        .filter((answer) => answer.img);

      return {
        id: `q${index}`,
        tag,
        prompt,
        audio: audioTextOf(round),
        scene: round?.imageSrc ? { img: String(round.imageSrc), alt: '' } : undefined,
        answers,
        success: 'Зөв! Сайн байна.',
        retry: 'Дахин оролдоод үз.',
      };
    })
    .filter(
      (round) =>
        round.prompt && round.answers.length >= MIN_OPTIONS && round.answers.some((c) => c.correct),
    );
}
