// Байрлалын үг ↔ координат. Багш гараар текст бичихгүй — өгөгдлөөс автоматаар.
// Координат нь сцены талбайн хувь (0–100), х/у нь объектын ТӨВ.
// z нь гүн: их байх тусам үзэгч рүү ойр (урд).

export const POSITION_WORDS = ['дээр', 'доор', 'хажууд', 'зүүн', 'баруун', 'ард', 'урд'];

export const DEPTH_WORDS = new Set(['ард', 'урд']);

export const WORD_PHRASE = {
  дээр: 'дээр',
  доор: 'доор',
  хажууд: 'хажууд',
  зүүн: 'зүүн талд',
  баруун: 'баруун талд',
  ард: 'ард',
  урд: 'урд',
};

export function isPositionWord(word) {
  return POSITION_WORDS.includes(String(word || ''));
}

const VOWELS = 'аэиоөуүяеёю';
const FRONT = 'эөүи';

// Хэлзүйн эзэмшихын тийн ялгал — энгийн дүрэм. Хэл шинжлэлийн баталгаажуулалт хэрэгтэй.
export function genitive(word) {
  const text = String(word || '').trim();
  if (!text) return '';
  const last = text.slice(-1).toLowerCase();
  if (last === 'ь') return `${text.slice(0, -1)}ийн`;
  if (FRONT.includes(last)) return `${text}ний`;
  if ('аоуя'.includes(last)) return `${text}ны`;
  if (last === 'н') return `${text}ы`;
  const lastVowel = [...text].reverse().find((ch) => VOWELS.includes(ch.toLowerCase()));
  const front = lastVowel ? FRONT.includes(lastVowel.toLowerCase()) : false;
  return `${text}${front ? 'ийн' : 'ын'}`;
}

export function rectOf(item, fallbackSize = 20) {
  const w = Number(item?.w) > 0 ? Number(item.w) : fallbackSize;
  const h = Number(item?.h) > 0 ? Number(item.h) : fallbackSize;
  return {
    left: Number(item?.x) - w / 2,
    right: Number(item?.x) + w / 2,
    top: Number(item?.y) - h / 2,
    bottom: Number(item?.y) + h / 2,
  };
}

export function rectsOverlap(a, b) {
  const r1 = rectOf(a);
  const r2 = rectOf(b);
  return r1.left < r2.right && r1.right > r2.left && r1.top < r2.bottom && r1.bottom > r2.top;
}

// Дээр/доор нь босоо давхцал шаардахгүй — зөвхөн хэвтээ тэнхлэгээр давхцана.
function horizontalOverlap(a, b) {
  const r1 = rectOf(a);
  const r2 = rectOf(b);
  return r1.left < r2.right && r1.right > r2.left;
}

// Аль үг тухайн хоёр объектын байрлалд тохирохыг буцаана.
export function computePosition(anchor, target, { tolerance = 4 } = {}) {
  if (!anchor || !target) return '';
  const ax = Number(anchor.x);
  const ay = Number(anchor.y);
  const bx = Number(target.x);
  const by = Number(target.y);
  if (![ax, ay, bx, by].every(Number.isFinite)) return '';

  const az = Number(anchor.z) || 0;
  const bz = Number(target.z) || 0;
  if (Math.abs(bz - az) > 0.01) return bz > az ? 'урд' : 'ард';

  if (horizontalOverlap(anchor, target) && by < ay - tolerance) return 'дээр';
  if (horizontalOverlap(anchor, target) && by > ay + tolerance) return 'доор';
  if (bx < ax - tolerance) return 'зүүн';
  if (bx > ax + tolerance) return 'баруун';
  return 'хажууд';
}

// "Бөмбөг ширээний дээр байна." — дуу болон дэлгэцийн текстэд.
export function describePosition(anchor, target, word) {
  const pos = word || computePosition(anchor, target);
  if (!pos) return '';
  const owner = anchor?.label ? `${genitive(anchor.label)} ` : '';
  const subject = target?.label ? `${target.label} ` : '';
  return `${subject}${owner}${WORD_PHRASE[pos] || pos} байна`.replace(/\s+/g, ' ').trim();
}
