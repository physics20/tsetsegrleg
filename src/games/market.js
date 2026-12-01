import { QUIZ } from '../content/quiz.js';
import { startQuiz } from './quiz.js';

export function startMarket(api) {
  startQuiz(api, { rounds: QUIZ.market.rounds });
}
