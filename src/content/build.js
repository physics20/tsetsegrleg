// «Миний дүр зураг» ба «Өөрийн үлгэрээ бүтээ» — газар, дүр, үйл явдлын слотууд.
// Үлгэрийн өгүүлбэр нь сонгосон слотуудын `loc` ба `verb`-ээс АВТОМАТААР үүснэ;
// гараар бичсэн үлгэр байхгүй. Үйл явдал бүр төгсгөлийн төлөвтэй (`end`):
//   'outside' — дүр гадаа дуусна → нэг л удаа гэртээ харина
//   'home'    — дүр гэртээ дуусна → «гэртээ харив» нэмэгдэхгүй
// Тиймээс нэг үлгэрт хоёр дахь байрлалын өөрчлөлт орохгүй.

export const PLACES = [
  { id: 'forest', name: 'Ой', loc: 'ойд', asset: 'scene/forest' },
  { id: 'sea', name: 'Далай', loc: 'далай дэргэд', asset: 'scene/sea' },
  { id: 'steppe', name: 'Тал', loc: 'талд', asset: 'scene/steppe' },
];

export const STORY_HEROES = [
  { id: 'rabbit', subject: 'туулай', name: 'Туулай', asset: 'art/rabbit' },
  { id: 'bear', subject: 'бамбарууш', name: 'Бамбарууш', asset: 'art/bear' },
  { id: 'fox', subject: 'үнэг', name: 'Үнэг', asset: 'art/fox' },
];

export const STORY_EVENTS = [
  {
    id: 'ball',
    name: 'Бөмбөгөө олов',
    asset: 'art/ball',
    verb: 'бөмбөгөө олж, хамт тоглов',
    end: 'outside',
    closing: 'Тэгээд баяртайгаар гэртээ харив.',
  },
  {
    id: 'friend',
    name: 'Найзтайгаа танилцав',
    asset: 'art/handshake',
    verb: 'шинэ найзтайгаа танилцаж, хамт тоглов',
    end: 'outside',
    closing: 'Тэгээд баяртайгаар гэртээ харив.',
  },
  {
    id: 'flower',
    name: 'Цэцэг олов',
    asset: 'art/flower',
    verb: 'үзэсгэлэнтэй цэцэг олж, үнэрлэв',
    end: 'outside',
    closing: 'Тэгээд цэцгээ гэртээ аваачив.',
  },
];

/** Сонгосон слотуудаас үлгэрийн өгүүлбэрүүдийг үүсгэнэ. */
export function buildStory({ hero, place, event }) {
  const lines = [
    `Нэг удаа нэг ${hero.subject} ${place.loc} амьдардаг байв.`,
    `Нэг өдөр тэр ${event.verb}.`,
  ];
  if (event.end !== 'home' && event.closing) lines.push(event.closing);
  return lines;
}

/** Бүх дүр × газар × үйл явдлын хослол (валидацид). */
export function allStories() {
  const out = [];
  for (const hero of STORY_HEROES) {
    for (const place of PLACES) {
      for (const event of STORY_EVENTS) {
        out.push({ hero, place, event, lines: buildStory({ hero, place, event }) });
      }
    }
  }
  return out;
}
