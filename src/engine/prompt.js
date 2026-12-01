// Дуу/дэлгэцийн текст — өгөгдлөөс автоматаар. Багш гараар бичихгүй.

import { describePosition, isPositionWord } from './position.js';

export const TEMPLATE_LABELS = {
  T1: 'Зөвийг сонго',
  T2: 'Ол',
  T3: 'Хосло',
  T4: 'Дараалал',
  T5: 'Хос мод',
  T6: 'Хэлээрэй',
  T7: 'Бүтээ',
};

export const INSTRUCTIONS = {
  T1: 'Зөв хариултыг сонго.',
  T2: 'Зурган дотроос ол.',
  T3: 'Хосыг холбо.',
  T4: 'Зөв дарааллаар эвлүүл.',
  T5: 'Хоёр ижил зургийг ол.',
  T6: 'Чанга дуудаж хэл.',
  T7: 'Өөрийнхөө бүтээлийг хий.',
};

const SKIP_NAMES = new Set(['removebg', 'img', 'image', 'photo']);

export function wordCount(text) {
  return String(text || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

export function itemLabel(item) {
  const label = String(item?.label || '').trim();
  if (label) return label;
  const alt = String(item?.alt || '').trim();
  return alt && !SKIP_NAMES.has(alt.toLowerCase()) ? alt : '';
}

export function itemById(list, id) {
  return (Array.isArray(list) ? list : []).find((item) => item && item.id === id) || null;
}

// Нэг үеийн дуулах/унших текст.
export function roundSpeech(templateId, round) {
  if (!round) return '';
  const explicit = String(round.speech || '').trim();
  if (explicit) return explicit;

  if (templateId === 'T2' && round.targetId) {
    const target = itemLabel(itemById(round.scene?.items, round.targetId));
    if (target) return `${target} хаана байна?`;
  }

  if (templateId === 'T2' && isPositionWord(round.positionWord)) {
    const anchor = itemLabel(itemById(round.scene?.items, round.anchorId));
    const target = itemLabel(itemById(round.scene?.items, round.targetId));
    if (anchor && target) return `${target} ${anchor} дээр байна уу?`;
  }

  if ((templateId === 'T1' || templateId === 'T6') && Array.isArray(round.choices)) {
    const correct = round.choices.find((c) => c && c.id === round.answerId);
    const answer = itemLabel(correct);
    if (answer) return `${answer}`;
  }

  // Сонголт/хариултгүй бол T1/T6-д дуулах текст үүсэхгүй (заавар нь дуу биш).
  if (templateId === 'T1' || templateId === 'T6') return '';

  if (templateId === 'T7') {
    const anchor = itemLabel(itemById(round.scene?.items, round.anchorId));
    const target = itemLabel(itemById(round.scene?.items, round.targetId));
    if (anchor && target && isPositionWord(round.positionWord)) {
      return describePosition(anchor, target, round.positionWord);
    }
    return 'Өөрийнхөө бүтээлийг хий.';
  }

  return INSTRUCTIONS[templateId] || '';
}

export function instructionFor(templateId) {
  return INSTRUCTIONS[templateId] || '';
}

// Бүх тоглоомын дууны дараалал (TTS багц үүсгэхэд).
export function gameSpeech(game) {
  const rounds = Array.isArray(game?.rounds) ? game.rounds : [];
  return rounds.map((round) => roundSpeech(game?.template, round));
}
