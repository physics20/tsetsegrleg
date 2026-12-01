// «Амьтнаа амилуул» — цаасан зураг → дэвсгэр арилгах → 2D амьдруулах.
// Зургийг Gemini (сервер талын proxy) танина; хөдөлгөөн нь CSS 2D (Арга А).

import QRCode from 'qrcode';
import { sfx, speak, stopSpeech } from './audio.js';
import { loadCreatures, saveCreature, submitClassDrawing } from './firebase.js';
import { readClassContext } from './classlink.js';
import { loadImageFromFile, prepareArtwork } from './cutout.js';
import './animal.css';

const GALLERY_KEY = 'misheel-creatures-v1';
const MAX_CREATURES = 9;

const KINDS = {
  fish: { label: 'Загас', emoji: '🐟', world: 'water' },
  duck: { label: 'Булган', emoji: '🦆', world: 'water' },
  turtle: { label: 'Яст мэлхий', emoji: '🐢', world: 'water' },
  bird: { label: 'Шувуу', emoji: '🐦', world: 'meadow' },
  butterfly: { label: 'Эрвээхэй', emoji: '🦋', world: 'meadow' },
  rabbit: { label: 'Туулай', emoji: '🐰', world: 'meadow' },
  dog: { label: 'Нохой', emoji: '🐕', world: 'meadow' },
  cat: { label: 'Муур', emoji: '🐈', world: 'meadow' },
  horse: { label: 'Морь', emoji: '🐴', world: 'meadow' },
  cow: { label: 'Үхэр', emoji: '🐄', world: 'meadow' },
  sheep: { label: 'Хонь', emoji: '🐑', world: 'meadow' },
  bear: { label: 'Баавгай', emoji: '🐻', world: 'forest' },
  fox: { label: 'Үнэг', emoji: '🦊', world: 'forest' },
  frog: { label: 'Мэлхий', emoji: '🐸', world: 'forest' },
  other: { label: 'Амьтан', emoji: '🐾', world: 'meadow' },
};

const WORLDS = {
  water: { label: 'Ус', emoji: '🐠' },
  meadow: { label: 'Хээр', emoji: '🌼' },
  forest: { label: 'Ой', emoji: '🌲' },
};

let ui = null;

/* ---------------- Хадгалалт ---------------- */

function storageKey(owner) {
  return `${GALLERY_KEY}:${owner || 'guest'}`;
}

function readGallery(owner) {
  try {
    const list = JSON.parse(localStorage.getItem(storageKey(owner)));
    return Array.isArray(list) ? list.filter((c) => c && c.image && c.id).slice(0, MAX_CREATURES) : [];
  } catch {
    return [];
  }
}

function writeGallery(owner, list) {
  try {
    localStorage.setItem(storageKey(owner), JSON.stringify(list.slice(0, MAX_CREATURES)));
  } catch {
    /* storage дүүрсэн */
  }
}

/* ---------------- Зураг боловсруулах ---------------- */

// Бүх зураг боловсруулалт src/cutout.js дотор: цаасыг alpha-аар хасч,
// зургийн өнгө, дэлгэрэнгүйг хэвээр үлдээнэ. Итгэлгүй бол framed хувилбар.
function prepareDrawing(img) {
  return prepareArtwork(img);
}

/* ---------------- Gemini ---------------- */

async function identifyAnimal(cutout) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45000);
  try {
    const res = await fetch('/api/animal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image: cutout }),
      signal: controller.signal,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.error || 'identify failed');
    return data;
  } finally {
    clearTimeout(timer);
  }
}

/* ---------------- Дэлгэцүүд ---------------- */

export function openAnimalStudio({ owner = 'guest', childName = '', onHome = () => {} } = {}) {
  stopSpeech();
  try {
    delete document.body.dataset.world;
  } catch {
    /* ignore */
  }

  ui = {
    owner,
    childName,
    onHome,
    screen: 'capture',
    original: '',
    cutout: '',
    mode: 'cutout',
    reason: '',
    kind: null,
    name: '',
    world: 'meadow',
    creatures: readGallery(owner),
    busy: '',
    note: '',
    error: '',
    gemini: null,
    identifying: false,
    confirming: false,
  };

  render();
  speak('Амьтнаа зурж, зураг аваарай.');
  syncRemoteGallery();
}

async function syncRemoteGallery() {
  if (!ui || ui.owner === 'guest') return;
  const remote = await loadCreatures(ui.owner);
  if (!ui || !Array.isArray(remote) || !remote.length) return;
  const byId = new Map(ui.creatures.map((c) => [c.id, c]));
  remote.forEach((c) => {
    if (c?.id && c?.image && !byId.has(c.id)) byId.set(c.id, c);
  });
  const merged = [...byId.values()]
    .sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')))
    .slice(0, MAX_CREATURES);
  if (merged.length !== ui.creatures.length) {
    ui.creatures = merged;
    writeGallery(ui.owner, merged);
    render();
  }
}

function topbar(title) {
  return `
    <div class="topbar">
      <button class="icon-btn" type="button" data-home aria-label="Буцах">←</button>
      <p class="topbar-title">${title}</p>
      <button class="icon-btn" type="button" data-qr aria-label="QR код">
        <svg class="qr-icon" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
          <g fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round">
            <rect x="3" y="3" width="6.5" height="6.5" rx="1.4" />
            <rect x="14.5" y="3" width="6.5" height="6.5" rx="1.4" />
            <rect x="3" y="14.5" width="6.5" height="6.5" rx="1.4" />
          </g>
          <g fill="currentColor">
            <rect x="14.5" y="14.5" width="2.6" height="2.6" rx="0.6" />
            <rect x="18.4" y="14.5" width="2.6" height="2.6" rx="0.6" />
            <rect x="14.5" y="18.4" width="2.6" height="2.6" rx="0.6" />
            <rect x="18.4" y="18.4" width="2.6" height="2.6" rx="0.6" />
          </g>
        </svg>
      </button>
    </div>`;
}

function steps(active) {
  const labels = ['Зур', 'Зураг ав', 'Амилуул'];
  return `<div class="studio-steps">${labels
    .map((label, i) => `<span class="st-step${i <= active ? ' on' : ''}">${i + 1}. ${label}</span>`)
    .join('')}</div>`;
}

function render() {
  const app = document.querySelector('#app');
  if (!app || !ui) return;

  if (ui.screen === 'review') renderReview(app);
  else if (ui.screen === 'scene') renderScene(app);
  else renderCapture(app);

  app.querySelector('[data-home]')?.addEventListener('click', () => {
    sfx('tap');
    stopSpeech();
    ui.onHome();
  });
  app.querySelector('[data-qr]')?.addEventListener('click', () => openQrSheet());
}

function renderCapture(app) {
  app.innerHTML = `
    <div class="screen studio">
      ${topbar('Амьтнаа амилуул')}

      <div class="studio-intro">
        <p class="eyebrow">Цаас → амьд</p>
        <h1>Зурсан амьтнаа<br />амилуул</h1>
        <p class="lede">Амьтнаа цаасан дээр зур. Дараа нь зураг аваад — бид цаасны дэвсгэрийг арилгаж, амьтныг хөдөлгөнө.</p>
      </div>

      ${steps(0)}

      ${
        ui.busy
          ? `<div class="studio-busy"><span class="spinner" aria-hidden="true"></span> ${ui.busy}</div>`
          : ''
      }
      ${ui.error ? `<p class="studio-error">${ui.error}</p>` : ''}

      <div class="capture-grid">
        <button class="capture-zone" type="button" data-pick ${ui.busy ? 'disabled' : ''}>
          <span class="capture-emoji" aria-hidden="true">📷</span>
          <strong>Зураг авах</strong>
          <span>Камер эсвэл галерей</span>
        </button>
        <button class="capture-zone soft" type="button" data-gallery-pick ${ui.busy ? 'disabled' : ''}>
          <span class="capture-emoji" aria-hidden="true">🖼</span>
          <strong>Галерейгаас</strong>
          <span>Өмнө авсан зураг</span>
        </button>
        <button class="capture-zone soft" type="button" data-sample ${ui.busy ? 'disabled' : ''}>
          <span class="capture-emoji" aria-hidden="true">🖍</span>
          <strong>Загвараар турших</strong>
          <span>Бэлэн зураг ашиглах</span>
        </button>
      </div>

      <div class="studio-tip">💡 Цаас цайвар, шугам тод байх тусам амьтан илүү цэвэр гарна.</div>

      ${ui.creatures.length ? `<div class="studio-tip">🐾 Та аль хэдийн ${ui.creatures.length} амьтан амилуулсан байна. <button class="link-btn" type="button" data-scene>Үзэх</button></div>` : ''}

      <input type="file" accept="image/*" capture="environment" hidden data-file />
      <input type="file" accept="image/*" hidden data-gallery />
    </div>`;

  const input = app.querySelector('[data-file]');
  const pick = app.querySelector('[data-pick]');
  pick?.addEventListener('click', () => input?.click());
  input?.addEventListener('change', () => {
    const file = input.files?.[0];
    input.value = '';
    if (file) handleFile(file);
  });

  const gallery = app.querySelector('[data-gallery]');
  app.querySelector('[data-gallery-pick]')?.addEventListener('click', () => gallery?.click());
  gallery?.addEventListener('change', () => {
    const file = gallery.files?.[0];
    gallery.value = '';
    if (file) handleFile(file);
  });

  app.querySelector('[data-sample]')?.addEventListener('click', () => handleSample());
  app.querySelector('[data-scene]')?.addEventListener('click', () => {
    ui.screen = 'scene';
    render();
  });
}

function renderReview(app) {
  const kindList = Object.entries(KINDS);
  const activeKind = ui.kind || 'other';
  const world = ui.world || KINDS[activeKind].world;

  app.innerHTML = `
    <div class="screen studio">
      ${topbar('Амьтнаа шалгах')}

      <div class="review-head">
        <p class="eyebrow">2. Шалгах</p>
        <h1>Энэ чиний амьтан уу?</h1>
        <p class="lede">${
          ui.mode === 'framed'
            ? 'Цаасны дэвсгэрийг бүрэн арилгаж чадсангүй — зургийг зөөлөн хүрээтэй үлдээлээ. Амьтны төрлөө сонгоод нэр өг.'
            : 'Цаасны дэвсгэрийг арилгалаа. Амьтны төрлөө сонгоод нэр өг.'
        }</p>
        ${ui.mode === 'framed' ? '<p class="studio-flag">🖼 Цаасны зураг хэвээр · зөөлөн хүрээ</p>' : ''}
      </div>

      ${steps(1)}

      <div class="review-glance">
        <figure class="glance-card">
          <img src="${ui.original}" alt="Оригинал зураг" />
          <figcaption>Цаасан дээрх зураг</figcaption>
        </figure>
        <span class="glance-arrow" aria-hidden="true">→</span>
        <figure class="glance-card cut" data-mode="${ui.mode}">
          <img src="${ui.cutout}" alt="${ui.mode === 'framed' ? 'Хүрээтэй зураг' : 'Цэвэрлэсэн амьтан'}" />
          <figcaption>${ui.mode === 'framed' ? 'Хүрээтэй зураг' : 'Цэвэрлэсэн амьтан'}</figcaption>
        </figure>
      </div>

      <div class="field">
        <label class="field-label" for="animal-name">Амьтны нэр</label>
        <input class="name-input" id="animal-name" maxlength="16" autocomplete="off" value="${escapeAttr(ui.name)}" placeholder="Жишээ нь: Мишээл" />
      </div>

      <div class="field">
        <span class="field-label">Амьтны төрөл</span>
        <div class="kind-grid">
          ${kindList
            .map(
              ([id, info]) => `
            <button class="kind-chip${id === activeKind ? ' active' : ''}" type="button" data-kind="${id}">
              <span aria-hidden="true">${info.emoji}</span>${info.label}
            </button>`,
            )
            .join('')}
        </div>
      </div>

      <div class="field">
        <span class="field-label">Хаана амьдрах вэ?</span>
        <div class="world-pick">
          ${Object.entries(WORLDS)
            .map(
              ([id, info]) => `
            <button class="world-chip${id === world ? ' active' : ''}" type="button" data-world="${id}">
              <span aria-hidden="true">${info.emoji}</span>${info.label}
            </button>`,
            )
            .join('')}
        </div>
        <p class="studio-hint">💡 Санал: ${WORLDS[world].emoji} ${WORLDS[world].label} — хүсвэл өөрчилж болно.</p>
      </div>

      <p class="studio-note">${ui.note || (ui.busy ? 'AI амьтныг таньж байна…' : '')}</p>

      <div class="studio-actions">
        <button class="big-btn primary" type="button" data-bring ${ui.identifying ? 'disabled' : ''}>${ui.identifying ? '🐾 Таньж байна…' : '✨ Амилуул'}</button>
        <button class="big-btn" type="button" data-retake>📷 Дахин авах</button>
      </div>

      <div class="studio-video">
        <div>
          <strong>🎬 AI видео (туршилт)</strong>
          <p>Илүү бодит хөдөлгөөн үүсгэх боломж. Удаан, нэмэлт тохиргоо шаарддаг тул одоогоор 2D хөдөлгөөн үндсэн арга.</p>
        </div>
        <button class="big-btn" type="button" data-video>Шалгах</button>
      </div>
      <p class="studio-note" data-video-note></p>
    </div>`;

  app.querySelector('#animal-name')?.addEventListener('input', (e) => {
    ui.name = e.target.value;
  });

  app.querySelectorAll('[data-kind]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ui.kind = btn.dataset.kind;
      ui.world = KINDS[ui.kind].world;
      if (!ui.name.trim()) ui.name = KINDS[ui.kind].label;
      sfx('tap');
      render();
    });
  });

  app.querySelectorAll('[data-world]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ui.world = btn.dataset.world;
      sfx('tap');
      render();
    });
  });

  app.querySelector('[data-retake]')?.addEventListener('click', () => {
    ui.screen = 'capture';
    ui.original = '';
    ui.cutout = '';
    ui.kind = null;
    ui.name = '';
    ui.note = '';
    render();
  });

  app.querySelector('[data-bring]')?.addEventListener('click', () => bringToLife());

  app.querySelector('[data-video]')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    const noteEl = app.querySelector('[data-video-note]');
    btn.disabled = true;
    btn.textContent = 'Шалгаж байна…';
    try {
      const res = await fetch('/api/animal/clip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: ui.cutout, kind: ui.kind || 'other' }),
      });
      const data = await res.json().catch(() => ({}));
      if (data.available === false) {
        noteEl.textContent = `⚠️ ${data.reason || 'AI видео одоогоор боломжгүй.'} 2D хөдөлгөөнөөр үргэлжлүүлнэ.`;
      } else if (data.error) {
        noteEl.textContent = `⚠️ ${data.error}`;
      } else {
        noteEl.textContent = 'AI видео үүсгэж эхэллээ. Энэ нь хэдэн минут үргэлжилж болно.';
      }
    } catch {
      noteEl.textContent = '⚠️ AI видео үйлчилгээнд холбогдсонгүй. 2D хөдөлгөөн ашиглана.';
    } finally {
      btn.disabled = false;
      btn.textContent = 'Шалгах';
    }
  });
}

function renderScene(app) {
  const world = ui.world || 'meadow';
  const creatures = ui.creatures;

  const lanes = (kind, index) => {
    if (kind === 'fish' || kind === 'turtle') return `--top:${26 + (index % 3) * 16}%`;
    if (kind === 'duck') return `--top:${56 + (index % 2) * 10}%`;
    if (kind === 'bird' || kind === 'butterfly') return `--top:${12 + (index % 3) * 11}%`;
    return `--bottom:${5 + (index % 3) * 9}%`;
  };

  app.innerHTML = `
    <div class="screen studio">
      ${topbar('Амьд амьтад')}

      <div class="scene-head">
        <p class="eyebrow">3. Амилсан</p>
        <h1>Миний амьд ертөнц</h1>
        <p class="lede">${creatures.length} амьтан хамт хөдөлж байна. Дахин амьтан нэмж болно.</p>
      </div>

      <div class="world-pick small">
        ${Object.entries(WORLDS)
          .map(
            ([id, info]) => `
          <button class="world-chip${id === world ? ' active' : ''}" type="button" data-world="${id}">
            <span aria-hidden="true">${info.emoji}</span>${info.label}
          </button>`,
          )
          .join('')}
      </div>

      <div class="studio-scene" data-world="${world}" role="img" aria-label="${WORLDS[world].label} дүр зураг">
        ${creatures
          .map(
            (creature, index) => `
          <div class="creature" data-kind="${creature.kind || 'other'}" data-mode="${creature.mode || 'cutout'}"
               style="--size:${11 + (index % 3) * 2.5}%; --dur:${7 + (index % 5) * 1.7}s; --delay:${(index % 4) * 1.2}s; ${lanes(
                 creature.kind,
                 index,
               )}">
            <img src="${creature.image}" alt="${escapeAttr(creature.name)}" />
          </div>`,
          )
          .join('')}
        <div class="scene-badge">${WORLDS[world].emoji} ${WORLDS[world].label}</div>
      </div>

      <div class="gallery-strip">
        ${creatures
          .map(
            (creature) => `
          <div class="gallery-card">
            <img src="${creature.image}" alt="${escapeAttr(creature.name)}" />
            <span>${escapeHTML(creature.name)}</span>
            <button class="gallery-del" type="button" data-del="${creature.id}" aria-label="${escapeAttr(
              creature.name,
            )} — устгах">×</button>
          </div>`,
          )
          .join('')}
      </div>

      <div class="studio-actions">
        <button class="big-btn primary" type="button" data-add>＋ Дахин амьтан</button>
        <button class="big-btn" type="button" data-clear>${ui.confirming ? 'Итгэлтэй юу? Дахин дар' : '🧹 Бүгдийг цэвэрлэх'}</button>
      </div>
    </div>`;

  app.querySelectorAll('[data-world]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ui.world = btn.dataset.world;
      ui.confirming = false;
      sfx('tap');
      render();
    });
  });

  app.querySelector('[data-add]')?.addEventListener('click', () => {
    ui.screen = 'capture';
    ui.confirming = false;
    render();
  });

  app.querySelectorAll('[data-del]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      ui.creatures = ui.creatures.filter((c) => c.id !== btn.dataset.del);
      writeGallery(ui.owner, ui.creatures);
      ui.confirming = false;
      sfx('tap');
      render();
    });
  });

  app.querySelector('[data-clear]')?.addEventListener('click', () => {
    if (!ui.confirming) {
      ui.confirming = true;
      render();
      return;
    }
    ui.creatures = [];
    writeGallery(ui.owner, ui.creatures);
    ui.confirming = false;
    sfx('tap');
    render();
  });
}

/* ---------------- Үйлдлүүд ---------------- */

async function handleFile(file) {
  ui.busy = 'Зургийг цэвэрлэж байна…';
  ui.error = '';
  render();

  try {
    const img = await loadImageFromFile(file);
    const prepared = prepareDrawing(img);

    ui.original = prepared.original;
    ui.cutout = prepared.cutout;
    ui.mode = prepared.mode;
    ui.reason = prepared.reason || '';
    ui.kind = null;
    ui.name = '';
    ui.gemini = null;
    ui.world = 'meadow';
    ui.busy = '';
    ui.note =
      prepared.mode === 'framed'
        ? 'Цаасыг бүрэн арилгаж чадсангүй — зургийг зөөлөн хүрээтэй үлдээлээ. Цайвар цаас, тод шугамаар дахин авбал илүү цэвэр болно.'
        : 'AI амьтныг таньж байна…';
    ui.identifying = true;
    ui.screen = 'review';
    render();
    sfx('ok');

    identifyAnimal(prepared.cutout)
      .then((data) => {
        if (!ui || ui.screen !== 'review') return;
        ui.identifying = false;
        ui.gemini = data;
        if (data.kind && data.kind !== 'other') {
          ui.kind = data.kind;
          // AI-ийн санал болгосон амьдрах орныг эхлээд ашиглана, үгүй бол төрлөөр.
          ui.world = WORLDS[data.habitat] ? data.habitat : KINDS[data.kind]?.world || 'meadow';
          if (!ui.name.trim()) ui.name = capitalize(data.nameMn) || KINDS[data.kind].label;
        }
        const recognized =
          data.kind && data.kind !== 'other'
            ? `AI таньсан: ${KINDS[data.kind]?.label || data.kind}${data.nameMn ? ` · ${data.nameMn}` : ''}`
            : 'Амьтныг таньж чадсангүй. Доороос өөрөө сонгоно уу.';
        ui.note =
          ui.mode === 'framed'
            ? `Цаасны хүрээ хэвээр үлдлээ (зөөлөн хүрээ). ${recognized}`
            : recognized;
        render();
      })
      .catch(() => {
        if (!ui || ui.screen !== 'review') return;
        ui.identifying = false;
        ui.note = 'AI танигч холбогдсонгүй. Амьтнаа доороос сонгоно уу.';
        render();
      });
  } catch (err) {
    console.warn('Зураг боловсруулах алдаа:', err);
    ui.busy = '';
    ui.error = 'Зургийг уншиж чадсангүй. Дахин оролдоно уу.';
    render();
  }
}

async function handleSample() {
  ui.busy = 'Загвар зургийг бэлдэж байна…';
  render();
  try {
    const res = await fetch('/img/art/cat.jpg');
    const blob = await res.blob();
    const file = new File([blob], 'sample.jpg', { type: 'image/jpeg' });
    await handleFile(file);
  } catch {
    ui.busy = '';
    ui.error = 'Загвар ачаалсангүй.';
    render();
  }
}

function bringToLife() {
  const kind = ui.kind || 'other';
  const name = (ui.name || '').trim().slice(0, 16) || KINDS[kind].label;

  const creature = {
    id: `a${Date.now()}`,
    name,
    kind,
    image: ui.cutout,
    mode: ui.mode || 'cutout',
    at: new Date().toISOString(),
  };

  ui.creatures = [creature, ...ui.creatures.filter((c) => c.id !== creature.id)].slice(0, MAX_CREATURES);
  writeGallery(ui.owner, ui.creatures);
  if (ui.owner !== 'guest') saveCreature(ui.owner, creature);

  // Багш батлуулахаар ангид илгээнэ (class context байвал).
  if (ui.owner !== 'guest' && ui.cutout) {
    const classCtx = readClassContext();
    if (classCtx?.teacherUid) {
      submitClassDrawing(classCtx.teacherUid, {
        childName: ui.childName || name,
        name,
        image: ui.cutout,
      });
    }
  }

  ui.screen = 'scene';
  ui.confirming = false;
  render();
  sfx('win');
  speak(`${name} амьд болов!`);
}

function openQrSheet() {
  const url = `${location.origin}${location.pathname}#draw`;
  const localHost = /^(localhost|127\.0\.0\.1|\[::1\])$/i.test(location.hostname);

  const sheet = document.createElement('div');
  sheet.className = 'sheet';
  sheet.innerHTML = `
    <div class="sheet-card qr-card">
      <h2>Утсаар нээх</h2>
      <p class="lede">Энэ кодыг утсаараа уншуулбал амьтан амилуулах хуудас нээгдэнэ.</p>
      <div class="qr-box" data-qr-box><span class="spinner"></span></div>
      ${localHost ? '<p class="studio-tip">⚠️ Одоо сайт зөвхөн энэ компьютерт ажиллаж байна. Утсаар нээхийн тулд сайтыг интернэтэд байршуулна уу.</p>' : ''}
      <button class="big-btn" type="button" data-close>Хаах</button>
    </div>`;

  document.body.appendChild(sheet);
  sheet.addEventListener('click', (e) => {
    if (e.target === sheet) sheet.remove();
  });
  sheet.querySelector('[data-close]').addEventListener('click', () => sheet.remove());

  QRCode.toDataURL(url, { margin: 1, width: 260, color: { dark: '#2e2a3b', light: '#fffdf7' } })
    .then((dataUrl) => {
      const box = sheet.querySelector('[data-qr-box]');
      if (box) box.innerHTML = `<img src="${dataUrl}" alt="QR код" />`;
    })
    .catch(() => {
      const box = sheet.querySelector('[data-qr-box]');
      if (box) box.textContent = 'QR үүсгэж чадсангүй.';
    });
}

/* ---------------- Туслах ---------------- */

function capitalize(value) {
  const text = String(value || '').trim();
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : '';
}

function escapeHTML(value) {
  return String(value ?? '').replace(
    /[&<>"']/g,
    (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch],
  );
}

function escapeAttr(value) {
  return escapeHTML(value);
}
