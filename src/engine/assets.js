// Зураг/дуу бэлтгэх: 1MB хязгаар, PNG/JPG/WEBP, EXIF/GPS устгах, дуу ≤10 сек.
// Canvas/File API нь зөвхөн хөтчид ажиллана — тестэд зөвхөн цэвэр функцууд.

export const ALLOW_TEACHER_UPLOADS = import.meta.env?.VITE_ALLOW_TEACHER_UPLOADS !== 'false';
export const MAX_IMAGE_BYTES = 1024 * 1024;
export const MAX_AUDIO_MS = 10_000;
export const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
export const MAX_EDGE = 1024;

export function dataUrlBytes(url) {
  const text = String(url || '');
  const comma = text.indexOf(',');
  if (comma < 0) return text.length;
  const base64 = text.slice(comma + 1);
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((base64.length * 3) / 4) - padding);
}

export function isAllowedImageType(type) {
  return IMAGE_TYPES.includes(String(type || '').toLowerCase());
}

export function validateImageMeta({ type, bytes }) {
  if (!isAllowedImageType(type)) return { ok: false, code: 'image.type', message: 'PNG, JPG эсвэл WEBP зураг сонгоно уу.' };
  if (!Number.isFinite(Number(bytes)) || Number(bytes) <= 0) {
    return { ok: false, code: 'image.empty', message: 'Зураг хоосон байна.' };
  }
  if (Number(bytes) > MAX_IMAGE_BYTES) {
    return { ok: false, code: 'image.size', message: 'Зураг 1MB-ээс бага байх ёстой.' };
  }
  return { ok: true, code: '', message: '' };
}

export function validateAudioMeta({ durationMs }) {
  const ms = Number(durationMs);
  if (!Number.isFinite(ms) || ms <= 0) return { ok: false, code: 'audio.empty', message: 'Дуу хоосон байна.' };
  if (ms > MAX_AUDIO_MS) return { ok: false, code: 'audio.long', message: 'Дуу 10 секундээс богино байх ёстой.' };
  return { ok: true, code: '', message: '' };
}

// Детерминик asset id — ижил агуулга нэг л удаа хадгалагдана.
export function assetId(seed) {
  const text = String(seed || '');
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  const a = (hash >>> 0).toString(16).padStart(8, '0');
  let hash2 = 0x811c9dc5;
  for (let i = text.length - 1; i >= 0; i -= 1) {
    hash2 ^= text.charCodeAt(i);
    hash2 = Math.imul(hash2, 0x01000193);
  }
  const b = (hash2 >>> 0).toString(16).padStart(8, '0');
  return `a_${a}${b}`.slice(0, 20);
}

// Зургийг ≤1024px болгож, canvas-аар дахин кодлож EXIF/GPS-ийг устгана.
export async function compressImage(file, { maxBytes = MAX_IMAGE_BYTES, quality = 0.82, maxEdge = MAX_EDGE } = {}) {
  const meta = validateImageMeta({ type: file?.type, bytes: file?.size });
  if (!meta.ok) return { ok: false, ...meta };
  if (typeof document === 'undefined') return { ok: false, code: 'image.env', message: 'Хөтөч шаардлагатай.' };

  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close?.();

  let type = file.type === 'image/png' ? 'image/png' : 'image/webp';
  let q = quality;
  let url = canvas.toDataURL(type, q);
  while (dataUrlBytes(url) > maxBytes && q > 0.4) {
    q -= 0.12;
    url = canvas.toDataURL(type, q);
  }
  if (dataUrlBytes(url) > maxBytes && type !== 'image/jpeg') {
    type = 'image/jpeg';
    url = canvas.toDataURL(type, 0.7);
  }
  const bytes = dataUrlBytes(url);
  if (bytes > maxBytes) {
    return {
      ok: false,
      code: 'image.size',
      message: `Зургийг ${Math.round(maxBytes / 1024)}KB болгож багасгаж чадсангүй. Жижиг зураг сонгоно уу.`,
    };
  }
  return { ok: true, url, bytes, w, h, type };
}

// Дууны үргэлжлэх хугацааг хэмжиж шалгана.
export async function probeAudio(file) {
  if (typeof document === 'undefined' || typeof URL === 'undefined') {
    return { ok: false, code: 'audio.env', message: 'Хөтөч шаардлагатай.' };
  }
  const url = URL.createObjectURL(file);
  try {
    const durationMs = await new Promise((resolve, reject) => {
      const audio = document.createElement('audio');
      audio.preload = 'metadata';
      audio.onloadedmetadata = () => resolve(Math.round(audio.duration * 1000));
      audio.onerror = () => reject(new Error('audio'));
      audio.src = url;
    });
    return { ...validateAudioMeta({ durationMs }), durationMs };
  } catch {
    return { ok: false, code: 'audio.read', message: 'Дууг уншиж чадсангүй.' };
  } finally {
    URL.revokeObjectURL(url);
  }
}
