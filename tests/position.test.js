import { describe, expect, test } from 'bun:test';
import {
  computePosition,
  describePosition,
  genitive,
  isPositionWord,
  rectsOverlap,
} from '../src/engine/position.js';

describe('genitive', () => {
  test('эгшгээр төгссөн үг', () => {
    expect(genitive('ширээ')).toBe('ширээний');
  });
  test('урд эгшгийн дагавар', () => {
    expect(genitive('гэр')).toBe('гэрийн');
    expect(genitive('бөмбөг')).toBe('бөмбөгийн');
  });
  test('ард эгшгийн дагавар', () => {
    expect(genitive('ном')).toBe('номын');
  });
  test('хоосон', () => {
    expect(genitive('')).toBe('');
  });
});

describe('computePosition', () => {
  const table = { x: 50, y: 50, w: 30, h: 20 };
  test('дээр', () => {
    expect(computePosition(table, { x: 50, y: 30, w: 10, h: 6 })).toBe('дээр');
  });
  test('доор', () => {
    expect(computePosition(table, { x: 50, y: 70, w: 10, h: 6 })).toBe('доор');
  });
  test('зүүн / баруун', () => {
    expect(computePosition(table, { x: 20, y: 50 })).toBe('зүүн');
    expect(computePosition(table, { x: 80, y: 50 })).toBe('баруун');
  });
  test('z гүнээр ард/урд', () => {
    expect(computePosition(table, { x: 50, y: 50, z: 1 })).toBe('урд');
    expect(computePosition(table, { x: 50, y: 50, z: -1 })).toBe('ард');
  });
  test('аль нэг объект дутуу', () => {
    expect(computePosition(null, { x: 1, y: 1 })).toBe('');
  });
});

describe('rectsOverlap', () => {
  test('давхцал', () => {
    expect(rectsOverlap({ x: 50, y: 50 }, { x: 52, y: 52 })).toBe(true);
  });
  test('хол', () => {
    expect(rectsOverlap({ x: 10, y: 10 }, { x: 90, y: 90 })).toBe(false);
  });
});

describe('describePosition', () => {
  test('бүтэн өгүүлбэр', () => {
    expect(describePosition({ label: 'ширээ' }, { label: 'Бөмбөг' }, 'дээр')).toBe(
      'Бөмбөг ширээний дээр байна',
    );
  });
  test('үгний жагсаалт', () => {
    expect(isPositionWord('хажууд')).toBe(true);
    expect(isPositionWord('дотор')).toBe(false);
  });
});
