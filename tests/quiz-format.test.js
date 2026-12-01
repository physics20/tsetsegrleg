import { describe, expect, test } from 'bun:test';
import { exerciseToRounds } from '../src/exercises.js';
import { quizToRounds } from '../src/quiz-format.js';

const A = 'data:image/jpeg;base64,aaa';
const B = 'data:image/jpeg;base64,bbb';
const C = 'data:image/jpeg;base64,ccc';

function legacyQuiz() {
  return {
    title: 'Ойн амьтад',
    questions: [
      {
        text: 'Энэ ямар амьтан бэ?',
        image: C,
        type: 'image',
        correct: 1,
        options: [
          { image: A, label: 'Туулай' },
          { image: B, label: 'Бамбарууш' },
          { image: A, label: 'Хуулбар' },
        ],
      },
    ],
  };
}

function exercise() {
  return {
    title: 'Ойн амьтад',
    rounds: [
      {
        question: 'Энэ ямар амьтан бэ?',
        imageSrc: C,
        correctIndex: 1,
        options: [
          { imageSrc: A, label: 'Туулай' },
          { imageSrc: B, label: 'Бамбарууш' },
          { imageSrc: A, label: 'Хуулбар' },
        ],
      },
    ],
  };
}

describe('quizToRounds (хуучин сорилын адаптер)', () => {
  test('round.answers буцаана, choices биш', () => {
    const [round] = quizToRounds(legacyQuiz());
    expect(Array.isArray(round.answers)).toBe(true);
    expect(round.answers).toHaveLength(3);
    expect(round.choices).toBeUndefined();
    expect(round.answers.filter((answer) => answer.correct)).toHaveLength(1);
    expect(round.answers[1]).toEqual({
      id: 'c1',
      img: B,
      alt: 'Бамбарууш',
      label: 'Бамбарууш',
      correct: true,
    });
  });

  test('зурган хариултын нэр label-д хүрнэ', () => {
    const [round] = quizToRounds(legacyQuiz());
    expect(round.answers.map((answer) => answer.label)).toEqual([
      'Туулай',
      'Бамбарууш',
      'Хуулбар',
    ]);
  });

  test('текст хариулт нь { id, text, correct }', () => {
    const [round] = quizToRounds({
      title: 'Тоо',
      questions: [{ text: 'Хэд вэ?', correct: 0, options: [{ text: 'нэг' }, { text: 'хоёр' }] }],
    });
    expect(round.answers).toEqual([
      { id: 'c0', text: 'нэг', correct: true },
      { id: 'c1', text: 'хоёр', correct: false },
    ]);
  });

  test('зураг/зөв хариултгүй асуултыг хасна', () => {
    const rounds = quizToRounds({
      title: 'Холимог',
      questions: [
        { text: 'Зураггүй', type: 'image', options: [{ label: 'a' }, { label: 'b' }] },
        { text: 'Хариултгүй', options: [] },
        { text: 'Бүрэн', correct: 0, options: [{ text: 'a' }, { text: 'b' }] },
      ],
    });
    expect(rounds).toHaveLength(1);
    expect(rounds[0].prompt).toBe('Бүрэн');
  });
});

describe('адаптеруудын нийцэл (нэг талбар: answers)', () => {
  test('ижил агуулгаас ижил үе гарна', () => {
    const fromQuiz = quizToRounds(legacyQuiz())[0];
    const fromExercise = exerciseToRounds(exercise())[0];

    expect(fromExercise.answers).toEqual(fromQuiz.answers);
    expect(fromExercise.prompt).toEqual(fromQuiz.prompt);
    expect(fromExercise.tag).toEqual(fromQuiz.tag);
    expect(fromExercise.scene).toEqual(fromQuiz.scene);
    expect(fromExercise.success).toEqual(fromQuiz.success);
    expect(fromExercise.retry).toEqual(fromQuiz.retry);
  });

  test('хоёр адаптер ч choices талбар үлдээхгүй', () => {
    for (const round of [...quizToRounds(legacyQuiz()), ...exerciseToRounds(exercise())]) {
      expect(round.answers).toBeDefined();
      expect(round.choices).toBeUndefined();
    }
  });

  test('хөдөлгүүрийн уншдаг талбар бүр адаптерын гаралтад байна', () => {
    // games/quiz.js: shuffle(round.answers), round.prompt, round.success, round.retry,
    // round.scene, round.audio (байвал).
    for (const round of [...quizToRounds(legacyQuiz()), ...exerciseToRounds(exercise())]) {
      expect(Array.isArray(round.answers)).toBe(true);
      expect(typeof round.prompt).toBe('string');
      expect(typeof round.success).toBe('string');
      expect(typeof round.retry).toBe('string');
    }
  });
});
