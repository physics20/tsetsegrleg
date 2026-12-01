// Тоглоомын дүрслэл: эможи бүрийг үүсгэсэн зурган дүрслэлтэй холбоно.
// Зураг байхгүй бол хуучин эможи хэвээр харагдана.

// Зургийн кэшийг шинэчлэх хувилбар (зураг солигдоход нэмэгдэнэ).
const VERSION = 4;

const FILES = {
  '🐰': 'rabbit',
  '🐻': 'bear',
  '🦊': 'fox',
  '🐼': 'panda',
  '🐸': 'frog',
  '🐥': 'chick',
  '🐱': 'cat',
  '🐈': 'cat',
  '🐶': 'dog',
  '🐕': 'dog',
  '🐦': 'bird',
  '🐄': 'cow',
  '🐔': 'hen',
  '🐭': 'mouse',
  '🐨': 'koala',
  '🦔': 'hedgehog',
  '🐟': 'fish',
  '🐬': 'dolphin',
  '🐢': 'turtle',
  '🦋': 'butterfly',
  '🐝': 'bee',
  '🐴': 'horse',
  '🌳': 'tree',
  '🪨': 'rock',
  '🌿': 'grass',
  '🌷': 'flower',
  '🌻': 'sunflower',
  '🍎': 'apple',
  '🍌': 'banana',
  '🥕': 'carrot',
  '🌽': 'corn',
  '☁️': 'cloud',
  '☀️': 'sun',
  '🌞': 'sun',
  '🌙': 'moon',
  '⭐': 'star',
  '🌊': 'wave',
  '🏔️': 'mountain',
  '⛺': 'tent',
  '⚽': 'ball',
  '🏠': 'house',
  '🚗': 'car',
  '🚌': 'bus',
  '🚲': 'bike',
  '🛴': 'scooter',
  '🤝': 'handshake',
  '🏃': 'running',
  '🍞': 'bread',
  '🩺': 'stethoscope',
  '🍳': 'pan',
  '✂️': 'scissors',
  '🧹': 'broom',
  '🧺': 'basket',
  '👟': 'shoe',
  '🪥': 'toothbrush',
  '🪙': 'coin',
  '🔨': 'hammer',
  '🧑‍⚕️': 'doctor',
  '👩‍🍳': 'chef',
  '🧱': 'brick',
  '🪵': 'wood',
  '🚪': 'door',
  '🧦': 'sock',
};

const COLORS = {
  '🔴': '#e35d5d',
  '🔵': '#4f8ef7',
  '🟡': '#ffd166',
  '🟢': '#74c69d',
  '🟠': '#ffa94d',
  '🟣': '#b39ddb',
};

export function hasArt(emoji) {
  return Boolean(FILES[emoji]);
}

/** Зургийн зам (байхгүй бол null) — дэвсгэр зураг болгон харуулахад. */
export function artSrc(emoji) {
  const file = FILES[emoji];
  return file ? `/img/art/${file}.jpg?v=${VERSION}` : null;
}

/**
 * Эможигийн оронд зурган дүрслэл буцаана.
 * Зураг байхгүй бол өмнөх шигээ эможи (`span.em`) буцаана.
 */
export function pic(emoji, { size = 1, alt = '' } = {}) {
  const file = FILES[emoji];
  if (file) {
    return `<img class="art-pic" src="/img/art/${file}.jpg?v=${VERSION}" alt="${alt}" draggable="false" loading="lazy" style="--pic:${size}" />`;
  }

  if (COLORS[emoji]) {
    return `<span class="color-dot" style="--dot:${COLORS[emoji]}" aria-hidden="true"></span>`;
  }

  if (emoji === '⭕') {
    return '<span class="ring-icon" aria-hidden="true"></span>';
  }

  return `<span class="em" style="--em:${size}">${emoji}</span>`;
}
