import { describe, expect, test } from 'bun:test';
import {
  BUILTIN_DOCS,
  BUILTIN_GAMES,
  BUILTIN_TEMPLATES,
  builtinDocs,
  builtinGame,
} from '../src/engine/builtin.js';
import { validateGame } from '../src/engine/validate.js';

const IDS = [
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

describe('бэлэн 17 тоглоомын migration', () => {
  test('17 тоглоом, хуучин id-аар', () => {
    expect(BUILTIN_GAMES.map((game) => game.id)).toEqual(IDS);
    expect(BUILTIN_GAMES).toHaveLength(17);
  });

  test('загвар бүр T1–T7, Үе 0-ийн зураглалтай нийцнэ', () => {
    for (const game of BUILTIN_GAMES) {
      expect(BUILTIN_TEMPLATES[game.id]).toBe(game.template);
      expect(['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']).toContain(game.template);
    }
  });

  test('баримт бүр validateGame-д алдаагүй дамжина', () => {
    const failures = [];
    for (const game of BUILTIN_GAMES) {
      expect(game.parts.length).toBeGreaterThan(0);
      for (const doc of game.parts) {
        const result = validateGame(doc);
        if (!result.ok) {
          failures.push(`${doc.id}: ${result.errors.map((error) => `${error.code}@${error.path}`).join(', ')}`);
        }
      }
    }
    expect(failures).toEqual([]);
  });

  test('баримт бүр схемтэй, id нь давхцахгүй', () => {
    const ids = BUILTIN_DOCS.map((doc) => doc.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const doc of BUILTIN_DOCS) {
      expect(doc.schema).toBe(1);
      expect(doc.status).toBe('published');
      expect(doc.teacherId).toBe('builtin');
      expect(doc.rounds).toHaveLength(1);
      expect(doc.id.startsWith('lg_')).toBe(true);
    }
  });

  test('хөдөлгүүрийн үеийн тоо хуучин агуулгатай нийцнэ', () => {
    const parts = Object.fromEntries(BUILTIN_GAMES.map((game) => [game.id, game.parts.length]));
    expect(parts).toMatchObject({
      feelings: 5,
      manners: 2,
      market: 5,
      firstletter: 4,
      pattern: 4,
      soundmatch: 4,
      story: 2,
      memory: 3,
      hidden: 3,
      flashlight: 3,
      differences: 9,
      farm: 1,
      shapes: 1,
      ger: 1,
      coloring: 1,
      scenebuilder: 1,
      storybuilder: 1,
    });
  });

  test('бүх 7 загвар ашиглагдана', () => {
    const used = new Set(BUILTIN_GAMES.map((game) => game.template));
    expect([...used].sort()).toEqual(['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']);
  });

  test('id-аар хайлт ажиллана', () => {
    expect(builtinGame('memory')?.template).toBe('T5');
    expect(builtinGame('байхгүй')).toBeNull();
    expect(builtinDocs('manners')).toHaveLength(2);
    expect(builtinDocs('байхгүй')).toEqual([]);
  });

  test('T1 сонголт бүр зөв хариулт нэгтэй, дүрс + alt-тай', () => {
    for (const doc of BUILTIN_DOCS.filter((item) => item.template === 'T1' || item.template === 'T6')) {
      const round = doc.rounds[0];
      expect(round.choices.length).toBeGreaterThanOrEqual(2);
      expect(round.choices.length).toBeLessThanOrEqual(3);
      expect(round.choices.filter((choice) => choice.correct).length).toBe(1);
      for (const choice of round.choices) {
        expect(Boolean(choice.image)).toBe(true);
        expect(Boolean(choice.alt)).toBe(true);
      }
    }
  });
});
