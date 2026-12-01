// Багшийн хадгалсан сорилыг `games/quiz.js`-ийн «үе» болгож хувиргах цэвэр адаптер.
// Хөдөлгүүр нь `round.answers` уншдаг — энэ модуль ч, `exercises.js` ч яг тэр
// талбарыг буцаана (өмнө нь `choices` гэж зөрүүтэй байсан).

/**
 * @param {{title?: string, questions?: Array}} quiz
 * @returns {Array} quiz.js-ийн `startQuiz({rounds})` хэлбэр
 */
export function quizToRounds(quiz) {
  const questions = Array.isArray(quiz?.questions) ? quiz.questions : [];
  return questions
    .map((q, i) => {
      const type = q?.type === 'image' ? 'image' : 'text';
      const options = (Array.isArray(q?.options) ? q.options : []).slice(0, 4);
      const answers = options
        .map((o, j) => {
          const correct = j === Number(q?.correct ?? 0);
          if (type === 'image') {
            const img = String(o?.image || '');
            // `games/quiz.js` хариултын доор `a.label`-ыг харуулдаг.
            const label = String(o?.label || '').trim().slice(0, 24);
            return img ? { id: `c${j}`, img, alt: String(o?.label || ''), label, correct } : null;
          }
          const text = String(o?.text || o?.label || '').trim().slice(0, 24);
          return text ? { id: `c${j}`, text, correct } : null;
        })
        .filter(Boolean);

      return {
        id: `q${i}`,
        tag: String(quiz?.title || '').slice(0, 40),
        prompt: String(q?.text || '').slice(0, 80),
        scene: q?.image ? { img: String(q.image), alt: '' } : undefined,
        answers,
        success: 'Зөв! Сайн байна.',
        retry: 'Дахин оролдоод үз.',
      };
    })
    .filter((r) => r.prompt && r.answers.length >= 2 && r.answers.some((c) => c.correct));
}
