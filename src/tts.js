// Монгол хоолой: сервер дээр үүсгэсэн MP3-ыг тоглуулна.
// Файл байхгүй бол /api/tts-ээс үүсгүүлж, browser дээр кэшилнэ.

const cache = new Map();
let audio = null;
let runToken = 0;

export function hashText(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

function normalize(text) {
  return String(text).replace(/\s+/g, ' ').trim();
}

// Урт өгүүлбэрийг 240 тэмдэгтээс хэтрүүлэхгүй хэсгүүдэд хуваана.
export function splitText(text) {
  const clean = normalize(text);
  if (clean.length <= 240) return clean ? [clean] : [];

  const parts = [];
  let current = '';
  clean.split(/(?<=[.!?…])\s+/).forEach((sentence) => {
    if (!sentence) return;
    if (sentence.length > 240) {
      if (current) {
        parts.push(current);
        current = '';
      }
      for (let i = 0; i < sentence.length; i += 220) parts.push(sentence.slice(i, i + 220));
      return;
    }
    if ((current + ' ' + sentence).trim().length > 240) {
      parts.push(current);
      current = sentence;
    } else {
      current = `${current} ${sentence}`.trim();
    }
  });
  if (current) parts.push(current);
  return parts;
}

async function loadAudio(part) {
  const hit = cache.get(part);
  if (hit) return hit;

  const hash = hashText(part);
  const candidates = [`/audio/${hash}.mp3`, `/api/tts?text=${encodeURIComponent(part)}`];

  for (const url of candidates) {
    try {
      const res = await fetch(url);
      if (!res.ok) continue;
      const type = res.headers.get('content-type') || '';
      if (!type.includes('audio')) continue;
      const blob = await res.blob();
      if (blob.size < 500) continue;
      const objectUrl = URL.createObjectURL(blob);
      cache.set(part, objectUrl);
      return objectUrl;
    } catch {
      /* дараагийн эх сурвалж */
    }
  }

  throw new Error('tts unavailable');
}

function playUrl(url, token) {
  return new Promise((resolve, reject) => {
    if (token !== runToken) {
      resolve();
      return;
    }
    const el = new Audio(url);
    el.volume = 1;
    audio = el;
    el.onended = () => {
      if (audio === el) audio = null;
      resolve();
    };
    el.onerror = () => {
      if (audio === el) audio = null;
      reject(new Error('audio error'));
    };
    el.play().catch(reject);
  });
}

export function stopTts() {
  runToken += 1;
  if (audio) {
    try {
      audio.pause();
    } catch {
      /* зогсоох боломжгүй */
    }
    audio = null;
  }
}

export async function speakMongolian(text) {
  const token = ++runToken;
  const parts = splitText(text);

  for (const part of parts) {
    if (token !== runToken) return;
    const url = await loadAudio(part);
    if (token !== runToken) return;
    await playUrl(url, token);
  }
}

