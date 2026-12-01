import { QUIZ } from '../content/quiz.js';
import { startQuiz } from './quiz.js';

export function startFirstLetter(api) {
  startQuiz(api, { rounds: QUIZ.firstletter.rounds });
}
