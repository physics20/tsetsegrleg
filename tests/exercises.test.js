import { describe, expect, test } from 'bun:test';
import {
  LEVELS,
  MAX_OPTIONS,
  MAX_PAIRS,
  MAX_QUESTION_WORDS,
  MAX_ROUNDS,
  audioTextOf,
  duplicateExercise,
  emptyExercise,
  emptyRound,
  exerciseGameId,
  exerciseStoreKey,
  exerciseToGame,
  exerciseToRounds,
  jsonBytes,
  matchToRounds,
  normalizeExercise,
  normalizeRound,
  publishedExercises,
  removeStoredExercise,
  sortExercises,
  storageWarning,
  upsertExercise,
  validateExercise,
} from '../src/exercises.js';

const img = (name) => `data:image/jpeg;base64,${name}`;

function round(overrides = {}) {
  return {
    question: 'Энэ ямар амьтан бэ?',
    audioText: '',
    imageSrc: '',
    options: [
      { imageSrc: img('rabbit'), label: 'Туулай' },
      { imageSrc: img('bear'), label: 'Бамбарууш' },
    ],
    correctIndex: 0,
    ...overrides,
  };
}

describe('exercise shape', () => {
  test('emptyExercise нь ноорог, level 1, хоосон үе', () => {
    const exercise = emptyExercise({ title: '  Амьтад  ', topic: 'Байгаль', level: 2 });
    expect(exercise.id.startsWith('ex')).toBe(true);
    expect(exercise.title).toBe('Амьтад');
    expect(exercise.topic).toBe('Байгаль');
    expect(exercise.level).toBe(2);
    expect(exercise.status).toBe('draft');
    expect(exercise.rounds).toEqual([]);
    expect(Number.isNaN(Date.parse(exercise.createdAt))).toBe(false);
  });

  test('emptyRound 2 сонголттой', () => {
    const item = emptyRound();
    expect(item.options).toHaveLength(2);
    expect(item.correctIndex).toBe(0);
    expect(LEVELS).toEqual([1, 2]);
  });

  test('normalizeExercise хязгаарыг баримтална', () => {
    const raw = {
      id: 'ex1',
      title: 'x'.repeat(60),
      topic: 'y'.repeat(40),
      level: 7,
      createdAt: '2026-01-01T00:00:00.000Z',
      status: 'weird',
      rounds: Array.from({ length: 12 }, () => round()),
    };
    const exercise = normalizeExercise(raw);
    expect(exercise.id).toBe('ex1');
    expect(exercise.title).toHaveLength(40);
    expect(exercise.topic).toHaveLength(24);
    expect(exercise.level).toBe(1);
    expect(exercise.status).toBe('draft');
    expect(exercise.createdAt).toBe('2026-01-01T00:00:00.000Z');
    expect(exercise.rounds).toHaveLength(MAX_ROUNDS);
  });

  test('type байхгүй хуучин дасгал автоматаар pick болно', () => {
    expect(normalizeExercise({ id: 'old' }).type).toBe('pick');
    expect(normalizeExercise({ id: 'bad', type: 'nope' }).type).toBe('pick');
    expect(normalizeExercise({ id: 'seq', type: 'sequence' }).type).toBe('sequence');
    expect(emptyExercise({ type: 'pairs' }).type).toBe('pairs');
  });

  test('normalizeRound сонголт 3-аас ихгүй, correctIndex дотор нь', () => {
    const item = normalizeRound(
      round({
        options: [
          { imageSrc: img('a'), label: 'А' },
          { imageSrc: img('b'), label: 'Б' },
          { imageSrc: img('c'), label: 'В' },
          { imageSrc: img('d'), label: 'Г' },
        ],
        correctIndex: 9,
      }),
    );
    expect(item.options).toHaveLength(MAX_OPTIONS);
    expect(item.correctIndex).toBe(0);
  });

  test('published төлөв хадгалагдана', () => {
    expect(normalizeExercise({ status: 'published' }).status).toBe('published');
  });

  test('audioText хоосон бол асуултыг уншина', () => {
    expect(audioTextOf(round({ audioText: '  ' }))).toBe('Энэ ямар амьтан бэ?');
    expect(audioTextOf(round({ audioText: 'Амьтныг сонс.' }))).toBe('Амьтныг сонс.');
  });

  test('match үе нь 2 хос, pick хэвээр 2 сонголттой', () => {
    const match = emptyRound('match');
    expect(match.pairs).toHaveLength(2);
    expect(match.pairs[0]).toEqual({
      left: { imageSrc: '', label: '' },
      right: { imageSrc: '', label: '' },
    });
    expect(emptyRound().options).toHaveLength(2);
  });

  test('normalizeExercise match хосыг 4-өөр хязгаарлана', () => {
    const exercise = normalizeExercise({
      type: 'match',
      rounds: [matchRound({ pairs: Array.from({ length: 5 }, () => pair()) })],
    });
    expect(exercise.type).toBe('match');
    expect(exercise.rounds[0].pairs).toHaveLength(MAX_PAIRS);
  });

  test('matchToRounds заавар, аудио, хосуудыг буцаана', () => {
    const rounds = matchToRounds({ ...validMatch(), title: 'Холбоо' });
    expect(rounds).toHaveLength(1);
    expect(rounds[0].prompt).toBe('Амьтныг хоолоор нь холбоё');
    expect(rounds[0].audio).toBe('Амьтныг хоолоор нь холбоё');
    expect(rounds[0].pairs).toHaveLength(2);
    expect(rounds[0].pairs[0].left.imageSrc).toBe(img('rabbit'));
  });
});

function validExercise(overrides = {}) {
  return {
    ...emptyExercise({ title: 'Ойн амьтад' }),
    rounds: [round()],
    ...overrides,
  };
}

function pair(overrides = {}) {
  return {
    left: { imageSrc: img('rabbit'), label: 'Туулай' },
    right: { imageSrc: img('carrot'), label: 'Лууван' },
    ...overrides,
  };
}

function matchRound(overrides = {}) {
  return {
    question: 'Амьтныг хоолоор нь холбоё',
    audioText: '',
    pairs: [
      pair(),
      {
        left: { imageSrc: img('bear'), label: 'Бамбарууш' },
        right: { imageSrc: img('honey'), label: 'Бал' },
      },
    ],
    ...overrides,
  };
}

function validMatch(overrides = {}) {
  return {
    ...emptyExercise({ title: 'Холбоо', type: 'match' }),
    rounds: [matchRound()],
    ...overrides,
  };
}

describe('validateExercise (нийтлэхээс өмнөх шалгалт)', () => {
  test('бүрэн дасгал алдаагүй', () => {
    expect(validateExercise(validExercise())).toEqual({ ok: true, errors: [] });
    expect(validateExercise(validMatch())).toEqual({ ok: true, errors: [] });
  });

  test('match: 2–4 хос, зураг, давхцал шалгана', () => {
    const tooFew = validateExercise(validMatch({ rounds: [matchRound({ pairs: [pair()] })] }));
    expect(tooFew.errors.map((error) => error.code)).toContain('pairs.count');

    const noRight = validateExercise(
      validMatch({
        rounds: [matchRound({ pairs: [pair({ right: { imageSrc: '', label: '' } }), pair({ left: { imageSrc: img('bear'), label: 'Б' }, right: { imageSrc: img('honey'), label: 'Бал' } })] })],
      }),
    );
    expect(noRight.errors.map((error) => error.code)).toContain('pair.right.image');

    const dupLeft = validateExercise(
      validMatch({
        rounds: [matchRound({ pairs: [pair(), pair({ right: { imageSrc: img('honey'), label: 'Бал' } })] })],
      }),
    );
    expect(dupLeft.errors.map((error) => error.code)).toContain('pair.left.duplicate');

    const dupRight = validateExercise(
      validMatch({
        rounds: [matchRound({ pairs: [pair(), pair({ left: { imageSrc: img('bear'), label: 'Б' } })] })],
      }),
    );
    expect(dupRight.errors.map((error) => error.code)).toContain('pair.right.duplicate');
  });

  test('match дасгал тоглоом болно', () => {
    const game = exerciseToGame(validMatch({ id: 'm1' }));
    expect(game.type).toBe('match');
    expect(game.id).toBe('exercise:m1');
    expect(game.rounds).toEqual([]);
  });

  test('нэр хоосон', () => {
    const result = validateExercise(validExercise({ title: '  ' }));
    expect(result.ok).toBe(false);
    expect(result.errors.map((error) => error.code)).toContain('title.missing');
  });

  test('үе байхгүй', () => {
    const result = validateExercise(validExercise({ rounds: [] }));
    expect(result.errors.map((error) => error.code)).toContain('rounds.empty');
  });

  test('асуулт хоосон', () => {
    const result = validateExercise(
      validExercise({ rounds: [round({ question: '   ' })] }),
    );
    expect(result.errors[0].code).toBe('question.missing');
    expect(result.errors[0].message).toContain('1-р үе');
  });

  test('8 үг хэтэрнэ, 7 үг зөв', () => {
    const eight = 'нэг хоёр гурав дөрөв тав зургаа долоо найм';
    const seven = 'нэг хоёр гурав дөрөв тав зургаа долоо';
    expect(MAX_QUESTION_WORDS).toBe(7);
    expect(validateExercise(validExercise({ rounds: [round({ question: eight })] })).ok).toBe(false);
    expect(validateExercise(validExercise({ rounds: [round({ question: seven })] })).ok).toBe(true);
  });

  test('хариулт 1 эсвэл 4 байвал алдаа', () => {
    const one = round({ options: [{ imageSrc: img('a'), label: 'А' }], correctIndex: 0 });
    const four = round({
      options: [img('a'), img('b'), img('c'), img('d')].map((src, i) => ({ imageSrc: src, label: String(i) })),
      correctIndex: 0,
    });
    expect(validateExercise(validExercise({ rounds: [one] })).errors.map((e) => e.code)).toContain('options.count');
    expect(validateExercise(validExercise({ rounds: [four] })).errors.map((e) => e.code)).toContain('options.count');
  });

  test('зураггүй хариултыг зааж өгнө', () => {
    const bad = round({
      options: [
        { imageSrc: img('a'), label: 'А' },
        { imageSrc: '', label: 'Б' },
      ],
    });
    const result = validateExercise(validExercise({ rounds: [bad] }));
    expect(result.errors.map((error) => error.code)).toContain('option.image');
    expect(result.errors.find((error) => error.code === 'option.image').message).toContain('2-р хариулт');
  });

  test('зөв хариулт сонгоогүй/буруу индекс', () => {
    expect(
      validateExercise(validExercise({ rounds: [round({ correctIndex: 5 })] })).errors.map((e) => e.code),
    ).toContain('answer.correct');
    expect(
      validateExercise(validExercise({ rounds: [round({ correctIndex: -1 })] })).errors.map((e) => e.code),
    ).toContain('answer.correct');
  });

  test('2-р үений алдаа 2-р үе гэж хэлнэ', () => {
    const result = validateExercise(
      validExercise({ rounds: [round(), round({ question: '' })] }),
    );
    expect(result.errors.find((error) => error.code === 'question.missing').message).toContain('2-р үе');
  });

  test('локал хадгалалтын түлхүүр', () => {
    expect(exerciseStoreKey('abc')).toBe('misheel-exercises-v1:abc');
    expect(exerciseStoreKey('')).toBe('misheel-exercises-v1:guest');
  });
});

describe('жагсаалтын туслахууд', () => {
  const one = normalizeExercise({ id: 'a', title: 'Нэг', createdAt: '2026-01-01T00:00:00.000Z' });
  const two = normalizeExercise({ id: 'b', title: 'Хоёр', createdAt: '2026-02-01T00:00:00.000Z' });

  test('normalizeExercise kind-ийг тэмдэглэнэ', () => {
    expect(one.kind).toBe('exercise');
  });

  test('upsert шинээр эхэнд нэмнэ, байгааг солино', () => {
    const added = upsertExercise([one], two);
    expect(added.map((item) => item.id)).toEqual(['b', 'a']);
    const replaced = upsertExercise(added, { ...one, title: 'Нэг (шинэ)' });
    expect(replaced).toHaveLength(2);
    expect(replaced.find((item) => item.id === 'a').title).toBe('Нэг (шинэ)');
  });

  test('remove id-аар хасна', () => {
    expect(removeStoredExercise([one, two], 'a').map((item) => item.id)).toEqual(['b']);
  });

  test('хуулах нь шинэ id, ноорог, ижил үе', () => {
    const source = normalizeExercise({ id: 'a', title: 'Ойн амьтад', status: 'published', rounds: [round()] });
    const copy = duplicateExercise(source, 1700000000000);
    expect(copy.id).not.toBe(source.id);
    expect(copy.title).toBe('Ойн амьтад (хуулбар)');
    expect(copy.status).toBe('draft');
    expect(copy.rounds).toHaveLength(1);
  });

  test('createdAt-аар буурах дараалал', () => {
    expect(sortExercises([one, two]).map((item) => item.id)).toEqual(['b', 'a']);
  });
});

describe('локал сангийн урьдчилсан анхааруулга', () => {
  const MB = 1024 * 1024;

  test('jsonBytes тэмдэгт×2 байт тооцно', () => {
    expect(jsonBytes({ a: 'bc' })).toBe(20);
    expect(jsonBytes(undefined)).toBe(0);
  });

  test('60%-аас доош чимээгүй', () => {
    expect(storageWarning({ usageBytes: 1 * MB }).level).toBe('ok');
    expect(storageWarning({ usageBytes: 1 * MB }).message).toBe('');
  });

  test('60%-д анхааруулж, 80%-д аюултай гэж хэлнэ', () => {
    const warn = storageWarning({ usageBytes: 3.2 * MB });
    expect(warn.level).toBe('warn');
    expect(warn.message).toContain('64%');
    expect(warn.message).toContain('Том зургуудыг');

    const danger = storageWarning({ usageBytes: 4.2 * MB });
    expect(danger.level).toBe('danger');
    expect(danger.message).toContain('84%');
  });

  test('багтаамж хэтэрвэл хадгалалт амжилтгүй болж магадгүй гэж хэлнэ', () => {
    const full = storageWarning({ usageBytes: 5.2 * MB });
    expect(full.level).toBe('danger');
    expect(full.message).toContain('амжилтгүй');
  });

  test('хадгалаагүй шинэ зураг (pending) нийлж тооцогдоно', () => {
    const before = storageWarning({ usageBytes: 2.6 * MB });
    const withDraft = storageWarning({ usageBytes: 2.6 * MB, pendingBytes: 0.8 * MB });
    expect(before.level).toBe('ok');
    expect(withDraft.level).toBe('warn');
  });
});

describe('хүүхдийн «Даалгавар» руу гаргах', () => {
  test('зөвхөн нийтлэгдсэн дасгал, зөвхөн kind exercise', () => {
    const draft = normalizeExercise({ ...validExercise({ rounds: [round()] }), id: 'd', status: 'draft' });
    const published = normalizeExercise({ ...validExercise({ rounds: [round()] }), id: 'p', status: 'published' });
    const quiz = { id: 'q', kind: 'quiz', status: 'published' };
    expect(publishedExercises([draft, published, quiz, null]).map((e) => e.id)).toEqual(['p']);
  });

  test('тоглоомын id үүсгэж, үеүүдийг бэлдэнэ', () => {
    const game = exerciseToGame(validExercise({ id: 'abc', rounds: [round()] }));
    expect(game.id).toBe('exercise:abc');
    expect(exerciseGameId('abc')).toBe('exercise:abc');
    expect(game.title).toBe('Ойн амьтад');
    expect(game.meta).toBe('Багшийн дасгал · 1 үе');
    expect(game.type).toBe('pick');
    expect(game.rounds).toHaveLength(1);
    expect(game.rounds[0].answers).toHaveLength(2);
  });

  test('бүрэн бус дасгал тоглоом болохгүй', () => {
    expect(exerciseToGame({ id: 'x', title: 'Хоосон', rounds: [] })).toBeNull();
    expect(
      exerciseToGame({ id: 'y', title: 'Асуултгүй', rounds: [round({ question: '' })] }),
    ).toBeNull();
  });
});

describe('exerciseToRounds (quiz хөдөлгүүртэй нийцэх)', () => {
  test('сонголт нь { id, img, alt, correct } хэлбэртэй', () => {
    const rounds = exerciseToRounds({ title: 'Амьтад', rounds: [round()] });
    expect(rounds).toHaveLength(1);
    const [first] = rounds;
    expect(first.id).toBe('q0');
    expect(first.tag).toBe('Амьтад');
    expect(first.prompt).toBe('Энэ ямар амьтан бэ?');
    expect(first.audio).toBe('Энэ ямар амьтан бэ?');
    expect(first.success).toBe('Зөв! Сайн байна.');
    expect(first.retry).toBe('Дахин оролдоод үз.');
    expect(first.answers).toEqual([
      { id: 'c0', img: img('rabbit'), alt: 'Туулай', label: 'Туулай', correct: true },
      { id: 'c1', img: img('bear'), alt: 'Бамбарууш', label: 'Бамбарууш', correct: false },
    ]);
    expect(first.answers.filter((choice) => choice.correct)).toHaveLength(1);
    expect(first.choices).toBeUndefined();
  });

  test('хариултын нэр `label`-д хүрч, хөдөлгүүр харуулна', () => {
    const answers = exerciseToRounds({ title: 'Амьтад', rounds: [round()] })[0].answers;
    expect(answers.map((answer) => answer.label)).toEqual(['Туулай', 'Бамбарууш']);
    expect(answers.every((answer) => typeof answer.label === 'string' && answer.label)).toBe(true);
  });

  test('зурагтай асуулт scene.img болно', () => {
    const rounds = exerciseToRounds({
      title: 'Амьтад',
      rounds: [round({ imageSrc: img('scene') })],
    });
    expect(rounds[0].scene).toEqual({ img: img('scene'), alt: '' });
  });

  test('зурагтай асуултгүй бол scene байхгүй', () => {
    expect(exerciseToRounds({ rounds: [round()] })[0].scene).toBeUndefined();
  });

  test('дууны текст тусдаа өгвөл түүнийг ашиглана', () => {
    const rounds = exerciseToRounds({ rounds: [round({ audioText: 'Сонсоод сонго.' })] });
    expect(rounds[0].audio).toBe('Сонсоод сонго.');
    expect(rounds[0].prompt).toBe('Энэ ямар амьтан бэ?');
  });

  test('буруу үе (зураггүй/асуултгүй) тоглох жагсаалтад орохгүй', () => {
    const rounds = exerciseToRounds({
      rounds: [
        round({ question: '' }),
        round({ options: [{ imageSrc: img('a'), label: 'А' }] }),
        round({ options: [{ imageSrc: img('a'), label: 'А' }, { imageSrc: '', label: 'Б' }] }),
        round(),
      ],
    });
    expect(rounds).toHaveLength(1);
    expect(rounds[0].prompt).toBe('Энэ ямар амьтан бэ?');
  });

  test('8 үе хүртэл хөрвүүлнэ', () => {
    const rounds = exerciseToRounds({
      rounds: Array.from({ length: 8 }, (_, i) => round({ question: `Асуулт ${i + 1}?` })),
    });
    expect(rounds).toHaveLength(8);
    expect(rounds[7].id).toBe('q7');
  });
});
