// Quiz маягийн 6 тоглоомын агуулга — АСУУЛТ, ЗУРАГ, ЗӨВ ХАРИУЛТ нэг энд.
// `prompt` л дэлгэцэнд гарч, TTS-д уншигдана (дуу = дэлгэц).
// Хариулт нь зурагтай (`asset`), тоотой (`count`), үсэгтэй (`letter`) эсвэл
// өнгөтэй (`swatch`) байна. `correct: true` яг нэг байх ёстой (multi биш бол).

const COLORS = {
  red: { swatch: '#e35d5d', label: 'Улаан' },
  blue: { swatch: '#4f8ef7', label: 'Цэнхэр' },
  yellow: { swatch: '#ffd166', label: 'Шар' },
  green: { swatch: '#74c69d', label: 'Ногоон' },
};

const color = (id, correct = false) => ({ id, ...COLORS[id], correct });

export const QUIZ = {
  /* ---------------- Миний сэтгэл ---------------- */
  feelings: {
    title: 'Миний сэтгэл',
    rounds: [
      {
        id: 'f1',
        level: 1,
        tag: 'Царай таних',
        scene: { asset: 'scene/bunny-gift' },
        prompt: 'Мишээл бэлэг авч баяртай байна. Энэ ямар царай болохыг хэлж өгөөч?',
        answers: [
          { id: 'happy', asset: 'scene/bunny-happy', label: 'Баяртай', correct: true },
          { id: 'sad', asset: 'scene/bunny-sad', label: 'Гунигтай' },
        ],
        success: 'Тийм ээ! Бэлэг авсан болохоор баяртай царай байна.',
        retry: 'Мишээл бэлэг авч инээж байна. Дахин хараарай.',
      },
      {
        id: 'f2',
        level: 1,
        tag: 'Царай таних',
        scene: { asset: 'scene/bunny-blocks' },
        prompt: 'Мишээл цамхагаа нургаалаа. Мишээл ямар байгааг хэлж өгөөч?',
        answers: [
          { id: 'happy', asset: 'scene/bunny-happy', label: 'Баяртай' },
          { id: 'sad', asset: 'scene/bunny-sad', label: 'Гунигтай', correct: true },
        ],
        success: 'Зөв! Цамхаг нурсан болохоор гунигтай байна.',
        retry: 'Мишээлийн нүд, амаа хараарай. Дахин сонгоорой.',
      },
      {
        id: 'f3',
        level: 2,
        tag: 'Яагаад вэ?',
        scene: { asset: 'scene/bunny-ball-missing' },
        prompt: 'Мишээл бөмбөгөө алдчихлаа. Мишээл ямар байгааг хэлж өгөөч?',
        answers: [
          { id: 'happy', asset: 'scene/bunny-happy', label: 'Баяртай' },
          { id: 'sad', asset: 'scene/bunny-sad', label: 'Гунигтай', correct: true },
          { id: 'angry', asset: 'scene/bunny-angry', label: 'Ууртай' },
        ],
        success: 'Зөв! Бөмбөгөө алдсан болохоор гунигтай байна.',
        retry: 'Мишээл бөмбөгөө олох гэж байна. Дахин хараарай.',
      },
      {
        id: 'f4',
        level: 2,
        tag: 'Яагаад вэ?',
        scene: { asset: 'scene/act-play' },
        prompt: 'Мишээл найзтайгаа тоглож байна. Мишээл ямар байгааг хэлж өгөөч?',
        answers: [
          { id: 'happy', asset: 'scene/bunny-happy', label: 'Баяртай', correct: true },
          { id: 'sad', asset: 'scene/bunny-sad', label: 'Гунигтай' },
          { id: 'angry', asset: 'scene/bunny-angry', label: 'Ууртай' },
        ],
        success: 'Тийм ээ! Найзтайгаа тоглоход баяртай байна.',
        retry: 'Хоёулаа инээж байна уу? Дахин хараарай.',
      },
      {
        id: 'f5',
        level: 3,
        tag: 'Юу хийх вэ?',
        scene: { asset: 'scene/friend-crying' },
        prompt: 'Найз чинь уйлж байна. Юу хийхээ сонгоорой.',
        answers: [
          { id: 'hug', asset: 'scene/act-hug', label: 'Тэврэх', correct: true },
          { id: 'laugh', asset: 'scene/act-laugh', label: 'Инээх' },
          { id: 'play', asset: 'scene/act-play', label: 'Тоглох' },
        ],
        success: 'Сайн байна! Тэврэх нь найзад тус болно.',
        retry: 'Найз чинь гунигтай байна. Тэврэх нь дээр.',
      },
    ],
  },

  /* ---------------- Баярлалаа, уучлаарай ---------------- */
  manners: {
    title: 'Баярлалаа, уучлаарай',
    rounds: [
      {
        id: 'm1',
        level: 2,
        scene: { asset: 'scene/broke' },
        prompt: 'Тоглоомыг эвдчихлээ. Одоо юу гэж хэлэхээ сонгоорой.',
        teach: 'Уучлаарай',
        answers: [
          { id: 'sorry', asset: 'scene/icon-sorry', label: 'Уучлаарай', correct: true },
          { id: 'thanks', asset: 'scene/icon-thanks', label: 'Баярлалаа' },
          { id: 'play', asset: 'scene/act-play', label: 'Тоглох' },
        ],
        success: 'Зөв! «Уучлаарай» гэж хэлэх нь дээр.',
        retry: 'Тоглоомыг эвдсэн бол «Уучлаарай» гэж хэлнэ шүү.',
      },
      {
        id: 'm2',
        level: 2,
        scene: { asset: 'scene/gift-flower' },
        prompt: 'Найз чинь чамд цэцэг өглөө. Одоо юу гэж хэлэхээ сонгоорой.',
        teach: 'Баярлалаа',
        answers: [
          { id: 'thanks', asset: 'scene/icon-thanks', label: 'Баярлалаа', correct: true },
          { id: 'sorry', asset: 'scene/icon-sorry', label: 'Уучлаарай' },
          { id: 'play', asset: 'scene/act-play', label: 'Тоглох' },
        ],
        success: 'Зөв! «Баярлалаа» гэж хэлэх нь зөв.',
        retry: 'Цэцэг өгсөн бол «Баярлалаа» гэж хэлнэ шүү.',
      },
    ],
  },

  /* ---------------- Зах дээр ярилцъя ---------------- */
  market: {
    title: 'Зах дээр ярилцъя',
    rounds: [
      {
        id: 'mk1',
        level: 2,
        tag: 'Мэргэжил',
        scene: { asset: 'art/doctor' },
        prompt: 'Эмч хүн юу хэрэглэдэг вэ? Зөвийг нь сонгоорой.',
        answers: [
          { id: 'steth', asset: 'art/stethoscope', label: 'Эмчийн хэрэгсэл', correct: true },
          { id: 'bread', asset: 'art/bread', label: 'Талх' },
          { id: 'hammer', asset: 'art/hammer', label: 'Алх' },
        ],
        success: 'Зөв! Эмч хүүхдийг сонсдог, эмчилдэг.',
        retry: 'Эмч хүн хүнийг эмчилдэг шүү. Дахин хайж үзээрэй.',
      },
      {
        id: 'mk2',
        level: 2,
        tag: 'Мэргэжил',
        scene: { asset: 'art/chef' },
        prompt: 'Тогооч юу хэрэглэдэг вэ? Зөвийг нь сонгоорой.',
        answers: [
          { id: 'pan', asset: 'art/pan', label: 'Хайруулын таваг', correct: true },
          { id: 'scissors', asset: 'art/scissors', label: 'Хайч' },
          { id: 'broom', asset: 'art/broom', label: 'Шүүр' },
        ],
        success: 'Тийм ээ! Тогооч хоол хийдэг.',
        retry: 'Тогооч хоол хийдэг шүү. Дахин хараарай.',
      },
      {
        id: 'mk3',
        level: 2,
        tag: 'Дэлгүүр',
        scene: { asset: 'art/basket' },
        prompt: 'Талх авах гэж байна. Сагсанд юу хийхээ сонгоорой.',
        answers: [
          { id: 'bread', asset: 'art/bread', label: 'Талх', correct: true },
          { id: 'shoe', asset: 'art/shoe', label: 'Гутал' },
          { id: 'tooth', asset: 'art/toothbrush', label: 'Сойз' },
        ],
        success: 'Сайн байна! Талх сагсанд орлоо.',
        retry: 'Талх авна гэсэн шүү. Дахин хараарай.',
      },
      {
        id: 'mk4',
        level: 3,
        tag: 'Тоолол',
        scene: { asset: 'art/apple', count: 3 },
        prompt: 'Хэдэн алим байна вэ? Хамтдаа тоолж үзье.',
        answers: [
          { id: 'two', asset: 'art/apple', count: 2, label: 'Хоёр', correct: false },
          { id: 'three', asset: 'art/apple', count: 3, label: 'Гурав', correct: true },
          { id: 'four', asset: 'art/apple', count: 4, label: 'Дөрөв' },
        ],
        success: 'Зөв! Гурван алим байна.',
        retry: 'Хуруугаараа тоолж үзээрэй.',
      },
      {
        id: 'mk5',
        level: 3,
        tag: 'Тоолол',
        scene: { asset: 'art/coin', count: 2 },
        prompt: 'Хэдэн зоос байна вэ? Хамтдаа тоолж үзье.',
        answers: [
          { id: 'one', asset: 'art/coin', count: 1, label: 'Нэг' },
          { id: 'two', asset: 'art/coin', count: 2, label: 'Хоёр', correct: true },
          { id: 'three', asset: 'art/coin', count: 3, label: 'Гурав' },
        ],
        success: 'Тийм ээ! Хоёр зоос байна.',
        retry: 'Дахин тоолж үзээрэй.',
      },
    ],
  },

  /* ---------------- Эхний авиаг ол ---------------- */
  firstletter: {
    title: 'Эхний авиаг ол',
    rounds: [
      {
        id: 'fl1',
        level: 2,
        scene: { asset: 'art/apple' },
        prompt: '«Алим» ямар үсгээр эхэлдэг болохыг хэлж өгөөч?',
        answers: [
          { id: 'a', letter: 'А', correct: true },
          { id: 'b', letter: 'Б' },
          { id: 'o', letter: 'О' },
        ],
        success: 'Зөв! Алим «А» үсгээр эхэлдэг.',
        retry: '«А-а-а» гэж хэлж үзээрэй. Алим…',
      },
      {
        id: 'fl2',
        level: 2,
        scene: { asset: 'art/banana' },
        prompt: '«Банан» ямар үсгээр эхэлдэг болохыг хэлж өгөөч?',
        answers: [
          { id: 'd', letter: 'Д' },
          { id: 'b', letter: 'Б', correct: true },
          { id: 'a', letter: 'А' },
        ],
        success: 'Тийм ээ! Банан «Б» үсгээр эхэлдэг.',
        retry: '«Бэ-э» гэж хэлээрэй. Банан…',
      },
      {
        id: 'fl3',
        level: 2,
        scene: { asset: 'art/sock' },
        prompt: '«Оймс» ямар үсгээр эхэлдэг болохыг хэлж өгөөч?',
        answers: [
          { id: 'o', letter: 'О', correct: true },
          { id: 'u', letter: 'У' },
          { id: 'a', letter: 'А' },
        ],
        success: 'Зөв! Оймс «О» үсгээр эхэлдэг.',
        retry: '«О-о» гэж хэлээрэй. Оймс…',
      },
      {
        id: 'fl4',
        level: 2,
        scene: { asset: 'art/sun' },
        prompt: '«Нар» ямар үсгээр эхэлдэг болохыг хэлж өгөөч?',
        answers: [
          { id: 'm', letter: 'М' },
          { id: 'n', letter: 'Н', correct: true },
          { id: 'a', letter: 'А' },
        ],
        success: 'Тийм ээ! Нар «Н» үсгээр эхэлдэг.',
        retry: '«Нэ-э» гэж хэлээрэй. Нар…',
      },
    ],
  },

  /* ---------------- Дараагийнх нь юу вэ? ---------------- */
  pattern: {
    title: 'Дараагийнх нь юу вэ?',
    rounds: [
      {
        id: 'pt1',
        level: 2,
        sequence: [color('red'), color('blue'), color('red'), color('blue')],
        prompt: 'Дараагийнх нь юу болохыг тааж өгөөч?',
        answers: [color('red', true), color('blue'), color('yellow')],
        success: 'Тийм ээ! Улаан, цэнхэр гэж ээлжлэн гарч байна.',
        retry: 'Өнгөнүүд ямар дараалалтай байгааг хараарай.',
      },
      {
        id: 'pt2',
        level: 2,
        sequence: [
          { id: 'star', asset: 'art/star', label: 'Од' },
          { id: 'moon', asset: 'art/moon', label: 'Сар' },
          { id: 'star', asset: 'art/star', label: 'Од' },
          { id: 'moon', asset: 'art/moon', label: 'Сар' },
        ],
        prompt: 'Дараагийнх нь юу болохыг тааж өгөөч?',
        answers: [
          { id: 'star', asset: 'art/star', label: 'Од', correct: true },
          { id: 'moon', asset: 'art/moon', label: 'Сар' },
          { id: 'sun', asset: 'art/sun', label: 'Нар' },
        ],
        success: 'Зөв! Од, сар гэж ээлжлэн гарч байна.',
        retry: 'Одны дараа юу гардаг байсныг санаарай.',
      },
      {
        id: 'pt3',
        level: 3,
        sequence: [
          color('yellow'),
          color('green'),
          color('green'),
          color('yellow'),
          color('green'),
          color('green'),
        ],
        prompt: 'Дараагийнх нь юу болохыг тааж өгөөч?',
        answers: [color('yellow', true), color('green'), color('red')],
        success: 'Сайн байна! Шар нэг, ногоон хоёр гэж давтагдана.',
        retry: 'Шар өнгө хэдэн удаа гардагийг санаарай.',
      },
      {
        id: 'pt4',
        level: 3,
        sequence: [
          { id: 'rabbit', asset: 'art/rabbit', label: 'Туулай' },
          { id: 'bear', asset: 'art/bear', label: 'Бамбарууш' },
          { id: 'rabbit', asset: 'art/rabbit', label: 'Туулай' },
          { id: 'bear', asset: 'art/bear', label: 'Бамбарууш' },
        ],
        prompt: 'Дараагийнх нь юу болохыг тааж өгөөч?',
        answers: [
          { id: 'rabbit', asset: 'art/rabbit', label: 'Туулай', correct: true },
          { id: 'bear', asset: 'art/bear', label: 'Бамбарууш' },
          { id: 'fox', asset: 'art/fox', label: 'Үнэг' },
        ],
        success: 'Тийм ээ! Туулай, бамбарууш ээлжлэн гарч байна.',
        retry: 'Туулайны дараа хэн гардаг байсныг санаарай.',
      },
    ],
  },

  /* ---------------- Дууг таа ---------------- */
  soundmatch: {
    title: 'Дууг таа',
    rounds: [
      {
        id: 'sn1',
        level: 2,
        sound: 'sound/cow',
        prompt: 'Энэ хэний дуу болохыг тааж өгөөч?',
        answers: [
          { id: 'cow', asset: 'art/cow', label: 'Үхэр', correct: true },
          { id: 'dog', asset: 'art/dog', label: 'Нохой' },
          { id: 'bird', asset: 'art/bird', label: 'Шувуу' },
        ],
        success: 'Тийм ээ! Үхэр мөө гэж дугардаг.',
        retry: 'Дуу нам, урт байна. Дахин сонсоорой.',
      },
      {
        id: 'sn2',
        level: 2,
        sound: 'sound/bird',
        prompt: 'Энэ хэний дуу болохыг тааж өгөөч?',
        answers: [
          { id: 'cat', asset: 'art/cat', label: 'Муур' },
          { id: 'bird', asset: 'art/bird', label: 'Шувуу', correct: true },
          { id: 'cow', asset: 'art/cow', label: 'Үхэр' },
        ],
        success: 'Зөв! Шувуу жиргэж байна.',
        retry: 'Дуу өндөр, жиргэж байна. Дахин сонсоорой.',
      },
      {
        id: 'sn3',
        level: 2,
        sound: 'sound/dog',
        prompt: 'Энэ хэний дуу болохыг тааж өгөөч?',
        answers: [
          { id: 'dog', asset: 'art/dog', label: 'Нохой', correct: true },
          { id: 'cat', asset: 'art/cat', label: 'Муур' },
          { id: 'bird', asset: 'art/bird', label: 'Шувуу' },
        ],
        success: 'Сайн байна! Нохой хав хав гэж дугардаг.',
        retry: 'Богино, ширүүн дуу сонсогдлоо. Дахин сонсоорой.',
      },
      {
        id: 'sn4',
        level: 2,
        sound: 'sound/cat',
        prompt: 'Энэ хэний дуу болохыг тааж өгөөч?',
        answers: [
          { id: 'cow', asset: 'art/cow', label: 'Үхэр' },
          { id: 'cat', asset: 'art/cat', label: 'Муур', correct: true },
          { id: 'dog', asset: 'art/dog', label: 'Нохой' },
        ],
        success: 'Тийм ээ! Муур мяу гэж дугардаг.',
        retry: 'Дуу зөөлөн, урт байна. Дахин сонсоорой.',
      },
    ],
  },
};

/** Тоглоомын бүх үеийг нэг жагсаалт болгоно (валидацид). */
export function quizRounds() {
  return Object.entries(QUIZ).flatMap(([game, { rounds }]) =>
    rounds.map((round) => ({ game, ...round })),
  );
}
