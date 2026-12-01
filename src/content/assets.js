// Зургийн бүртгэл — агуулгаас дуудагдах БҮХ зургийн эх сурвалж, лиценз.
// Агуулгад `asset: 'art/rabbit'` гэх мэт id-аар л бичигдэнэ; файлын зам эндээс гарна.
// `scripts/validate-content.mjs` бүртгэл бүрийн файл байгаа эсэх, эх сурвалж/лиценз
// бичигдсэн эсэхийг шалгана.

const AI = { source: 'AI-generated (Gemini image, project asset)', license: 'Project asset' };
const WIKI = (page, license) => ({
  source: `Wikimedia Commons — ${page}`,
  license,
});

const art = (name, alt) => ({ src: `/img/art/${name}.jpg`, alt, ...AI });
const scene = (name, alt) => ({ src: `/img/scene/${name}.jpg`, alt, ...AI });
const photo = (name, alt) => ({ src: `/img/${name}.jpg`, alt, ...AI });

export const ASSETS = {
  // --- Дүрслэл (эможигийн оронд) ---
  'art/rabbit': art('rabbit', 'Туулай'),
  'art/bear': art('bear', 'Бамбарууш'),
  'art/fox': art('fox', 'Үнэг'),
  'art/panda': art('panda', 'Панда'),
  'art/frog': art('frog', 'Мэлхий'),
  'art/chick': art('chick', 'Дэгдээхэй'),
  'art/cat': art('cat', 'Муур'),
  'art/dog': art('dog', 'Нохой'),
  'art/bird': art('bird', 'Шувуу'),
  'art/cow': art('cow', 'Үхэр'),
  'art/hen': art('hen', 'Тахиа'),
  'art/mouse': art('mouse', 'Хулгана'),
  'art/hedgehog': art('hedgehog', 'Зараа'),
  'art/fish': art('fish', 'Загас'),
  'art/dolphin': art('dolphin', 'Далайн гахай'),
  'art/turtle': art('turtle', 'Яст мэлхий'),
  'art/butterfly': art('butterfly', 'Эрвээхэй'),
  'art/bee': art('bee', 'Зөгий'),
  'art/horse': art('horse', 'Морь'),

  // --- Байгаль, эд зүйл ---
  'art/tree': art('tree', 'Мод'),
  'art/tal': art('tal', 'Тал'),
  'art/rock': art('rock', 'Чулуу'),
  'art/grass': art('grass', 'Өвс'),
  'art/flower': art('flower', 'Цэцэг'),
  'art/sunflower': art('sunflower', 'Наранцэцэг'),
  'art/apple': art('apple', 'Алим'),
  'art/banana': art('banana', 'Банан'),
  'art/carrot': art('carrot', 'Лууван'),
  'art/corn': art('corn', 'Эрдэнэ шиш'),
  'art/cloud': art('cloud', 'Үүл'),
  'art/sun': art('sun', 'Нар'),
  'art/moon': art('moon', 'Сар'),
  'art/star': art('star', 'Од'),
  'art/wave': art('wave', 'Далай'),
  'art/mountain': art('mountain', 'Уул'),
  'art/tent': art('tent', 'Майхан'),
  'art/ball': art('ball', 'Бөмбөг'),
  'art/house': art('house', 'Гэр'),
  'art/car': art('car', 'Машин'),
  'art/bus': art('bus', 'Автобус'),
  'art/bike': art('bike', 'Дугуй'),
  'art/scooter': art('scooter', 'Скутер'),
  'art/handshake': art('handshake', 'Барилдах'),
  'art/running': art('running', 'Гүйх'),
  'art/bread': art('bread', 'Талх'),
  'art/stethoscope': art('stethoscope', 'Эмчийн хэрэгсэл'),
  'art/pan': art('pan', 'Хайруулын таваг'),
  'art/scissors': art('scissors', 'Хайч'),
  'art/broom': art('broom', 'Шүүр'),
  'art/basket': art('basket', 'Сагс'),
  'art/shoe': art('shoe', 'Гутал'),
  'art/toothbrush': art('toothbrush', 'Сойз'),
  'art/coin': art('coin', 'Зоос'),
  'art/hammer': art('hammer', 'Алх'),
  'art/doctor': art('doctor', 'Эмч'),
  'art/chef': art('chef', 'Тогооч'),
  'art/brick': art('brick', 'Тоосго'),
  'art/wood': art('wood', 'Мод'),
  'art/door': art('door', 'Үүд'),
  'art/sock': art('sock', 'Оймс'),

  // --- Газрын дэвсгэр зураг (дүр зургийн тоглоомууд) ---
  'scene/forest': { src: '/img/scene/forest.jpg', alt: 'Ойн зураг', ...AI },
  'scene/sea': { src: '/img/scene/sea.jpg', alt: 'Далайн зураг', ...AI },
  'scene/steppe': { src: '/img/art/tal.jpg', alt: 'Ногоон тал, нар, цэцэг', ...AI },

  // --- Тунгалаг дэвсгэртэй (газар дээр буулгахад зориулсан) хувилбар ---
  'cut/tree': { src: '/img/cut/tree.png', alt: 'Мод', ...AI },
  'cut/rabbit': { src: '/img/cut/rabbit.png', alt: 'Туулай', ...AI },
  'cut/bear': { src: '/img/cut/bear.png', alt: 'Бамбарууш', ...AI },
  'cut/ball': { src: '/img/cut/ball.png', alt: 'Бөмбөг', ...AI },
  'cut/rock': { src: '/img/cut/rock.png', alt: 'Чулуу', ...AI },
  'cut/bird': { src: '/img/cut/bird.png', alt: 'Шувуу', ...AI },
  'cut/butterfly': { src: '/img/cut/butterfly.png', alt: 'Эрвээхэй', ...AI },

  // --- Дүр зураг ---
  'scene/bunny-happy': photo('bunny-happy', 'Инээж буй Мишээл туулай'),
  'scene/bunny-sad': photo('bunny-sad', 'Гунигтай Мишээл туулай'),
  'scene/bunny-angry': photo('bunny-angry', 'Уурласан Мишээл туулай'),
  'scene/bunny-ball': photo('bunny-ball', 'Бөмбөгтэй Мишээл'),
  'scene/act-play': photo('act-play', 'Найзтайгаа тоглож буй Мишээл'),
  'scene/act-hug': photo('act-hug', 'Тэврэлдэж буй Мишээл ба бамбарууш'),
  'scene/act-laugh': photo('act-laugh', 'Уйлж буй бамбаруушийг хараад инээж буй Мишээл'),
  'scene/friend-crying': photo('friend-crying', 'Уйлж буй бамбарууш'),
  'scene/broke': photo('scene-broke', 'Тоглоомыг эвдчихсэн дүр зураг'),
  'scene/gift-flower': photo('scene-gift', 'Цэцэг өгч буй дүр зураг'),
  'scene/icon-thanks': photo('icon-thanks', 'Зүрхтэй туулай'),
  'scene/icon-sorry': photo('icon-sorry', 'Уучлаарай гэж буй туулай'),
  'scene/bunny-gift': scene('bunny-gift', 'Бэлэг авсан Мишээл'),
  'scene/bunny-blocks': scene('bunny-blocks', 'Цамхаг нурсан Мишээл'),
  'scene/bunny-ball-missing': scene('bunny-ball-missing', 'Бөмбөгөө хайж буй Мишээл'),
  'scene/meadow': scene('meadow', 'Цэлмэг ногоон зүлэг'),

  // --- Гарын авлагын тоглоомын нүүр ---
  'game/feelings': { ...photo('bunny-happy', 'Миний сэтгэл'), license: 'Project asset', source: 'AI-generated' },
  'game/manners': { ...photo('icon-thanks', 'Баярлалаа, уучлаарай'), license: 'Project asset', source: 'AI-generated' },
  'game/hidden': { ...photo('game-hidden', 'Нуугдсан эрдэнэ'), license: 'Project asset', source: 'AI-generated' },
  'game/flashlight': { ...photo('game-flashlight', 'Гэрлээр хайх'), license: 'Project asset', source: 'AI-generated' },
  'game/differences': { ...photo('game-differences', 'Ялгаатайг ол'), license: 'Project asset', source: 'AI-generated' },
  'game/farm': { ...photo('game-farm', 'Миний ферм'), license: 'Project asset', source: 'AI-generated' },
  'game/market': { ...photo('game-market', 'Зах дээр ярилцъя'), license: 'Project asset', source: 'AI-generated' },
  'game/ger': { ...photo('game-ger', 'Гэр барья'), license: 'Project asset', source: 'AI-generated' },
  'game/soundmatch': { ...photo('game-soundmatch', 'Дууг таа'), license: 'Project asset', source: 'AI-generated' },
  'game/firstletter': { ...photo('game-firstletter', 'Эхний авиаг ол'), license: 'Project asset', source: 'AI-generated' },
  'game/story': { ...photo('game-story', 'Үлгэр сонсоод дүр сонго'), license: 'Project asset', source: 'AI-generated' },
  'game/memory': { ...photo('game-memory', 'Хос олох'), license: 'Project asset', source: 'AI-generated' },
  'game/pattern': { ...photo('game-pattern', 'Дараагийнх нь юу вэ'), license: 'Project asset', source: 'AI-generated' },
  'game/shapes': { ...photo('game-shapes', 'Хэлбэрт тохируул'), license: 'Project asset', source: 'AI-generated' },
  'game/coloring': { ...photo('game-coloring', 'Өнгө оруулъя'), license: 'Project asset', source: 'AI-generated' },
  'game/scenebuilder': { ...photo('game-scenebuilder', 'Миний дүр зураг'), license: 'Project asset', source: 'AI-generated' },
  'game/storybuilder': { ...photo('game-storybuilder', 'Өөрийн үлгэрээ бүтээ'), license: 'Project asset', source: 'AI-generated' },
};

// Дууны бичлэгүүд (лицензийн дэлгэрэнгүй: public/audio/animals/CREDITS.md)
export const SOUNDS = {
  'sound/cow': { src: '/audio/animals/cow.ogg', ...WIKI('File:Mudchute cow 1.ogg', 'CC BY-SA 3.0') },
  'sound/cat': { src: '/audio/animals/cat.ogg', ...WIKI('File:Maullido de gata hembra joven.ogg', 'CC0') },
  'sound/dog': { src: '/audio/animals/dog.ogg', ...WIKI('File:Barking of a dog.ogg', 'CC BY-SA 3.0') },
  'sound/bird': { src: '/audio/animals/bird.mp3', ...WIKI('File:Bird chirp 2 (Gravity Sound).mp3', 'CC BY 4.0') },
};

/** Бүртгэлээс зураг авна. Байхгүй id бол шууд алдаа — чимээгүй хоосон зураг гарахгүй. */
export function asset(id) {
  const hit = ASSETS[id];
  if (!hit) throw new Error(`asset(): «${id}» бүртгэлд байхгүй`);
  return hit;
}

export function sound(id) {
  const hit = SOUNDS[id];
  if (!hit) throw new Error(`sound(): «${id}» бүртгэлд байхгүй`);
  return hit;
}

/** Бүртгэлийн id-аас public/ доторх файлын зам. */
export function fileOf(entry) {
  return `public${entry.src}`;
}
