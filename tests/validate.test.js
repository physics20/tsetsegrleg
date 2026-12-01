import { describe, expect, test } from 'bun:test';
import { hasError, validateGame } from '../src/engine/validate.js';

const img = (id) => `a_${String(id).padEnd(12, '0')}`;

function t1(overrides = {}) {
  return {
    template: 'T1',
    title: 'Мэдрэмж',
    status: 'draft',
    rounds: [
      {
        kind: 'pick',
        speech: 'Баяртай байна уу?',
        choices: [
          { id: 'a', label: 'Баяртай', alt: 'Инээмсэглэсэн хүүхэд', image: img('a'), correct: true },
          { id: 'b', label: 'Гунигтай', alt: 'Гунигтай хүүхэд', image: img('b') },
        ],
        answerId: 'a',
      },
    ],
    ...overrides,
  };
}

function sceneRound(overrides = {}) {
  return {
    kind: 'find',
    scene: {
      items: [
        { id: 'table', label: 'ширээ', alt: 'Модон ширээ', image: img('table'), x: 50, y: 50 },
        { id: 'ball', label: 'Бөмбөг', alt: 'Улаан бөмбөг', image: img('ball'), x: 50, y: 30 },
      ],
    },
    targetId: 'ball',
    anchorId: 'table',
    positionWord: 'дээр',
    ...overrides,
  };
}

describe('validateGame T1', () => {
  test('хүчинтэй тоглоом', () => {
    const result = validateGame(t1());
    expect(result.errors).toEqual([]);
    expect(result.ok).toBe(true);
  });

  test('хоёр зөв хариулт', () => {
    const game = t1();
    game.rounds[0].choices[1].correct = true;
    expect(hasError(validateGame(game), 'choices.correct')).toBe(true);
  });

  test('4 сонголт хэтэрнэ', () => {
    const game = t1();
    game.rounds[0].choices.push(
      { id: 'c', label: 'Ууртай', alt: 'Ууртай хүүхэд', image: img('c') },
      { id: 'd', label: 'Айсан', alt: 'Айсан хүүхэд', image: img('d') },
    );
    expect(hasError(validateGame(game), 'choices.count')).toBe(true);
  });

  test('alt дутуу', () => {
    const game = t1();
    delete game.rounds[0].choices[0].alt;
    expect(hasError(validateGame(game), 'choice.alt')).toBe(true);
  });

  test('зураггүй сонголт', () => {
    const game = t1();
    game.rounds[0].choices[0].image = '';
    expect(hasError(validateGame(game), 'choice.image')).toBe(true);
  });

  test('хэт олон үг', () => {
    const game = t1();
    game.rounds[0].choices[0].label = 'нэг хоёр гурав дөрөв тав зургаа долоо найм ес';
    expect(hasError(validateGame(game), 'text.words')).toBe(true);
  });

  test('3 үе хэтэрнэ', () => {
    const game = t1();
    game.rounds = [game.rounds[0], game.rounds[0], game.rounds[0]];
    expect(hasError(validateGame(game), 'rounds.count')).toBe(true);
  });

  test('нэр хоосон', () => {
    expect(hasError(validateGame(t1({ title: '' })), 'title.missing')).toBe(true);
  });

  test('public/ доторх root-relative зураг хүчинтэй', () => {
    const game = t1();
    game.rounds[0].choices[0].image = '/img/art/rabbit.jpg';
    expect(validateGame(game).ok).toBe(true);
  });
});

describe('validateGame T2 position', () => {
  test('координаттай нийцсэн', () => {
    const result = validateGame({ template: 'T2', title: 'Байрлал', rounds: [sceneRound()] });
    expect(result.errors).toEqual([]);
  });

  test('үг ба координат зөрсөн', () => {
    const round = sceneRound({
      scene: {
        items: [
          { id: 'table', label: 'ширээ', alt: 'Модон ширээ', image: img('table'), x: 50, y: 50 },
          { id: 'ball', label: 'Бөмбөг', alt: 'Улаан бөмбөг', image: img('ball'), x: 50, y: 80 },
        ],
      },
    });
    expect(hasError(validateGame({ template: 'T2', title: 'Байрлал', rounds: [round] }), 'position.mismatch')).toBe(true);
  });

  test('ард нь z-гүй', () => {
    const round = sceneRound({ positionWord: 'ард' });
    expect(hasError(validateGame({ template: 'T2', title: 'Байрлал', rounds: [round] }), 'position.depth')).toBe(true);
  });

  test('олох объект дутуу', () => {
    const round = sceneRound({ targetId: 'cat' });
    expect(hasError(validateGame({ template: 'T2', title: 'Байрлал', rounds: [round] }), 'target.missing')).toBe(true);
  });
});

describe('validateGame general', () => {
  test('загвар буруу', () => {
    expect(hasError(validateGame(t1({ template: 'T9' })), 'template.invalid')).toBe(true);
  });

  test('дуу байхгүй', () => {
    const game = t1();
    game.rounds[0].speech = '';
    delete game.rounds[0].choices;
    expect(hasError(validateGame(game), 'speech.missing')).toBe(true);
  });

  test('T5 хос тоо шалгана', () => {
    const game = {
      template: 'T5',
      title: 'Хос мод',
      rounds: [{ kind: 'pairs', cards: [{ pairId: 'p', image: img('p') }, { pairId: 'q', image: img('q') }] }],
    };
    expect(hasError(validateGame(game), 'cards.count')).toBe(true);
  });

  test('T7 будах зураггүй', () => {
    const game = { template: 'T7', title: 'Будах', rounds: [{ kind: 'creative', mode: 'color', image: '' }] };
    expect(hasError(validateGame(game), 'creative.image')).toBe(true);
  });
});
