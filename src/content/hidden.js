// «Нуугдсан эрдэнэ» — дүр зургийн объектууд координат (x, y), хэмжээ (w) ба
// давхарга (z)-тайгаар л тодорхойлогдоно. Байрлалын үг (ард, дээр) эндээс
// ТООЦООЛОГДОЖ автоматаар гарна — гараар бичихгүй.
//
//   x, y, w  — дүр зургийн өргөний хувиар (y нь өндрийн хувь)
//   ratio    — зургийн өндөр/өргөн (тайрсан PNG-ийн бодит харьцаа)
//   z        — давхарга; их байх тусам урд
//   trunk    — модны их биеийн хэсэг (объектын хэмжээний хувиар)

export const HIDDEN_SCENE = {
  background: 'scene/meadow',
  aspect: 4 / 3,
  objects: [
    // Модны дүрс (мөчир + их бие) бүхэлдээ халхална — хүүхэд модыг бүтнээр хардаг.
    { id: 'tree', asset: 'cut/tree', label: 'Мод', x: 34, y: 38, w: 32, ratio: 376 / 330, z: 2, hide: 'silhouette', trunk: { wFrac: 0.18, hFrac: 0.38 } },
    { id: 'rabbit', asset: 'cut/rabbit', label: 'Туулай', x: 18, y: 34, w: 13, ratio: 404 / 225, z: 1 },
    { id: 'ball', asset: 'cut/ball', label: 'Бөмбөг', x: 64, y: 84, w: 9, ratio: 382 / 401, z: 1 },
    { id: 'rock', asset: 'cut/rock', label: 'Чулуу', x: 80, y: 74, w: 14, ratio: 257 / 298, z: 1 },
    { id: 'bird', asset: 'cut/bird', label: 'Шувуу', x: 80, y: 64, w: 10, ratio: 360 / 289, z: 3 },
    { id: 'butterfly', asset: 'cut/butterfly', label: 'Эрвээхэй', x: 62, y: 12, w: 9, ratio: 294 / 361, z: 3 },
  ],
};

/** «ард» гэж хэлэхийн тулд урд талын объект халхах ёстой хамгийн бага хэсэг. */
export const MIN_OCCLUSION = 0.35;
export const MAX_OCCLUSION = 0.7;

/** Объектын тэгш өнцөгт (өргөний нэгжээр). */
export function box(obj, aspect = HIDDEN_SCENE.aspect) {
  const w = obj.w;
  const h = w * (obj.ratio ?? 1);
  const k = 1 / aspect; // 1% өндөр = k% өргөн
  const cy = obj.y * k;
  return { x0: obj.x - w / 2, x1: obj.x + w / 2, y0: cy - h / 2, y1: cy + h / 2, w, h };
}

/** Модны их биеийн тэгш өнцөгт. */
export function trunkBox(obj, aspect = HIDDEN_SCENE.aspect) {
  if (!obj.trunk) return box(obj, aspect);
  const b = box(obj, aspect);
  const tw = b.w * obj.trunk.wFrac;
  const th = b.h * obj.trunk.hFrac;
  const cx = (b.x0 + b.x1) / 2;
  return { x0: cx - tw / 2, x1: cx + tw / 2, y0: b.y1 - th, y1: b.y1, w: tw, h: th };
}

function overlapArea(a, b) {
  const w = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
  const h = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
  return w > 0 && h > 0 ? w * h : 0;
}

/**
 * Объект ямар байрлалд байгааг ГЕОМЕТРЭЭС гаргана.
 * Буцаах утга: { word: 'ард' | 'дээр', ref: объект, ratio } эсвэл null.
 */
export function relation(target, scene = HIDDEN_SCENE) {
  const t = box(target, scene.aspect);
  let behind = null;
  let above = null;

  for (const other of scene.objects) {
    if (other.id === target.id) continue;
    const coversWhole = other.hide === 'silhouette';
    const o = other.z > target.z && other.trunk && !coversWhole ? trunkBox(other, scene.aspect) : box(other, scene.aspect);
    const ratio = overlapArea(t, o) / (t.w * t.h);

    if (other.z > target.z && ratio >= MIN_OCCLUSION) {
      if (!behind || ratio > behind.ratio) behind = { word: 'ард', ref: other, ratio };
    }

    if (other.z < target.z) {
      const horizontal = Math.min(t.x1, o.x1) - Math.max(t.x0, o.x0);
      const aboveTarget = t.y1 <= (o.y0 + o.y1) / 2 && (t.y0 + t.y1) / 2 < (o.y0 + o.y1) / 2;
      const touching = t.y1 > o.y0 - o.h * 0.15;
      if (horizontal > t.w * 0.25 && aboveTarget && touching) {
        if (!above || horizontal > above.ratio) above = { word: 'дээр', ref: other, ratio: horizontal / t.w };
      }
    }
  }

  return behind || above || null;
}

/**
 * Даалгаварууд: объект + өгүүлбэрийн хэлбэр.
 * `groundPhrase` нь геометрийн хамаарал байхгүй үед л хэрэглэгдэнэ.
 */
export const HIDDEN_TASKS = [
  { id: 'h1', objectId: 'rabbit', accusative: 'туулайг', refGenitive: 'модны' },
  { id: 'h2', objectId: 'bird', accusative: 'шувууг', refGenitive: 'чулууны' },
  { id: 'h3', objectId: 'ball', accusative: 'бөмбөгийг', groundPhrase: 'Зүлгэн дээр' },
];

export const HIDDEN_FOUND = {
  h1: 'Тийм ээ! Туулай модны ард байна.',
  h2: 'Сайн байна! Шувуу чулууны дээр сууж байна.',
  h3: 'Оллоо! Бөмбөг зүлгэн дээр байна.',
};

export const HIDDEN_RETRY = {
  h1: 'Модны их биений цаанаас хараарай.',
  h2: 'Саарал чулууны оройг хараарай.',
  h3: 'Ногоон зүлгээр дахин хайж үзээрэй.',
};

const cap = (text) => text.charAt(0).toUpperCase() + text.slice(1);

/** Даалгаварын асуултын өгүүлбэр — байрлалын үг геометрээс гарна. */
export function taskPrompt(task, scene = HIDDEN_SCENE) {
  const object = scene.objects.find((o) => o.id === task.objectId);
  const rel = relation(object, scene);
  if (rel) return cap(`${task.refGenitive} ${rel.word} байгаа ${task.accusative} олж өгөөч.`);
  if (task.groundPhrase) return `${task.groundPhrase} байгаа ${task.accusative} олж өгөөч.`;
  return cap(`${task.accusative} олж өгөөч.`);
}

/** Тоглоомын бүх үе (валидаци болон render-д). */
export function hiddenRounds(scene = HIDDEN_SCENE) {
  return HIDDEN_TASKS.map((task) => ({
    ...task,
    prompt: taskPrompt(task, scene),
    found: HIDDEN_FOUND[task.id],
    retry: HIDDEN_RETRY[task.id],
  }));
}
