// Дасгалын төрөл бүрийн хүүхдийн тоглох хөдөлгүүрийн бүртгэл.
// Шинэ төрөл нэмэх = энд нэг бичлэг нэмэх (round адаптер хамт).
// `pick` нь одоогийн `games/quiz.js` хөдөлгүүрийг шууд ашиглана.

import { startQuiz } from './games/quiz.js';
import { startMatch } from './games/match.js';
import { startSequence } from './games/sequence.js';
import { startPairs } from './games/pairs.js';
import { exerciseToRounds, matchToRounds, sequenceToRounds, pairsToRounds } from './exercises.js';

export const EXERCISE_STARTERS = {
  pick(api, exercise) {
    startQuiz(api, { rounds: exerciseToRounds(exercise) });
  },
  match(api, exercise) {
    startMatch(api, { rounds: matchToRounds(exercise) });
  },
  sequence(api, exercise) {
    startSequence(api, { rounds: sequenceToRounds(exercise) });
  },
  pairs(api, exercise) {
    startPairs(api, { rounds: pairsToRounds(exercise) });
  },
};

export function startExercise(api, exercise) {
  const type = exercise?.type || 'pick';
  const starter = EXERCISE_STARTERS[type];
  if (!starter) {
    // Бүртгэгдээгүй төрөл хүүхдэд хэзээ ч гарахгүй (нийтлэхээс өмнө
    // validation зогсоодог) — гэхдээ хуучин кэшээс ирвэл апп унахгүй.
    api.content('<p class="prompt">Энэ төрлийн дасгал удахгүй нээгдэнэ.</p>');
    return;
  }
  starter(api, exercise);
}
