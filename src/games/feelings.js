import { FEELING_ROUNDS } from '../data.js';
import { startQuiz } from './quiz.js';

export function startFeelings(api) {
  startQuiz(api, {
    rounds: FEELING_ROUNDS.map((round) => ({
      ...round,
      scene: { img: round.scene, alt: round.sceneAlt },
      choices: round.choices.map((choice) => ({ ...choice })),
    })),
  });
}
