import { describe, expect, test } from 'bun:test';
import { gameSpeech, INSTRUCTIONS, instructionFor, roundSpeech, wordCount } from '../src/engine/prompt.js';

describe('roundSpeech', () => {
  test('бичсэн текст давамгайлна', () => {
    expect(roundSpeech('T1', { speech: 'Баяртай байна уу?' })).toBe('Баяртай байна уу?');
  });
  test('T1 зөв хариултаас текст үүснэ', () => {
    const round = {
      choices: [
        { id: 'a', label: 'Баяртай', alt: 'Инээмсэглэсэн хүүхэд' },
        { id: 'b', label: 'Гунигтай', alt: 'Гунигтай хүүхэд' },
      ],
      answerId: 'a',
    };
    expect(roundSpeech('T1', round)).toBe('Баяртай');
  });
  test('T2 олох текст', () => {
    const round = {
      targetId: 'ball',
      scene: { items: [{ id: 'ball', label: 'Бөмбөг', alt: 'Улаан бөмбөг' }] },
    };
    expect(roundSpeech('T2', round)).toBe('Бөмбөг хаана байна?');
  });
  test('T5 заавар', () => {
    expect(roundSpeech('T5', {})).toBe(INSTRUCTIONS.T5);
  });
});

describe('instructions', () => {
  test('бүх загварт заавар байна', () => {
    for (const id of ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']) {
      expect(instructionFor(id).length).toBeGreaterThan(0);
    }
    expect(instructionFor('X')).toBe('');
  });
});

describe('gameSpeech', () => {
  test('үе бүрт текст', () => {
    const list = gameSpeech({ template: 'T1', rounds: [{ speech: 'Нэг' }, { speech: 'Хоёр' }] });
    expect(list).toEqual(['Нэг', 'Хоёр']);
  });
});

describe('wordCount', () => {
  test('үг тоолно', () => {
    expect(wordCount('  хоёр  үг ')).toBe(2);
    expect(wordCount('')).toBe(0);
  });
});
