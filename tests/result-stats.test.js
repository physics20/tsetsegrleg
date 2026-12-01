import { describe, expect, test } from 'bun:test';
import { missedSummary, totalMistakes } from '../src/result-stats.js';

describe('missedSummary', () => {
  test('тоглоомоор бүлэглэж, алдсан үеийг нэгтгэнэ', () => {
    const list = [
      {
        game: 'misheel',
        title: 'Миний сэтгэл',
        correct: 1,
        total: 3,
        mistakes: 2,
        missed: [
          { round: 2, label: 'Мишээл уйлж байна', count: 1 },
          { round: 4, label: 'Найзтайгаа тоглож байна', count: 1 },
        ],
      },
      {
        game: 'misheel',
        title: 'Миний сэтгэл',
        correct: 2,
        total: 3,
        mistakes: 1,
        missed: [{ round: 2, label: 'Мишээл уйлж байна', count: 1 }],
      },
    ];

    const summary = missedSummary(list);
    expect(summary).toHaveLength(1);
    expect(summary[0].title).toBe('Миний сэтгэл');
    expect(summary[0].mistakes).toBe(3);
    expect(summary[0].items).toEqual([
      { round: 2, label: 'Мишээл уйлж байна', count: 2 },
      { round: 4, label: 'Найзтайгаа тоглож байна', count: 1 },
    ]);
  });

  test('хуучин дүнд нийт ба зөвийн зөрүүгээр алдаа бодно', () => {
    const summary = missedSummary([
      { game: 'old', title: 'Хуучин тоглоом', correct: 3, total: 5 },
    ]);
    expect(summary[0].mistakes).toBe(2);
    expect(summary[0].items).toEqual([]);
  });

  test('алдаагүй болон буруу бичлэгийг алгасна', () => {
    expect(
      missedSummary([
        null,
        {},
        { game: 'ok', correct: 4, total: 4, mistakes: 0, missed: [] },
        { game: 'bad', correct: 5, total: 2, mistakes: 0 },
      ]),
    ).toEqual([]);
  });

  test('алдаа ихтэй тоглоом эхэнд, ижил алдаатай үеийг нэгтгэнэ', () => {
    const summary = missedSummary([
      {
        game: 'a',
        title: 'А',
        correct: 1,
        total: 2,
        mistakes: 1,
        missed: [
          { round: 3, label: 'Гурав', count: 1 },
          { round: 1, label: 'Нэг', count: 1 },
        ],
      },
      { game: 'b', title: 'Б', correct: 0, total: 5, mistakes: 5, missed: [] },
      {
        game: 'a',
        title: 'А',
        correct: 0,
        total: 2,
        mistakes: 2,
        missed: [{ round: 1, label: 'Нэг', count: 1 }],
      },
    ]);

    expect(summary.map((g) => g.title)).toEqual(['Б', 'А']);
    expect(summary[1].mistakes).toBe(4);
    expect(summary[1].items[0]).toEqual({ round: 1, label: 'Нэг', count: 2 });
    expect(summary[1].items[1]).toEqual({ round: 3, label: 'Гурав', count: 1 });
  });

  test('нийт алдааны нийлбэр', () => {
    expect(
      totalMistakes([
        { game: 'a', title: 'А', correct: 1, total: 3 },
        { game: 'b', title: 'Б', correct: 2, total: 2, mistakes: 0 },
      ]),
    ).toBe(2);
  });
});
