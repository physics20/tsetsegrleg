// Тоглоомын агуулга. Хүүхэд уншихгүйгээр, зурган сонголтоор хариулна.

const FACES = {
  happy: { id: 'happy', label: 'Баяртай', img: '/img/bunny-happy.jpg' },
  sad: { id: 'sad', label: 'Гунигтай', img: '/img/bunny-sad.jpg' },
  angry: { id: 'angry', label: 'Ууртай', img: '/img/bunny-angry.jpg' },
};

export const FEELING_ROUNDS = [
  {
    id: 'f1',
    level: 1,
    tag: 'Царай таних',
    scene: '/img/bunny-happy.jpg',
    sceneAlt: 'Инээж буй Мишээл туулай',
    prompt: 'Мишээл инээж байна. Энэ ямар царай болохыг хэлж өгөөч?',
    choices: [
      { ...FACES.happy, correct: true },
      { ...FACES.sad },
    ],
    success: 'Тийм ээ! Баяртай царай байна.',
    retry: 'Дахин харья. Мишээл инээж байгаа эсэхийг анзаараарай.',
  },
  {
    id: 'f2',
    level: 1,
    tag: 'Царай таних',
    scene: '/img/bunny-sad.jpg',
    sceneAlt: 'Гунигтай Мишээл туулай',
    prompt: 'Мишээл уйлж байна. Энэ ямар царай болохыг хэлж өгөөч?',
    choices: [
      { ...FACES.happy },
      { ...FACES.sad, correct: true },
    ],
    success: 'Зөв! Гунигтай царай байна.',
    retry: 'Мишээлийн нүднээс нулимс гараад байна. Дахин харья.',
  },
  {
    id: 'f3',
    level: 2,
    tag: 'Яагаад вэ?',
    scene: '/img/bunny-ball.jpg',
    sceneAlt: 'Бөмбөгөө алдсан Мишээл',
    prompt: 'Мишээл бөмбөгөө алдчихлаа. Мишээл ямар байгааг хэлж өгөөч?',
    choices: [
      { ...FACES.happy },
      { ...FACES.sad, correct: true },
      { ...FACES.angry },
    ],
    success: 'Зөв! Бөмбөгөө алдсан болохоор гунигтай байна.',
    retry: 'Мишээл бөмбөгөө алдсан шүү. Ийм үед гунигтай байдаг.',
  },
  {
    id: 'f4',
    level: 2,
    tag: 'Яагаад вэ?',
    scene: '/img/act-play.jpg',
    sceneAlt: 'Найзтайгаа тоглож буй Мишээл',
    prompt: 'Мишээл найзтайгаа тоглож байна. Мишээл ямар байгааг хэлж өгөөч?',
    choices: [
      { ...FACES.happy, correct: true },
      { ...FACES.sad },
      { ...FACES.angry },
    ],
    success: 'Тийм ээ! Найзтайгаа тоглоход баяртай байна.',
    retry: 'Найзтайгаа хамт тоглож байгаа. Сайн хараад сонгоорой.',
  },
  {
    id: 'f5',
    level: 3,
    tag: 'Юу хийх вэ?',
    multi: true,
    scene: '/img/friend-crying.jpg',
    sceneAlt: 'Уйлж буй бамбарууш',
    prompt: 'Найз чинь уйлж байна. Юу хийвэл сайн болохыг бодоод, зөвийг нь бүгдийг сонгоорой.',
    choices: [
      { id: 'hug', label: 'Тэврэх', img: '/img/act-hug.jpg', correct: true },
      { id: 'play', label: 'Хамт тоглох', img: '/img/act-play.jpg', correct: true },
      { id: 'laugh', label: 'Инээх', img: '/img/act-laugh.jpg', correct: false },
    ],
    success: 'Сайн байна! Тэврэх, хамт тоглох нь зөв.',
    retry: 'Тэгвэл найз нь илүү гунигтай болно шүү. Өөр зүйл сонгоё.',
  },
];

export const MANNER_ROUNDS = [
  {
    id: 'm1',
    scene: '/img/scene-broke.jpg',
    sceneAlt: 'Тоглоомыг эвдчихсэн дүр зураг',
    prompt: 'Нэг хүүхэд нөгөөгийнхөө тоглоомыг эвдчихлээ. Одоо юу гэж хэлэхээ сонгоорой.',
    teach: 'Уучлаарай',
    choices: [
      { id: 'thanks', label: 'Баярлалаа', img: '/img/icon-thanks.jpg', correct: false },
      { id: 'sorry', label: 'Уучлаарай', img: '/img/icon-sorry.jpg', correct: true },
    ],
    success: 'Зөв! “Уучлаарай” гэж хэлэх нь дээр.',
    retry: 'Тоглоомыг эвдсэн бол “Уучлаарай” гэж хэлнэ шүү.',
  },
  {
    id: 'm2',
    scene: '/img/scene-gift.jpg',
    sceneAlt: 'Бэлэг өгч буй дүр зураг',
    prompt: 'Найз чинь чамд бэлэг өглөө. Одоо юу гэж хэлэхээ сонгоорой.',
    teach: 'Баярлалаа',
    choices: [
      { id: 'thanks', label: 'Баярлалаа', img: '/img/icon-thanks.jpg', correct: true },
      { id: 'sorry', label: 'Уучлаарай', img: '/img/icon-sorry.jpg', correct: false },
    ],
    success: 'Зөв! “Баярлалаа” гэж хэлэх нь зөв.',
    retry: 'Бэлэг өгсөн бол “Баярлалаа” гэж хэлнэ шүү.',
  },
];

export const GAMES = {
  feelings: { rounds: FEELING_ROUNDS, title: 'Миний сэтгэл' },
  manners: { rounds: MANNER_ROUNDS, title: 'Баярлалаа, уучлаарай' },
};
