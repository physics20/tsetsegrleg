// Багшийн өөрөө зохиосон сорил тоглоом.
// Асуултыг `classes/<багш>/assignments` дотор `kind: 'quiz'` гэж хадгална —
// эцэг эхийн төхөөрөмж уншиж чаддаг цорын ганц ангийн салбар тэр.

import { GAMES } from './games/index.js';
import { startQuiz } from './games/quiz.js';
import { quizToRounds } from './quiz-format.js';

// Хуучин импорт (`import { quizToRounds } from './customquiz.js'`) ажиллахын тулд.
export { quizToRounds };

export const CUSTOM_PREFIX = 'custom:';

export function customGameId(key) {
  return `${CUSTOM_PREFIX}${String(key || '')}`;
}

export function isCustomGameId(id) {
  return String(id || '').startsWith(CUSTOM_PREFIX);
}

// Хадгалсан асуултуудыг quiz.js-ийн «үе» болгож хувиргах адаптер нь
// `src/quiz-format.js`-д (цэвэр, тестлэгдэх) байна.

export function startCustomQuiz(api, quiz) {
  const rounds = quizToRounds(quiz);
  if (!rounds.length) {
    api.progress(0, 0);
    api.content(
      '<p class="empty-line">Энэ тоглоомд бүрэн асуулт байхгүй байна. Багшаасаа асуугаарай.</p>',
    );
    return;
  }
  startQuiz(api, { rounds });
}

// Тоглоомын жагсаалтад бүртгэж, `openGame(id)`-ээр нээгдэх болгоно.
export function registerCustomGame(quiz) {
  if (!quiz?.id || !Array.isArray(quiz.questions) || !quiz.questions.length) return null;
  const rounds = quizToRounds(quiz);
  if (!rounds.length) return null;

  const id = customGameId(quiz.id);
  const cover = quiz.questions.find((q) => q?.image)?.image || '';

  GAMES[id] = {
    id,
    title: String(quiz.title || 'Багшийн тоглоом').slice(0, 40),
    meta: `Багшийн тоглоом · ${rounds.length} асуулт`,
    emoji: String(quiz.emoji || '🎯').slice(0, 4),
    art: String(cover || ''),
    custom: true,
    start: (api) => startCustomQuiz(api, quiz),
  };

  return GAMES[id];
}

// Тоглоомыг дахин бүртгэхгүйгээр асуултын тоог мэдэх.
export function quizRoundCount(quiz) {
  return quizToRounds(quiz).length;
}
