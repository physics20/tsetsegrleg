// Багшийн «Миний тоглоом, дасгал» доторх «Дасгал» хэсэг —
// «Зурагтай асуулт» засварлагч ба жагсаалт.
// Эхлээд localStorage-д бичнэ; дараа нь `assignments` салбар руу (kind:'exercise')
// хуулна. Firebase хоригловол апп эвдрэхгүй — локал хувилбар хэвээр ажиллаж,
// багшид «Үүлэнд хадгалаагүй» гэж мэдэгдэнэ.

import { stopSpeech } from './audio.js';
import { compressImage, validateImageMeta } from './engine/assets.js';
import { wordCount } from './engine/prompt.js';
import { removeClassItem, setClassItem } from './firebase.js';
import {
  assetIdsOf,
  hydrateLocalExercise,
  packExercise,
  removeLocalAssets,
  saveLocalExercises,
  unusedAssetIds,
} from './exercise-assets.js';
import { startExercise } from './exercise-games.js';
import {
  EXERCISE_TYPE_META,
  MAX_AUDIO_LENGTH,
  MAX_LABEL_LENGTH,
  MAX_OPTIONS,
  MAX_QUESTION_LENGTH,
  MAX_PAIRS,
  MAX_STEPS,
  MIN_STEPS,
  MIN_CARDS,
  MAX_CARDS,
  MAX_QUESTION_WORDS,
  MAX_ROUNDS,
  MIN_PAIRS,
  MAX_TITLE_LENGTH,
  MAX_TOPIC_LENGTH,
  duplicateExercise,
  emptyExercise,
  emptyPair,
  emptyStep,
  emptyCard,
  emptyRound,
  exerciseToRounds,
  exerciseTypeMeta,
  matchToRounds,
  sequenceToRounds,
  pairsToRounds,
  jsonBytes,
  normalizeExercise,
  readStoredExercises,
  removeStoredExercise,
  sortExercises,
  storageWarning,
  upsertExercise,
  validateExercise,
} from './exercises.js';

export const IMAGE_MAX_EDGE = 800;
export const IMAGE_TARGET_BYTES = 200 * 1024;
export const MIN_OPTIONS = 2;
export const IMAGE_ACCEPT = 'image/png,image/jpeg,image/webp';
const CLOUD_BUCKET = 'assignments';

// 1MB хязгаар + PNG/JPG/WEBP шалгалт, ≤800px, ~200KB, EXIF/GPS устгана
// (canvas-аар дахин кодолсноор мета өгөгдөл үлдэхгүй).
export async function compressExerciseImage(file) {
  const meta = validateImageMeta({ type: file?.type, bytes: file?.size });
  if (!meta.ok) return meta;
  return compressImage(file, {
    maxBytes: IMAGE_TARGET_BYTES,
    maxEdge: IMAGE_MAX_EDGE,
    quality: 0.8,
  });
}

export function createExerciseEditor({
  say = () => {},
  esc = (value) => String(value ?? ''),
  uid = '',
} = {}) {
  let exercises = sortExercises(readStoredExercises(uid));
  let draft = emptyExercise();
  draft.rounds = [emptyRound()];
  let editingId = '';
  let mounted = null;
  // «Шинэ дасгал» дарахад эхлээд төрөл сонгоно; засах/хуулахад шууд маягт.
  let typePickerOpen = false;

  function localUsageBytes() {
    try {
      let chars = 0;
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        chars += String(key).length + String(localStorage.getItem(key) || '').length;
      }
      return chars * 2;
    } catch {
      return 0;
    }
  }

  // Хадгалаагүй өөрчлөлт (жишээ нь шинэ том зураг) нэмэгдэх зай.
  function pendingBytes() {
    const stored = exercises.find((item) => item.id === draft.id);
    return Math.max(0, jsonBytes(draft) - (stored ? jsonBytes(stored) : 0));
  }

  function storageState() {
    return storageWarning({ usageBytes: localUsageBytes(), pendingBytes: pendingBytes() });
  }

  const countWords = (text) => wordCount(text);
  const wordHint = (question) => {
    const count = countWords(question);
    return `${count} үг${count > MAX_QUESTION_WORDS ? ' · хэт урт' : ''}`;
  };

  function startNew(type = 'pick') {
    draft = emptyExercise({ type });
    draft.rounds = [emptyRound(type)];
    editingId = '';
    typePickerOpen = false;
  }

  async function loadExercise(id) {
    const found = exercises.find((item) => item.id === id);
    if (!found) return false;
    // Локал санд зургийн ref л байдаг — IndexedDB-ээс сэргээнэ.
    const hydrated = await hydrateLocalExercise(found);
    draft = normalizeExercise(JSON.parse(JSON.stringify(hydrated)));
    editingId = found.id;
    typePickerOpen = false;
    return true;
  }

  function keepLocal() {
    return saveLocalExercises(uid, exercises);
  }

  function optionTemplate(round, roundIndex, option, optionIndex) {
    return `
      <div class="ex-option">
        <label class="ex-radio" title="Зөв хариулт">
          <input type="radio" name="ex-correct-${roundIndex}" value="${optionIndex}"
            ${round.correctIndex === optionIndex ? 'checked' : ''}
            data-ex-correct="${roundIndex}" data-option="${optionIndex}" />
          <span>Зөв</span>
        </label>
        <span class="t-thumb">${
          option.imageSrc
            ? `<img src="${esc(option.imageSrc)}" alt="" />`
            : '<span class="ex-empty-thumb" aria-hidden="true">🖼</span>'
        }</span>
        <label class="big-btn t-file t-mini">Зураг
          <input type="file" accept="${IMAGE_ACCEPT}" hidden
            data-ex-option-image="${roundIndex}" data-option="${optionIndex}" />
        </label>
        <input class="name-input ex-label" type="text" maxlength="${MAX_LABEL_LENGTH}"
          value="${esc(option.label)}" placeholder="Хариултын нэр (заавал биш)"
          data-ex-option-label="${roundIndex}" data-option="${optionIndex}" />
        ${
          round.options.length > MIN_OPTIONS
            ? `<button class="icon-btn danger" type="button"
                 data-ex-option-del="${roundIndex}" data-option="${optionIndex}"
                 aria-label="Хариултыг устгах">🗑</button>`
            : ''
        }
      </div>`;
  }

  function roundHead(round, index) {
    return `
        <div class="ex-round-head">
          <strong>Үе ${index + 1}</strong>
          <span class="t-hint" data-ex-words="${index}">${wordHint(round.question)}</span>
          ${
            draft.rounds.length > 1
              ? `<button class="icon-btn danger" type="button" data-ex-round-del="${index}"
                   aria-label="${index + 1}-р үеийг устгах">🗑</button>`
              : ''
          }
        </div>`;
  }

  function pairSideTemplate(roundIndex, pairIndex, side, option) {
    return `
      <div class="ex-pair-side">
        <span class="t-thumb">${
          option.imageSrc
            ? `<img src="${esc(option.imageSrc)}" alt="" />`
            : '<span class="ex-empty-thumb" aria-hidden="true">🖼</span>'
        }</span>
        <label class="big-btn t-file t-mini">Зураг
          <input type="file" accept="${IMAGE_ACCEPT}" hidden
            data-ex-pair-image="${roundIndex}" data-pair="${pairIndex}" data-side="${side}" />
        </label>
        <input class="name-input ex-label" type="text" maxlength="${MAX_LABEL_LENGTH}"
          value="${esc(option.label)}"
          placeholder="${side === 'left' ? 'Зүүн' : 'Баруун'} нэр (заавал биш)"
          data-ex-pair-label="${roundIndex}" data-pair="${pairIndex}" data-side="${side}" />
      </div>`;
  }

  function matchRoundTemplate(round, index) {
    return `
      <div class="ex-round" data-round="${index}">
        ${roundHead(round, index)}

        <input class="name-input" type="text" maxlength="${MAX_QUESTION_LENGTH}"
          value="${esc(round.question)}"
          placeholder="Заавар (жишээ: Амьтныг хоолоор нь холбоё)"
          data-ex-question="${index}" />
        <input class="name-input" type="text" maxlength="${MAX_AUDIO_LENGTH}"
          value="${esc(round.audioText)}"
          placeholder="Дуугаар унших текст (хоосон бол зааврыг уншина)"
          data-ex-audio="${index}" />

        <p class="t-hint">Хос ${MIN_PAIRS}–${MAX_PAIRS}. Хос бүрт зүүн ба баруун зураг; зүүн зургууд давхцахгүй.</p>
        <div class="ex-pairs">
          ${round.pairs
            .map(
              (pair, pairIndex) => `
            <div class="ex-pair">
              ${pairSideTemplate(index, pairIndex, 'left', pair.left)}
              <span class="ex-pair-link" aria-hidden="true">↔</span>
              ${pairSideTemplate(index, pairIndex, 'right', pair.right)}
              ${
                round.pairs.length > MIN_PAIRS
                  ? `<button class="icon-btn danger" type="button"
                       data-ex-pair-del="${index}" data-pair="${pairIndex}"
                       aria-label="${pairIndex + 1}-р хосыг устгах">🗑</button>`
                  : ''
              }
            </div>`,
            )
            .join('')}
        </div>
        ${
          round.pairs.length < MAX_PAIRS
            ? `<button class="big-btn t-mini" type="button" data-ex-pair-add="${index}">＋ Хос нэмэх</button>`
            : ''
        }
      </div>`;
  }

  function stepSideTemplate(round, roundIndex, stepIndex, step) {
    return `
      <div class="ex-step">
        <span class="t-thumb">${
          step.imageSrc
            ? `<img src="${esc(step.imageSrc)}" alt="" />`
            : '<span class="ex-empty-thumb" aria-hidden="true">🖼</span>'
        }</span>
        <div class="ex-step-body">
          <label class="big-btn t-file t-mini">Зураг
            <input type="file" accept="${IMAGE_ACCEPT}" hidden
              data-ex-step-image="${roundIndex}" data-step="${stepIndex}" />
          </label>
          <input class="name-input ex-label" type="text" maxlength="${MAX_LABEL_LENGTH}"
            value="${esc(step.label)}" placeholder="Алхмын нэр (заавал биш)"
            data-ex-step-label="${roundIndex}" data-step="${stepIndex}" />
        </div>
        <div class="ex-step-move">
          <button class="icon-btn" type="button" data-ex-step-up="${roundIndex}" data-step="${stepIndex}"
            ${stepIndex === 0 ? 'disabled' : ''} aria-label="Дээш">↑</button>
          <button class="icon-btn" type="button" data-ex-step-down="${roundIndex}" data-step="${stepIndex}"
            ${stepIndex === round.steps.length - 1 ? 'disabled' : ''} aria-label="Доош">↓</button>
          ${
            round.steps.length > MIN_STEPS
              ? `<button class="icon-btn danger" type="button" data-ex-step-del="${roundIndex}" data-step="${stepIndex}"
                   aria-label="Алхмыг устгах">🗑</button>`
              : ''
          }
        </div>
      </div>`;
  }

  function sequenceRoundTemplate(round, index) {
    return `
      <div class="ex-round" data-round="${index}">
        ${roundHead(round, index)}

        <input class="name-input" type="text" maxlength="${MAX_QUESTION_LENGTH}"
          value="${esc(round.question)}"
          placeholder="Заавар (жишээ: Үр → найлзуур → цэцэг)"
          data-ex-question="${index}" />
        <input class="name-input" type="text" maxlength="${MAX_AUDIO_LENGTH}"
          value="${esc(round.audioText)}"
          placeholder="Дуугаар унших текст (хоосон бол зааврыг уншина)"
          data-ex-audio="${index}" />

        <p class="t-hint">Алхам ${MIN_STEPS}–${MAX_STEPS}, зөв дарааллаар нэмнэ. Хүүхэд харахад автоматаар холигдоно. ↑↓-оор дараалал солино.</p>
        <div class="ex-steps">
          ${round.steps.map((step, stepIndex) => stepSideTemplate(round, index, stepIndex, step)).join('')}
        </div>
        ${
          round.steps.length < MAX_STEPS
            ? `<button class="big-btn t-mini" type="button" data-ex-step-add="${index}">＋ Алхам нэмэх</button>`
            : ''
        }
      </div>`;
  }

  function cardSideTemplate(round, roundIndex, cardIndex, card) {
    return `
      <div class="ex-step">
        <span class="t-thumb">${
          card.imageSrc
            ? `<img src="${esc(card.imageSrc)}" alt="" />`
            : '<span class="ex-empty-thumb" aria-hidden="true">🖼</span>'
        }</span>
        <div class="ex-step-body">
          <label class="big-btn t-file t-mini">Зураг
            <input type="file" accept="${IMAGE_ACCEPT}" hidden
              data-ex-card-image="${roundIndex}" data-card="${cardIndex}" />
          </label>
          <input class="name-input ex-label" type="text" maxlength="${MAX_LABEL_LENGTH}"
            value="${esc(card.label)}" placeholder="Картын нэр (заавал биш)"
            data-ex-card-label="${roundIndex}" data-card="${cardIndex}" />
        </div>
        ${
          round.cards.length > MIN_CARDS
            ? `<button class="icon-btn danger" type="button" data-ex-card-del="${roundIndex}" data-card="${cardIndex}"
                 aria-label="Картыг устгах">🗑</button>`
            : ''
        }
      </div>`;
  }

  function pairsRoundTemplate(round, index) {
    return `
      <div class="ex-round" data-round="${index}">
        ${roundHead(round, index)}

        <input class="name-input" type="text" maxlength="${MAX_QUESTION_LENGTH}"
          value="${esc(round.question)}"
          placeholder="Заавар (жишээ: Ижил зургуудыг ол)"
          data-ex-question="${index}" />
        <input class="name-input" type="text" maxlength="${MAX_AUDIO_LENGTH}"
          value="${esc(round.audioText)}"
          placeholder="Дуугаар унших текст (хоосон бол зааврыг уншина)"
          data-ex-audio="${index}" />

        <p class="t-hint">Карт ${MIN_CARDS}–${MAX_CARDS}, өөр өөр зураг. Хос нь автоматаар үүснэ.</p>
        <div class="ex-steps">
          ${round.cards.map((card, cardIndex) => cardSideTemplate(round, index, cardIndex, card)).join('')}
        </div>
        ${
          round.cards.length < MAX_CARDS
            ? `<button class="big-btn t-mini" type="button" data-ex-card-add="${index}">＋ Карт нэмэх</button>`
            : ''
        }
      </div>`;
  }

  function pickRoundTemplate(round, index) {
    return `
      <div class="ex-round" data-round="${index}">
        ${roundHead(round, index)}

        <input class="name-input" type="text" maxlength="${MAX_QUESTION_LENGTH}"
          value="${esc(round.question)}" placeholder="Асуулт (жишээ: Энэ ямар амьтан бэ?)"
          data-ex-question="${index}" />
        <input class="name-input" type="text" maxlength="${MAX_AUDIO_LENGTH}"
          value="${esc(round.audioText)}"
          placeholder="Дуугаар унших текст (хоосон бол асуултыг уншина)"
          data-ex-audio="${index}" />

        <div class="t-row">
          <label class="big-btn t-file t-mini">🖼 Асуултын дүрс (заавал биш)
            <input type="file" accept="${IMAGE_ACCEPT}" hidden data-ex-question-image="${index}" />
          </label>
          ${
            round.imageSrc
              ? `<span class="t-thumb"><img src="${esc(round.imageSrc)}" alt="" /></span>
                 <button class="link-btn" type="button" data-ex-question-image-del="${index}">Дүрсийг арилгах</button>`
              : ''
          }
        </div>

        <p class="t-hint">Хариулт 2–3, бүр зурагтай. Зөвийг радиогоор тэмдэглэнэ.</p>
        <div class="ex-options">
          ${round.options.map((option, optionIndex) => optionTemplate(round, index, option, optionIndex)).join('')}
        </div>
        ${
          round.options.length < MAX_OPTIONS
            ? `<button class="big-btn t-mini" type="button" data-ex-option-add="${index}">＋ Хариулт нэмэх</button>`
            : ''
        }
      </div>`;
  }

  function roundTemplate(round, index) {
    if (draft.type === 'match') return matchRoundTemplate(round, index);
    if (draft.type === 'sequence') return sequenceRoundTemplate(round, index);
    if (draft.type === 'pairs') return pairsRoundTemplate(round, index);
    return pickRoundTemplate(round, index);
  }

  function listTemplate() {
    return `
      <div class="t-card">
        <div class="t-row">
          <h3>Миний дасгалууд (${exercises.length})</h3>
          <button class="big-btn t-mini ex-new" type="button" data-ex-new>＋ Шинэ дасгал</button>
        </div>
        ${
          exercises.length
            ? `<div class="t-list">${exercises
                .map(
                  (item) => `
              <div class="t-item ex-item">
                <span class="t-item-emoji">${item.status === 'published' ? '✅' : '📝'}</span>
                <span class="t-item-main">
                  <strong>${esc(item.title || 'Нэргүй дасгал')}</strong>
                  <small>${esc(item.topic || 'Сэдэвгүй')} · ${esc(exerciseTypeMeta(item.type).title)} · ${item.level}-р түвшин · ${item.rounds.length} үе · ${
                    item.status === 'published' ? 'Нийтлэгдсэн' : 'Ноорог'
                  }</small>
                </span>
                <button class="icon-btn" type="button" data-ex-edit="${esc(item.id)}" aria-label="Засах">✏️</button>
                <button class="icon-btn" type="button" data-ex-copy="${esc(item.id)}" aria-label="Хуулах">📄</button>
                <button class="icon-btn danger" type="button" data-ex-remove="${esc(item.id)}" aria-label="Устгах">🗑</button>
              </div>`,
                )
                .join('')}</div>`
            : '<p class="empty-line">Одоогоор дасгал байхгүй. Доорх формоор эхний дасгалаа үүсгэнэ үү.</p>'
        }
      </div>`;
  }

  function typePickerTemplate() {
    return `
      <div class="t-card ex-type-picker">
        <div class="t-row">
          <h3>Ямар төрлийн дасгал үүсгэх вэ?</h3>
          <button class="icon-btn" type="button" data-ex-type-cancel aria-label="Болих">✕</button>
        </div>
        <div class="ex-type-grid">
          ${EXERCISE_TYPE_META.map(
            (type) => `
            <button class="ex-type-option${type.ready ? '' : ' soon'}" type="button"
              data-ex-type="${type.id}" ${type.ready ? '' : 'disabled'}>
              <span class="ex-type-art"><img src="${esc(type.art)}" alt="" loading="lazy" /></span>
              <span class="ex-type-body">
                <strong>${esc(type.title)}</strong>
                <span class="t-hint">${esc(type.description)}</span>
              </span>
              ${type.ready ? '' : '<span class="ex-type-badge">Удахгүй</span>'}
            </button>`,
          ).join('')}
        </div>
      </div>`;
  }

  function editTemplate() {
    const meta = exerciseTypeMeta(draft.type);
    return `
      <div class="t-card">
        <h3>${editingId ? 'Дасгал засах' : 'Шинэ дасгал'} · ${esc(meta.title)}</h3>
        <p class="t-hint">${
          draft.type === 'match'
            ? `Заавар, ${MIN_PAIRS}–${MAX_PAIRS} хос зураг. 1–8 үе хүртэл.`
            : draft.type === 'sequence'
              ? `Заавар, ${MIN_STEPS}–${MAX_STEPS} алхам зураг. 1–8 үе хүртэл.`
              : draft.type === 'pairs'
                ? `Заавар, ${MIN_CARDS}–${MAX_CARDS} карт (хос автоматаар). 1–8 үе хүртэл.`
                : 'Асуулт, 2–3 зурагтай хариулт, яг нэг зөв. 1–8 үе хүртэл.'
        }</p>
        <input class="name-input" type="text" maxlength="${MAX_TITLE_LENGTH}" value="${esc(draft.title)}"
          placeholder="Дасгалын нэр (жишээ: Ойн амьтад)" data-ex-title />
        <input class="name-input" type="text" maxlength="${MAX_TOPIC_LENGTH}" value="${esc(draft.topic)}"
          placeholder="Сэдэв (заавал биш)" data-ex-topic />
        <div class="t-row">
          <span class="t-hint">Түвшин:</span>
          <div class="ex-levels">
            ${[1, 2]
              .map(
                (level) => `<button class="teacher-tab${draft.level === level ? ' active' : ''}" type="button"
                  data-ex-level="${level}">${level} — ${level === 1 ? 'хялбар' : 'хүнд'}</button>`,
              )
              .join('')}
          </div>
        </div>
      </div>

      ${draft.rounds.map(roundTemplate).join('')}

      <div class="t-row t-row-end">
        <button class="big-btn primary" type="button" data-ex-round-add
          ${draft.rounds.length >= MAX_ROUNDS ? 'disabled' : ''}>
          ＋ Үе нэмэх (${draft.rounds.length}/${MAX_ROUNDS})
        </button>
      </div>

      <div data-ex-check>${checkHtml()}</div>`;
  }

  function template() {
    return `
      ${listTemplate()}
      ${typePickerOpen ? typePickerTemplate() : editTemplate()}`;
  }

  function checkHtml() {
    const { ok, errors } = validateExercise(draft);
    const storage = storageState();
    return `
      <div class="t-card ex-check${ok ? ' ok' : ''}">
        <h3>${ok ? '✓ Шалгалт бүрэн' : `Засах зүйл (${errors.length})`}</h3>
        ${
          ok
            ? '<p class="t-hint">Бүх үе бэлэн. «ХАРАХ»-аар тоглож үзээд нийтэлж болно.</p>'
            : `<ul class="ex-errors">${errors.map((error) => `<li>${esc(error.message)}</li>`).join('')}</ul>`
        }
        ${
          storage.message
            ? `<p class="ex-storage ${storage.level}">⚠️ ${esc(storage.message)}</p>`
            : ''
        }
        <div class="t-row t-row-end">
          <button class="big-btn" type="button" data-ex-preview>👀 ХАРАХ</button>
          <button class="big-btn" type="button" data-ex-draft>💾 Ноорог хадгалах</button>
          <button class="big-btn primary" type="button" data-ex-publish ${ok ? '' : 'disabled'}>Нийтлэх</button>
        </div>
      </div>`;
  }

  function renderCheck(body) {
    const host = body.querySelector('[data-ex-check]');
    if (!host) return;
    host.innerHTML = checkHtml();
    bindCheck(body);
  }

  function bindCheck(body) {
    body.querySelector('[data-ex-preview]')?.addEventListener('click', openPreview);
    body.querySelector('[data-ex-draft]')?.addEventListener('click', () => save(body, 'draft'));
    body.querySelector('[data-ex-publish]')?.addEventListener('click', () => save(body, 'published'));
  }

  function refresh() {
    if (mounted) render(mounted);
  }

  // Үүлэнд зургийг `kind:'asset'` болгож нэг удаа, дасгалд зөвхөн ref бичнэ.
  async function pushCloud(record) {
    try {
      const packed = await packExercise(record);
      let ok = true;
      for (const asset of packed.assets) {
        if (!(await setClassItem(uid, CLOUD_BUCKET, asset.id, asset))) ok = false;
      }
      if (!(await setClassItem(uid, CLOUD_BUCKET, packed.exercise.id, packed.exercise))) ok = false;
      return ok;
    } catch {
      return false;
    }
  }

  // Локал → жагсаалт → (боломжтой бол) Firebase. Үүлэн алдаа нь аппыг эвдэхгүй.
  // Зургууд нь `asset:<hash>` ref болж, бодит bytes нь IndexedDB/asset бичлэгт
  // нэг л удаа хадгалагдана.
  async function persist(body, record, message) {
    exercises = sortExercises(upsertExercise(exercises, record));
    if (!(await keepLocal())) {
      say('Төхөөрөмж дээр хадгалж чадсангүй. Хадгалах зайгаа шалгана уу.');
      return;
    }
    editingId = record.id;
    draft = normalizeExercise(record);
    typePickerOpen = false;
    render(body);

    const cloudOk = await pushCloud(record);
    say(
      cloudOk
        ? message
        : `${message} Үүлэнд хадгалаагүй — төхөөрөмж дээр хадгалагдлаа.`,
    );
  }

  async function save(body, status) {
    const title = String(draft.title || '').trim();
    if (!title) {
      say('Дасгалын нэрээ бичнэ үү.');
      return;
    }
    if (status === 'published') {
      const result = validateExercise(draft);
      if (!result.ok) {
        say(result.errors[0].message);
        renderCheck(body);
        return;
      }
    }
    const record = normalizeExercise({ ...draft, status });
    await persist(
      body,
      record,
      status === 'published'
        ? `«${record.title}» нийтлэгдлээ.`
        : `«${record.title}» ноорог хадгалагдлаа.`,
    );
  }

  async function remove(id) {
    const found = exercises.find((item) => item.id === id);
    if (!found) return;
    // Локал санд ref хэлбэрээр хадгалагдсан зургийн id-ууд (in-memory нь data URL байж болно).
    const stored = readStoredExercises(uid).find((item) => item.id === id);
    const doomed = assetIdsOf(stored || found);

    exercises = sortExercises(removeStoredExercise(exercises, id));
    await keepLocal();
    if (editingId === id) startNew();
    refresh();
    const cloudOk = await removeClassItem(uid, CLOUD_BUCKET, id);

    // Зөвхөн үлдсэн дасгалд хэрэглэгдэхгүй зургуудыг цэвэрлэнэ (хуваалцсаныг үлдээнэ).
    const unused = unusedAssetIds(doomed, readStoredExercises(uid));
    let cleanup = '';
    if (unused.length) {
      const localOk = await removeLocalAssets(unused);
      let cloudCleaned = 0;
      if (cloudOk) {
        for (const assetId of unused) {
          if (await removeClassItem(uid, CLOUD_BUCKET, assetId)) cloudCleaned += 1;
        }
      }
      const allOk = localOk && (!cloudOk || cloudCleaned === unused.length);
      cleanup = allOk
        ? ` Ашиглагдаагүй ${unused.length} зураг цэвэрлэгдлээ.`
        : ' Зарим ашиглагдаагүй зургийг цэвэрлэж чадсангүй.';
    }

    say(
      (cloudOk
        ? `«${found.title || 'Дасгал'}» устгагдлаа. Холбогдсон од/дүн хэвээр үлдэнэ.`
        : `Төхөөрөмжөөс устгагдлаа. Үүлнээс устгаж чадсангүй.`) + cleanup,
    );
  }

  async function copy(id) {
    const found = exercises.find((item) => item.id === id);
    if (!found) return;
    const hydrated = await hydrateLocalExercise(found);
    const duplicate = duplicateExercise(hydrated);
    draft = duplicate;
    editingId = duplicate.id;
    typePickerOpen = false;
    exercises = sortExercises(upsertExercise(exercises, duplicate));
    await keepLocal();
    refresh();
    const cloudOk = await pushCloud(duplicate);
    say(
      cloudOk
        ? `«${duplicate.title}» хуулагдлаа — ноорог.`
        : `Хуулбар төхөөрөмж дээр хадгалагдлаа. Үүлэнд хадгалаагүй.`,
    );
  }

  // «ХАРАХ» — багш хүүхдийн нүдээр тоглоно (ижил `startQuiz` хөдөлгүүр).
  function openPreview() {
    const rounds =
      draft.type === 'match'
        ? matchToRounds(draft)
        : draft.type === 'sequence'
          ? sequenceToRounds(draft)
          : draft.type === 'pairs'
            ? pairsToRounds(draft)
            : exerciseToRounds(draft);
    if (!rounds.length) {
      say(
        draft.type === 'match'
          ? `Харахын тулд эхлээд нэг бүрэн үе бөглөнө үү: заавар ба ${MIN_PAIRS}–${MAX_PAIRS} хос зураг.`
          : draft.type === 'sequence'
            ? `Харахын тулд эхлээд нэг бүрэн үе бөглөнө үү: заавар ба ${MIN_STEPS}–${MAX_STEPS} алхам зураг.`
            : draft.type === 'pairs'
              ? `Харахын тулд эхлээд нэг бүрэн үе бөглөнө үү: заавар ба ${MIN_CARDS}–${MAX_CARDS} карт.`
              : 'Харахын тулд эхлээд нэг бүрэн үе бөглөнө үү: асуулт ба 2–3 зурагтай хариулт.',
      );
      return;
    }

    const overlay = document.createElement('div');
    overlay.className = 'sheet ex-preview';
    overlay.innerHTML = `
      <div class="sheet-card ex-preview-card">
        <div class="ex-preview-head">
          <strong>${esc(draft.title || 'Миний дасгал')}</strong>
          <span class="t-hint">Хүүхдийн нүдээр</span>
          <button class="icon-btn" type="button" data-preview-close aria-label="Хаах">✕</button>
        </div>
        <div class="ex-preview-dots" data-preview-dots></div>
        <div class="ex-preview-stage" data-preview-stage></div>
      </div>`;
    document.body.appendChild(overlay);

    const stage = overlay.querySelector('[data-preview-stage]');
    const dots = overlay.querySelector('[data-preview-dots]');
    let stars = 0;

    const close = () => {
      stopSpeech();
      overlay.remove();
    };

    overlay.querySelector('[data-preview-close]').addEventListener('click', close);
    overlay.addEventListener('click', (event) => {
      if (event.target === overlay) close();
    });

    startExercise(
      {
        root: stage,
        content(html) {
          stage.innerHTML = html;
        },
        star() {
          stars += 1;
        },
        progress(done, total) {
          dots.innerHTML = total
            ? Array.from(
                { length: total },
                (_, i) => `<span class="dot ${i < done ? 'done' : ''} ${i === done ? 'now' : ''}"></span>`,
              ).join('')
            : '';
        },
        miss() {},
        finish(result = {}) {
          const correct = Number(result.correct) || stars;
          const total = Number(result.total) || rounds.length;
          stage.innerHTML = `
            <div class="ex-preview-finish">
              <p class="finish-stars" aria-hidden="true">⭐</p>
              <h3>Дууслаа!</h3>
              <p class="t-hint">${correct}/${total} зөв · ${stars} од</p>
              <div class="t-row t-row-end">
                <button class="big-btn primary" type="button" data-preview-again>Дахин тоглох</button>
                <button class="big-btn" type="button" data-preview-done>Хаах</button>
              </div>
            </div>`;
          stage.querySelector('[data-preview-done]').addEventListener('click', close);
          stage.querySelector('[data-preview-again]').addEventListener('click', () => {
            close();
            openPreview();
          });
        },
      },
      normalizeExercise(draft),
    );
  }

  function bind(body) {
    const roundAt = (el, key) => Number(el.dataset[key]);

    body.querySelectorAll('[data-ex-title]').forEach((el) => {
      el.addEventListener('input', () => {
        draft.title = el.value.slice(0, MAX_TITLE_LENGTH);
      });
    });

    body.querySelectorAll('[data-ex-topic]').forEach((el) => {
      el.addEventListener('input', () => {
        draft.topic = el.value.slice(0, MAX_TOPIC_LENGTH);
      });
    });

    body.querySelectorAll('[data-ex-level]').forEach((btn) => {
      btn.addEventListener('click', () => {
        draft.level = Number(btn.dataset.exLevel) === 2 ? 2 : 1;
        render(body);
      });
    });

    body.querySelectorAll('[data-ex-question]').forEach((el) => {
      el.addEventListener('input', () => {
        const index = roundAt(el, 'exQuestion');
        draft.rounds[index].question = el.value.slice(0, MAX_QUESTION_LENGTH);
        const hint = body.querySelector(`[data-ex-words="${index}"]`);
        if (hint) hint.textContent = wordHint(draft.rounds[index].question);
      });
    });

    body.querySelectorAll('[data-ex-audio]').forEach((el) => {
      el.addEventListener('input', () => {
        const index = roundAt(el, 'exAudio');
        draft.rounds[index].audioText = el.value.slice(0, MAX_AUDIO_LENGTH);
      });
    });

    body.querySelectorAll('[data-ex-option-label]').forEach((el) => {
      el.addEventListener('input', () => {
        const round = draft.rounds[roundAt(el, 'exOptionLabel')];
        const option = round?.options[Number(el.dataset.option)];
        if (option) option.label = el.value.slice(0, MAX_LABEL_LENGTH);
      });
    });

    body.querySelectorAll('[data-ex-correct]').forEach((el) => {
      el.addEventListener('change', () => {
        const round = draft.rounds[roundAt(el, 'exCorrect')];
        if (round) round.correctIndex = Number(el.dataset.option);
      });
    });

    body.querySelector('[data-ex-round-add]')?.addEventListener('click', () => {
      if (draft.rounds.length >= MAX_ROUNDS) return;
      draft.rounds.push(emptyRound(draft.type));
      render(body);
    });

    body.querySelectorAll('[data-ex-round-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (draft.rounds.length <= 1) return;
        draft.rounds.splice(roundAt(btn, 'exRoundDel'), 1);
        render(body);
      });
    });

    body.querySelectorAll('[data-ex-step-add]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const round = draft.rounds[roundAt(btn, 'exStepAdd')];
        if (!round || round.steps.length >= MAX_STEPS) return;
        round.steps.push(emptyStep());
        render(body);
      });
    });

    body.querySelectorAll('[data-ex-step-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const round = draft.rounds[roundAt(btn, 'exStepDel')];
        const stepIndex = Number(btn.dataset.step);
        if (!round || round.steps.length <= MIN_STEPS) return;
        round.steps.splice(stepIndex, 1);
        render(body);
      });
    });

    body.querySelectorAll('[data-ex-step-up]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const round = draft.rounds[roundAt(btn, 'exStepUp')];
        const stepIndex = Number(btn.dataset.step);
        if (!round || stepIndex <= 0) return;
        [round.steps[stepIndex - 1], round.steps[stepIndex]] = [
          round.steps[stepIndex],
          round.steps[stepIndex - 1],
        ];
        render(body);
      });
    });

    body.querySelectorAll('[data-ex-step-down]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const round = draft.rounds[roundAt(btn, 'exStepDown')];
        const stepIndex = Number(btn.dataset.step);
        if (!round || stepIndex >= round.steps.length - 1) return;
        [round.steps[stepIndex], round.steps[stepIndex + 1]] = [
          round.steps[stepIndex + 1],
          round.steps[stepIndex],
        ];
        render(body);
      });
    });

    body.querySelectorAll('[data-ex-step-label]').forEach((el) => {
      el.addEventListener('input', () => {
        const round = draft.rounds[roundAt(el, 'exStepLabel')];
        const step = round?.steps[Number(el.dataset.step)];
        if (step) step.label = el.value.slice(0, MAX_LABEL_LENGTH);
      });
    });

    body.querySelectorAll('[data-ex-card-add]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const round = draft.rounds[roundAt(btn, 'exCardAdd')];
        if (!round || round.cards.length >= MAX_CARDS) return;
        round.cards.push(emptyCard());
        render(body);
      });
    });

    body.querySelectorAll('[data-ex-card-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const round = draft.rounds[roundAt(btn, 'exCardDel')];
        const cardIndex = Number(btn.dataset.card);
        if (!round || round.cards.length <= MIN_CARDS) return;
        round.cards.splice(cardIndex, 1);
        render(body);
      });
    });

    body.querySelectorAll('[data-ex-card-label]').forEach((el) => {
      el.addEventListener('input', () => {
        const round = draft.rounds[roundAt(el, 'exCardLabel')];
        const card = round?.cards[Number(el.dataset.card)];
        if (card) card.label = el.value.slice(0, MAX_LABEL_LENGTH);
      });
    });

    body.querySelectorAll('[data-ex-pair-add]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const round = draft.rounds[roundAt(btn, 'exPairAdd')];
        if (!round || round.pairs.length >= MAX_PAIRS) return;
        round.pairs.push(emptyPair());
        render(body);
      });
    });

    body.querySelectorAll('[data-ex-pair-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const round = draft.rounds[roundAt(btn, 'exPairDel')];
        const pairIndex = Number(btn.dataset.pair);
        if (!round || round.pairs.length <= MIN_PAIRS) return;
        round.pairs.splice(pairIndex, 1);
        render(body);
      });
    });

    body.querySelectorAll('[data-ex-pair-label]').forEach((el) => {
      el.addEventListener('input', () => {
        const round = draft.rounds[roundAt(el, 'exPairLabel')];
        const pair = round?.pairs[Number(el.dataset.pair)];
        const side = el.dataset.side === 'right' ? 'right' : 'left';
        if (pair?.[side]) pair[side].label = el.value.slice(0, MAX_LABEL_LENGTH);
      });
    });

    body.querySelectorAll('[data-ex-option-add]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const round = draft.rounds[roundAt(btn, 'exOptionAdd')];
        if (!round || round.options.length >= MAX_OPTIONS) return;
        round.options.push({ imageSrc: '', label: '' });
        render(body);
      });
    });

    body.querySelectorAll('[data-ex-option-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const round = draft.rounds[roundAt(btn, 'exOptionDel')];
        const index = Number(btn.dataset.option);
        if (!round || round.options.length <= MIN_OPTIONS) return;
        round.options.splice(index, 1);
        if (round.correctIndex === index) round.correctIndex = 0;
        else if (round.correctIndex > index) round.correctIndex -= 1;
        render(body);
      });
    });

    body.querySelectorAll('[data-ex-question-image-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const round = draft.rounds[roundAt(btn, 'exQuestionImageDel')];
        if (!round) return;
        round.imageSrc = '';
        render(body);
      });
    });

    body.querySelectorAll('[data-ex-new]').forEach((btn) => {
      btn.addEventListener('click', () => {
        startNew();
        typePickerOpen = true;
        render(body);
        say('Дасгалын төрлөө сонгоно уу.');
      });
    });

    body.querySelectorAll('[data-ex-type]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.disabled) return;
        startNew(btn.dataset.exType);
        render(body);
        say(`«${exerciseTypeMeta(draft.type).title}» төрлөөр шинэ дасгал үүсгэж байна.`);
      });
    });

    body.querySelector('[data-ex-type-cancel]')?.addEventListener('click', () => {
      typePickerOpen = false;
      render(body);
    });

    body.querySelectorAll('[data-ex-edit]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!(await loadExercise(btn.dataset.exEdit))) return;
        render(body);
        say(`«${draft.title}» засаж байна.`);
      });
    });

    body.querySelectorAll('[data-ex-copy]').forEach((btn) => {
      btn.addEventListener('click', () => copy(btn.dataset.exCopy));
    });

    body.querySelectorAll('[data-ex-remove]').forEach((btn) => {
      btn.addEventListener('click', () => remove(btn.dataset.exRemove));
    });

    const pickImage = async (input, apply) => {
      const file = input.files?.[0];
      input.value = '';
      if (!file) return;
      const result = await compressExerciseImage(file);
      if (!result.ok) {
        say(result.message);
        return;
      }
      apply(result.url);
      const kb = Math.max(1, Math.round(result.bytes / 1024));
      const storage = storageState();
      say(
        storage.level === 'ok'
          ? `Зураг бэлэн боллоо (${kb} KB).`
          : `Зураг бэлэн боллоо (${kb} KB). ${storage.message}`,
      );
      render(body);
    };

    body.querySelectorAll('[data-ex-question-image]').forEach((input) => {
      input.addEventListener('change', () =>
        pickImage(input, (url) => {
          const round = draft.rounds[roundAt(input, 'exQuestionImage')];
          if (round) round.imageSrc = url;
        }),
      );
    });

    body.querySelectorAll('[data-ex-option-image]').forEach((input) => {
      input.addEventListener('change', () =>
        pickImage(input, (url) => {
          const round = draft.rounds[roundAt(input, 'exOptionImage')];
          const option = round?.options[Number(input.dataset.option)];
          if (option) option.imageSrc = url;
        }),
      );
    });

    body.querySelectorAll('[data-ex-pair-image]').forEach((input) => {
      input.addEventListener('change', () =>
        pickImage(input, (url) => {
          const round = draft.rounds[roundAt(input, 'exPairImage')];
          const pair = round?.pairs[Number(input.dataset.pair)];
          const side = input.dataset.side === 'right' ? 'right' : 'left';
          if (pair?.[side]) pair[side].imageSrc = url;
        }),
      );
    });

    body.querySelectorAll('[data-ex-step-image]').forEach((input) => {
      input.addEventListener('change', () =>
        pickImage(input, (url) => {
          const round = draft.rounds[roundAt(input, 'exStepImage')];
          const step = round?.steps[Number(input.dataset.step)];
          if (step) step.imageSrc = url;
        }),
      );
    });

    body.querySelectorAll('[data-ex-card-image]').forEach((input) => {
      input.addEventListener('change', () =>
        pickImage(input, (url) => {
          const round = draft.rounds[roundAt(input, 'exCardImage')];
          const card = round?.cards[Number(input.dataset.card)];
          if (card) card.imageSrc = url;
        }),
      );
    });

    if (!body.dataset.exCheckLive) {
      body.dataset.exCheckLive = '1';
      const live = () => renderCheck(body);
      body.addEventListener('input', live);
      body.addEventListener('change', live);
    }

    bindCheck(body);
  }

  function render(body) {
    mounted = body;
    body.innerHTML = template();
    bind(body);
  }

  // Үүлнээс ирсэн жагсаалтыг локалтай нэгтгэнэ (локал-онли бичлэг хадгалагдана).
  async function setExercises(remote) {
    if (!Array.isArray(remote)) return;
    const byId = new Map();
    remote.forEach((item) => {
      const normalized = normalizeExercise(item);
      byId.set(normalized.id, normalized);
    });
    exercises.forEach((item) => {
      if (!byId.has(item.id)) byId.set(item.id, item);
    });
    exercises = sortExercises([...byId.values()]);
    await keepLocal();
    refresh();
  }

  return { render, setExercises };
}
