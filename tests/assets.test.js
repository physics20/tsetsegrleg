import { describe, expect, test } from 'bun:test';
import {
  assetId,
  dataUrlBytes,
  MAX_AUDIO_MS,
  MAX_IMAGE_BYTES,
  validateAudioMeta,
  validateImageMeta,
} from '../src/engine/assets.js';

describe('dataUrlBytes', () => {
  test('base64 уртыг тооцно', () => {
    expect(dataUrlBytes('data:image/png;base64,AAAA')).toBe(3);
    expect(dataUrlBytes('data:image/png;base64,AAA=')).toBe(2);
    expect(dataUrlBytes('data:image/png;base64,AA==')).toBe(1);
  });
});

describe('validateImageMeta', () => {
  test('зөвшөөрөгдсөн төрөл', () => {
    expect(validateImageMeta({ type: 'image/png', bytes: 1000 }).ok).toBe(true);
    expect(validateImageMeta({ type: 'image/webp', bytes: 1000 }).ok).toBe(true);
  });
  test('буруу төрөл', () => {
    expect(validateImageMeta({ type: 'image/gif', bytes: 1000 }).code).toBe('image.type');
  });
  test('1MB хязгаар', () => {
    expect(validateImageMeta({ type: 'image/jpeg', bytes: MAX_IMAGE_BYTES + 1 }).code).toBe('image.size');
  });
  test('хоосон', () => {
    expect(validateImageMeta({ type: 'image/jpeg', bytes: 0 }).code).toBe('image.empty');
  });
});

describe('validateAudioMeta', () => {
  test('10 секунд хүртэл зөвшөөрнө', () => {
    expect(validateAudioMeta({ durationMs: MAX_AUDIO_MS }).ok).toBe(true);
  });
  test('11 секунд хэтэрнэ', () => {
    expect(validateAudioMeta({ durationMs: MAX_AUDIO_MS + 1000 }).code).toBe('audio.long');
  });
  test('хоосон', () => {
    expect(validateAudioMeta({ durationMs: 0 }).code).toBe('audio.empty');
  });
});

describe('assetId', () => {
  test('детерминик', () => {
    expect(assetId('hello')).toBe(assetId('hello'));
    expect(assetId('hello')).not.toBe(assetId('world'));
    expect(assetId('hello').startsWith('a_')).toBe(true);
  });
});
