// Нэг өгөгдлийн схем — бэлэн 17 тоглоом ба багшийн тоглоом ижил хэлбэртэй.
// Хөдөлгүүр зөвхөн энэ схемийг уншина (template нь T1–T7).

export const SCHEMA_VERSION = 1;

export const TEMPLATES = {
  T1: { id: 'T1', name: 'Зөвийг сонго', kinds: ['pick'], rounds: '1–2', blurb: '2–3 зургийн нэг зөв хариулт' },
  T2: { id: 'T2', name: 'Ол', kinds: ['find'], rounds: '1–2', blurb: 'Сценаас объект ол, байрлалын үг' },
  T3: { id: 'T3', name: 'Хосло', kinds: ['match'], rounds: '1', blurb: 'Зүүн–баруун хосыг холбо' },
  T4: { id: 'T4', name: 'Дараалал', kinds: ['sequence'], rounds: '1', blurb: 'Алхмуудыг зөв дараалалд' },
  T5: { id: 'T5', name: 'Хос мод', kinds: ['pairs'], rounds: '1', blurb: 'Ижил хөзрийг нээж хосло' },
  T6: { id: 'T6', name: 'Хэлээрэй', kinds: ['say'], rounds: '1–2', blurb: 'Дуугаар хариулах дэг журам' },
  T7: { id: 'T7', name: 'Бүтээ', kinds: ['creative'], rounds: '1', blurb: 'Будах, сцен бүтээх, үлгэр' },
};

export function emptyRound(templateId) {
  const base = { id: `r_${Date.now().toString(36)}` };
  switch (templateId) {
    case 'T1':
      return { ...base, kind: 'pick', speech: '', choices: [], answerId: '' };
    case 'T2':
      return { ...base, kind: 'find', scene: { background: '', items: [] }, targetId: '', anchorId: '', positionWord: '' };
    case 'T3':
      return { ...base, kind: 'match', scene: { background: '', items: [] }, pairs: [] };
    case 'T4':
      return { ...base, kind: 'sequence', steps: [] };
    case 'T5':
      return { ...base, kind: 'pairs', cards: [] };
    case 'T6':
      return { ...base, kind: 'say', speech: '', choices: [], answerId: '' };
    case 'T7':
      return { ...base, kind: 'creative', mode: 'scene', scene: { background: '', items: [] }, image: '', pages: [] };
    default:
      return base;
  }
}

export function emptyGame(templateId, { title = '', topic = '', teacherId = '', id = '' } = {}) {
  const template = TEMPLATES[templateId] ? templateId : 'T1';
  return {
    schema: SCHEMA_VERSION,
    id,
    teacherId,
    template,
    title: String(title).slice(0, 60),
    topic: String(topic).slice(0, 40),
    status: 'draft',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    rounds: [emptyRound(template)],
  };
}

// Хуучин/гараар бичсэн өгөгдлийг ижил хэлбэрт оруулна (уншихад алдаа гаргахгүй).
export function normalizeGame(raw, fallback = {}) {
  if (!raw || typeof raw !== 'object') return emptyGame(fallback.template || 'T1', fallback);
  const template = TEMPLATES[raw.template] ? raw.template : TEMPLATES[fallback.template] ? fallback.template : 'T1';
  return {
    schema: Number(raw.schema) || SCHEMA_VERSION,
    id: String(raw.id || fallback.id || ''),
    teacherId: String(raw.teacherId || fallback.teacherId || ''),
    template,
    title: String(raw.title || fallback.title || 'Тоглоом').slice(0, 60),
    topic: String(raw.topic || fallback.topic || '').slice(0, 40),
    status: raw.status === 'published' ? 'published' : 'draft',
    createdAt: raw.createdAt || new Date().toISOString(),
    updatedAt: raw.updatedAt || new Date().toISOString(),
    rounds: Array.isArray(raw.rounds) && raw.rounds.length ? raw.rounds : [emptyRound(template)],
  };
}

export function gameKey(templateId, index = 0) {
  return `t${String(templateId || 'T1').slice(1)}_${index}`;
}
