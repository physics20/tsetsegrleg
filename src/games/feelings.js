import { QUIZ } from '../content/quiz.js';
import { startQuiz } from './quiz.js';

export function startFeelings(api) {
  startQuiz(api, { rounds: QUIZ.feelings.rounds });
}
