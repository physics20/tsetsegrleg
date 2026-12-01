// Алхам 6 — багш→хүүхэд бүх амьдралын мөчлөгийг (Firebase-ийн Map хуулбараар)
// шалгана. Сүлжээ/нэвтрэлт шаардахгүй цэвэр логик.

import { describe, expect, test } from 'bun:test';
import {
  duplicateExercise,
  exerciseGameId,
  exerciseToGame,
  normalizeExercise,
  publishedExercises,
  removeStoredExercise,
  upsertExercise,
  validateExercise,
} from '../src/exercises.js';

const IMG = (name) => `data:image/jpeg;base64,${name}`;

function round(overrides = {}) {
  return {
    question: 'Энэ ямар амьтан бэ?',
    audioText: 'Энэ ямар амьтан бэ?',
    imageSrc: '',
    options: [
      { imageSrc: IMG('rabbit'), label: 'Туулай' },
      { imageSrc: IMG('bear'), label: 'Бамбарууш' },
    ],
    correctIndex: 0,
    ...overrides,
  };
}

function exercise(overrides = {}) {
  return normalizeExercise({
    title: 'Ойн амьтад',
    topic: 'Амьтад',
    level: 1,
    rounds: [round()],
    ...overrides,
  });
}

// `setClassItem` / `removeClassItem`-ийн гэрээ: id-аар бичих/устгах.
function fakeCloud() {
  const map = new Map();
  return {
    map,
    set(item) {
      map.set(item.id, item);
      return true;
    },
    remove(id) {
      map.delete(id);
      return true;
    },
    list() {
      return [...map.values()];
    },
  };
}

const childSees = (cloud) => publishedExercises(cloud.list());

describe('Алхам 6 · 1–5: ноорог → нийтлэх → засах → хуулах → устгах', () => {
  test('1. ноорог хүүхдэд харагдахгүй', () => {
    const cloud = fakeCloud();
    const draft = exercise({ status: 'draft' });
    cloud.set(draft);
    expect(childSees(cloud)).toEqual([]);
    expect(exerciseToGame(draft)).not.toBeNull(); // бүрэн боловч ноорог тул нуугдана
  });

  test('2. нийтлэхэд хүүхдийн жагсаалт ба тоглоом бэлэн болно', () => {
    const cloud = fakeCloud();
    const record = exercise({ status: 'draft' });
    cloud.set(record);
    expect(childSees(cloud)).toHaveLength(0);

    const published = exercise({ ...record, status: 'published' });
    expect(validateExercise(published).ok).toBe(true);
    cloud.set(published);

    const visible = childSees(cloud);
    expect(visible.map((e) => e.id)).toEqual([record.id]);
    expect(visible[0].status).toBe('published');

    const game = exerciseToGame(visible[0]);
    expect(game.id).toBe(exerciseGameId(record.id));
    expect(game.rounds[0].answers).toHaveLength(2);
    expect(game.rounds[0].answers[0].correct).toBe(true);
  });

  test('3. засах нь ижил id-аар шинэчилж, хүүхэд шинэ нэрийг харна', () => {
    const cloud = fakeCloud();
    const record = exercise({ status: 'published' });
    cloud.set(record);

    const edited = exercise({ ...record, title: 'Ойн амьтад (шинэ)', status: 'published' });
    cloud.set(edited);

    expect(cloud.list()).toHaveLength(1);
    expect(childSees(cloud)[0].id).toBe(record.id);
    expect(childSees(cloud)[0].title).toBe('Ойн амьтад (шинэ)');
    expect(exerciseToGame(childSees(cloud)[0]).title).toBe('Ойн амьтад (шинэ)');
  });

  test('3b. засах ноорог болговол хүүхдээс дахин нуугдана', () => {
    const cloud = fakeCloud();
    const record = exercise({ status: 'published' });
    cloud.set(record);
    cloud.set(exercise({ ...record, title: 'Засаж байна', status: 'draft' }));
    expect(childSees(cloud)).toEqual([]);
  });

  test('4. хуулах нь шинэ id-тай ноорог; эх нь харагдсаар', () => {
    const cloud = fakeCloud();
    const record = exercise({ status: 'published' });
    cloud.set(record);

    const copy = duplicateExercise(record);
    cloud.set(copy);

    expect(copy.id).not.toBe(record.id);
    expect(copy.status).toBe('draft');
    expect(copy.rounds).toHaveLength(1);
    expect(childSees(cloud).map((e) => e.id)).toEqual([record.id]);

    cloud.set({ ...copy, status: 'published' });
    expect(childSees(cloud).map((e) => e.title)).toEqual([
      'Ойн амьтад',
      'Ойн амьтад (хуулбар)',
    ]);
  });

  test('5. устгах нь id-аар л хасна; бусад дасгал хэвээр', () => {
    const cloud = fakeCloud();
    const first = exercise({ title: 'Нэг', status: 'published' });
    const second = exercise({ title: 'Хоёр', status: 'published' });
    cloud.set(first);
    cloud.set(second);

    cloud.remove(first.id);
    expect(childSees(cloud).map((e) => e.title)).toEqual(['Хоёр']);

    // Локал жагсаалтаас ч ижил дүрмээр хасна.
    let local = upsertExercise([], first);
    local = upsertExercise(local, second);
    local = removeStoredExercise(local, first.id);
    expect(local.map((e) => e.title)).toEqual(['Хоёр']);
  });
});

describe('Алхам 6 · 8: Firebase-д бичих өгөгдлийн гэрээ', () => {
  test('бичлэг нь RTDB-д цэвэр JSON, kind/status/id-тай', () => {
    const record = exercise({ status: 'published' });
    expect(record.kind).toBe('exercise');
    expect(record.status).toBe('published');
    expect(record.id).toMatch(/^ex/);
    const wire = JSON.parse(JSON.stringify(record));
    expect(wire).toEqual(record);
    expect(wire.rounds[0].options[0].imageSrc.startsWith('data:image/')).toBe(true);
  });

  test('шинэчлэх, устгах түлхүүр нь ижил record.id', () => {
    const cloud = fakeCloud();
    const record = exercise({ status: 'published' });
    cloud.set(record);
    const edited = exercise({ ...record, title: 'Шинэ', status: 'published' });
    cloud.set(edited);
    expect([...cloud.map.keys()]).toEqual([record.id]);
    cloud.remove(record.id);
    expect(cloud.map.size).toBe(0);
  });
});
