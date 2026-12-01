import { sfx, speak, stopSpeech } from './audio.js';
import { burst } from './effects.js';

// Хөтлөгч дүр: «Мишээл» туулай. Тоглоом бүрийн зааврыг 3 төрлийн үзэгчдэд хүргэнэ.
const SEEN_KEY = 'misheel-demos-v1';
const HOST = { name: 'Мишээл', art: '/img/hero.jpg' };

const step = (art, say, extra = {}) => ({ art, say, ...extra });

const AUDIENCES = {
  child: { id: 'child', label: 'Хүүхэд', emoji: '🧒', length: '20–40 сек' },
  parent: { id: 'parent', label: 'Эцэг эх', emoji: '👨‍👩‍👧', length: '1–2 мин' },
  teacher: { id: 'teacher', label: 'Багш', emoji: '👩‍🏫', length: '2–3 мин' },
};

export const DEMO_AUDIENCES = Object.values(AUDIENCES);

export const DEMOS = {
  feelings: {
    steps: [
      step('<span class="demo-em">😊</span><span class="demo-em">😢</span>', 'Зургийг хараад, ямар сэтгэл байгааг ол.'),
      step('<span class="demo-em xl">😊</span>', 'Инээж байвал баяртай царай.', { tap: true }),
      step('<span class="demo-em xl">⭐</span>', 'Зөвийг сонгоход од авна. Оролдоорой!', { win: true }),
    ],
  },
  manners: {
    steps: [
      step('<span class="demo-em">🧒</span><span class="demo-em">🍬</span>', 'Найздаа туслахад юу гэж хэлэх вэ?'),
      step('<span class="demo-em xl">💬</span>', '«Баярлалаа» гэж хэлээрэй.', { tap: true }),
      step('<span class="demo-em xl">💝</span>', 'Сайхан үг хэлэхэд бүгд баярлана.', { win: true }),
    ],
  },
  hidden: {
    steps: [
      step('<span class="demo-em">🪑</span><span class="demo-em">🎁</span>', 'Эрдэнэ хаана нуугдсаныг ол.'),
      step('<span class="demo-em xl">⬆️</span>', 'Дээр, доор, хажууд гэж сонсоод хай.', { tap: true }),
      step('<span class="demo-em xl">🎁</span>', 'Олбол од авна.', { win: true }),
    ],
  },
  flashlight: {
    steps: [
      step('<span class="demo-em">🌑</span><span class="demo-em">🔦</span>', 'Харанхуй өрөөг гэрлээр шалга.'),
      step('<span class="demo-em xl">🔦</span>', 'Гэрлээ хөдөлгөж дүрсийг ол.', { tap: true }),
      step('<span class="demo-em xl">🖼️</span>', 'Олдсон дүрс гэрэлтэнэ.', { win: true }),
    ],
  },
  differences: {
    steps: [
      step('<span class="demo-em">🖼️</span><span class="demo-em">🖼️</span>', 'Хоёр зургийг харьцуул.'),
      step('<span class="demo-em xl">🔍</span>', 'Ялгаатай хэсгийг дар.', { tap: true }),
      step('<span class="demo-em xl">⭐</span>', 'Гурван ялгааг олбол од авна.', { win: true }),
    ],
  },
  farm: {
    steps: [
      step('<span class="demo-em">🐄</span><span class="demo-em">🥕</span><span class="demo-em">🌾</span>', 'Амьтан бүрд зөв хоол өг.'),
      step('<span class="demo-em xl">🐄</span>', 'Үхэр өвс, туулай лууван иднэ.', { tap: true }),
      step('<span class="demo-em xl">🔢</span>', 'Дараа нь хэд байгааг тоол.', { win: true }),
    ],
  },
  market: {
    steps: [
      step('<span class="demo-em">🧺</span><span class="demo-em">🍎</span><span class="demo-em">🥛</span>', 'Зах дээр хүнс худалдаж ав.'),
      step('<span class="demo-em xl">🍎</span>', 'Хүнсний нэрийг сонсоод ол.', { tap: true }),
      step('<span class="demo-em xl">⭐</span>', 'Зөв хүнс өгвөл од авна.', { win: true }),
    ],
  },
  ger: {
    steps: [
      step('<span class="demo-em">🏕️</span>', 'Гэрийн хэсгүүдийг дарааллаар нь барь.'),
      step('<span class="demo-em xl">🧱</span>', 'Эхлээд хана, дараа нь унь.', { tap: true }),
      step('<span class="demo-em xl">🎉</span>', 'Гэр бэлэн болоход баярлана.', { win: true }),
    ],
  },
  soundmatch: {
    steps: [
      step('<span class="demo-em">👂</span><span class="demo-em">🔊</span>', 'Дууг сонсоод хэнийх болохыг таа.'),
      step('<span class="demo-em xl">🐄</span>', 'Дуу гаргасан амьтныг дар.', { tap: true }),
      step('<span class="demo-em xl">⭐</span>', 'Зөв таавал од авна.', { win: true }),
    ],
  },
  firstletter: {
    steps: [
      step('<span class="demo-em">🔤</span><span class="demo-em">🐫</span>', 'Зургийн эхний авиаг ол.'),
      step('<span class="demo-em xl">Т</span>', 'Тэмээ — «Т».', { tap: true }),
      step('<span class="demo-em xl">⭐</span>', 'Зөв авиаг сонгоорой.', { win: true }),
    ],
  },
  story: {
    steps: [
      step('<span class="demo-em xl">📖</span>', 'Үлгэрийг сонс.'),
      step('<span class="demo-em">🐰</span><span class="demo-em">🦊</span>', 'Хэн гарсныг сана.', { tap: true }),
      step('<span class="demo-em xl">⭐</span>', 'Дүрээ сонгоход од авна.', { win: true }),
    ],
  },
  memory: {
    steps: [
      step('<span class="demo-em">🃏</span><span class="demo-em">🃏</span>', 'Картуудыг нээж хар.'),
      step('<span class="demo-em">🐰</span><span class="demo-em">🐰</span>', 'Ижил хосыг ол.', { tap: true }),
      step('<span class="demo-em xl">⭐</span>', 'Бүх хосыг олбол од авна.', { win: true }),
    ],
  },
  pattern: {
    steps: [
      step('<span class="demo-em">🔴</span><span class="demo-em">🔵</span><span class="demo-em">🔴</span><span class="demo-em">🔵</span><span class="demo-em">❓</span>', 'Дарааллыг хар.'),
      step('<span class="demo-em xl">🔴</span>', 'Улаан, цэнхэр, улаан, цэнхэр… дараагийнх нь улаан.', { tap: true }),
      step('<span class="demo-em xl">⭐</span>', 'Зөв дүрсийг сонгоорой.', { win: true }),
    ],
  },
  shapes: {
    steps: [
      step('<span class="demo-em">🔺</span><span class="demo-em">🔵</span><span class="demo-em">⬛</span>', 'Хэлбэрийг нэрлэнэ.'),
      step('<span class="demo-em xl">🔺</span>', 'Тохирох нүхэнд нь хий.', { tap: true }),
      step('<span class="demo-em xl">⭐</span>', 'Бүгд орвол од авна.', { win: true }),
    ],
  },
  coloring: {
    steps: [
      step('<span class="demo-em">🎨</span><span class="demo-em">🌼</span>', 'Өнгөө сонго.'),
      step('<span class="demo-em xl">🖌️</span>', 'Цэцгийг буд.', { tap: true }),
      step('<span class="demo-em xl">⭐</span>', 'Бэлэн болоход од авна.', { win: true }),
    ],
  },
  scenebuilder: {
    steps: [
      step('<span class="demo-em xl">🏞️</span>', 'Газраа сонго.'),
      step('<span class="demo-em">🐰</span><span class="demo-em">🌳</span>', 'Амьтдаа байрлуул.', { tap: true }),
      step('<span class="demo-em xl">⭐</span>', 'Өөрийн дүр зургаа бүтээ.', { win: true }),
    ],
  },
  storybuilder: {
    steps: [
      step('<span class="demo-em xl">✨</span>', 'Дүр, газар, үйл явдлаа сонго.'),
      step('<span class="demo-em">🐰</span><span class="demo-em">➡️</span><span class="demo-em">🌳</span>', 'Дарааллаар нь байрлуул.', { tap: true }),
      step('<span class="demo-em xl">📖</span>', 'Чиний үлгэр бэлэн!', { win: true }),
    ],
  },
};

// Эцэг эхэд: юу вэ, яаж тоглох, дүн хаана харагдах, аюулгүй байдал.
function parentSteps(game) {
  return [
    step('<span class="demo-em xl">🏠</span>', `«${game.title}» — ${game.meta}. Таны хүүхэд дүрс, дуугаар бие даан тоглоно.`),
    step('<span class="demo-em">👆</span><span class="demo-em">⭐</span>', 'Хүүхэд зөв хариултаа дарж од цуглуулна. Алдвал «Дахин оролдох» боломжтой.', { tap: true }),
    step('<span class="demo-em">⏱️</span>', 'Нэг тоглолт 2–5 минут үргэлжилдэг тул дэлгэцийн цагийг хянахад хялбар.'),
    step('<span class="demo-em">📊</span>', 'Тоглолт бүр «Дүн» хэсэгт хадгалагдаж, хүүхдийн од, зөв хариултыг харна.'),
    step('<span class="demo-em">🔊</span>', 'Бүх заавар, магтаал монгол хэлээр автоматаар уншигдана.'),
    step('<span class="demo-em">👶</span>', '«Хүүхэд сонгох» хэсэгт хүүхдийн нэрээр оруулбал дүн тусдаа хадгалагдана.'),
    step('<span class="demo-em xl">💚</span>', 'Хамт сууж тоглож, зөв хариултыг нь магтаж урамшуулаарай.', { win: true }),
  ];
}

// Багшдаа: оноох, хянах, тайлан, батлах.
function teacherSteps(game) {
  return [
    step('<span class="demo-em xl">👩‍🏫</span>', `«${game.title}» тоглоомыг ангийнхаа сурагчдад оноож болно.`),
    step('<span class="demo-em">🔗</span>', 'Эхлээд «Ангийн линк»-ээр сурагчдыг бүртгүүлнэ. Линк эцэг эхэд хүрэхэд хангалттай.'),
    step('<span class="demo-em">🎯</span>', 'Багшийн самбарт энэ тоглоомыг бүх анги эсвэл хүүхэд тус бүрт онооно.', { tap: true }),
    step('<span class="demo-em">🧒</span>', 'Тоглолт дуусахад хүүхдийн дүн автоматаар таны самбарт ирнэ.'),
    step('<span class="demo-em">📊</span>', '«Дүн» хэсэгт хүүхэд бүрийн од, зөв хариулт, сэдвийн ахиц харагдана.'),
    step('<span class="demo-em">🟢</span><span class="demo-em">🟡</span><span class="demo-em">🔴</span>', 'Сэдвийн ахиц ногоон, шар, улаанаар ялгагдана. Улаан сэдэвт анхаарлаа хандуулна.'),
    step('<span class="demo-em">✍️</span>', '«Миний тоглоом» хэсэгт зураг, дуу, зөв хариулттай өөрийн асуултаа үүсгэж тоглоом бүтээнэ.'),
    step('<span class="demo-em">🖼️</span>', 'Хүүхдийн зурсан зургийг баталсны дараа л самбарт гаргана.'),
    step('<span class="demo-em xl">🖨️</span>', 'Тайланг хэвлэх эсвэл CSV болгон татаж эцэг эхтэй хуваалцана.', { win: true }),
  ];
}

export function demoFor(game, audience = 'child') {
  if (!game) return null;
  if (audience === 'parent') return { steps: parentSteps(game), audience };
  if (audience === 'teacher') return { steps: teacherSteps(game), audience };
  return { ...DEMOS[game.id], audience: 'child' };
}

function seenKey(owner) {
  return `${SEEN_KEY}:${owner || 'guest'}`;
}

export function hasSeenDemo(gameId, owner) {
  try {
    const list = JSON.parse(localStorage.getItem(seenKey(owner)) || '[]');
    return Array.isArray(list) && list.includes(gameId);
  } catch {
    return false;
  }
}

export function markDemoSeen(gameId, owner) {
  try {
    const key = seenKey(owner);
    const list = JSON.parse(localStorage.getItem(key) || '[]');
    if (!Array.isArray(list)) return;
    if (!list.includes(gameId)) list.push(gameId);
    localStorage.setItem(key, JSON.stringify(list.slice(-80)));
  } catch {
    /* storage хаалттай */
  }
}

function esc(value) {
  return String(value ?? '').replace(
    /[&<>"']/g,
    (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch],
  );
}

export function openDemo(game, { onClose, audience = 'child' } = {}) {
  if (!game || !DEMOS[game.id]) {
    onClose?.();
    return;
  }

  stopSpeech();
  let currentAudience = AUDIENCES[audience] ? audience : 'child';
  let index = 0;
  let timer = null;
  let closed = false;
  let steps = [];

  const sheet = document.createElement('div');
  sheet.className = 'demo-sheet';
  sheet.innerHTML = `
    <div class="demo-player" role="dialog" aria-modal="true" aria-label="${esc(game.title)} — хэрхэн тоглох вэ">
      <div class="demo-head">
        <span class="demo-badge">🎬 Хэрхэн тоглох вэ?</span>
        <button class="icon-btn" type="button" data-demo-close aria-label="Хаах">✕</button>
      </div>

      <div class="demo-audience" role="tablist" aria-label="Хэнд зориулсан заавар">
        ${DEMO_AUDIENCES.map(
          (a) => `<button class="demo-tab${a.id === currentAudience ? ' active' : ''}" type="button" role="tab" data-aud="${a.id}" aria-selected="${a.id === currentAudience}">
            ${a.emoji} ${a.label}<small>${a.length}</small>
          </button>`,
        ).join('')}
      </div>

      <div class="demo-host">
        <img class="demo-host-face" src="${HOST.art}" alt="${HOST.name}" />
        <div class="demo-host-bubble"><strong>${HOST.name}</strong><span data-demo-aud-label></span></div>
      </div>

      <div class="demo-stage" data-demo-stage></div>
      <p class="demo-caption" data-demo-caption></p>
      <div class="demo-bar"><span data-demo-fill></span></div>
      <div class="demo-actions">
        <button class="big-btn primary" type="button" data-demo-next>Дараах →</button>
        <button class="big-btn" type="button" data-demo-skip>Алгасах</button>
      </div>
    </div>`;
  document.body.appendChild(sheet);

  const stage = sheet.querySelector('[data-demo-stage]');
  const caption = sheet.querySelector('[data-demo-caption]');
  const fill = sheet.querySelector('[data-demo-fill]');
  const nextBtn = sheet.querySelector('[data-demo-next]');
  const skipBtn = sheet.querySelector('[data-demo-skip]');
  const audLabel = sheet.querySelector('[data-demo-aud-label]');

  const close = () => {
    if (closed) return;
    closed = true;
    clearTimeout(timer);
    stopSpeech();
    sheet.remove();
    onClose?.();
  };

  const paint = () => {
    const current = steps[index];
    const last = index === steps.length - 1;

    stage.innerHTML = `
      <div class="demo-shot" key="${index}">${current.art}</div>
      ${current.tap ? '<span class="demo-finger" aria-hidden="true">👆</span>' : ''}`;

    caption.textContent = current.say;
    fill.style.width = `${((index + 1) / steps.length) * 100}%`;
    nextBtn.textContent = last ? (currentAudience === 'child' ? 'Тоглох →' : 'Ойлголоо ✓') : 'Дараах →';
    nextBtn.classList.toggle('primary', last);
    skipBtn.textContent = currentAudience === 'child' ? 'Алгасах' : 'Хаах';
    audLabel.textContent = AUDIENCES[currentAudience].label;

    sfx('tap');
    speak(current.say);
    if (current.win) burst(stage);

    clearTimeout(timer);
    if (!last && currentAudience === 'child') {
      timer = setTimeout(() => {
        index += 1;
        paint();
      }, 4200);
    }
  };

  const load = (aud) => {
    currentAudience = aud;
    steps = demoFor(game, aud).steps;
    index = 0;
    sheet.querySelectorAll('[data-aud]').forEach((btn) => {
      const active = btn.dataset.aud === aud;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    paint();
  };

  const advance = () => {
    clearTimeout(timer);
    if (index >= steps.length - 1) {
      close();
      return;
    }
    index += 1;
    paint();
  };

  sheet.querySelectorAll('[data-aud]').forEach((btn) => {
    btn.addEventListener('click', () => {
      clearTimeout(timer);
      stopSpeech();
      load(btn.dataset.aud);
    });
  });

  nextBtn.addEventListener('click', advance);
  skipBtn.addEventListener('click', close);
  sheet.querySelector('[data-demo-close]').addEventListener('click', close);
  sheet.addEventListener('click', (e) => {
    if (e.target === sheet) close();
  });

  load(currentAudience);
}
