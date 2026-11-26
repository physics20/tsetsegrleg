import { MANNER_ROUNDS } from '../data.js';
import { startQuiz } from './quiz.js';

export function startManners(api) {
  startQuiz(api, {
    rounds: MANNER_ROUNDS.map((round) => ({
      ...round,
      scene: { img: round.scene, alt: round.sceneAlt },
      choices: round.choices.map((choice) => ({ ...choice })),
    })),
  });
}
