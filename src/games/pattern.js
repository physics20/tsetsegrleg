import { QUIZ } from '../content/quiz.js';
import { asset } from '../content/assets.js';
import { startQuiz } from './quiz.js';

const item = (value) =>
  value.swatch
    ? `<span class="pattern-card pattern-swatch" style="--swatch:${value.swatch}"></span>`
    : `<span class="pattern-card"><img src="${asset(value.asset).src}" alt="${value.label ?? ''}" /></span>`;

const sequence = (values) => ({
  html: `<div class="pattern-row">${values
    .map((value) => `<span class="pattern-item">${item(value)}</span>`)
    .join('')}<span class="pattern-item mystery">?</span></div>`,
});

const rounds = QUIZ.pattern.rounds.map((round) => ({
  ...round,
  scene: sequence(round.sequence),
}));

export function startPattern(api) {
  startQuiz(api, { rounds });
}
