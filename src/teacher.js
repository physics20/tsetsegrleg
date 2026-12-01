import QRCode from 'qrcode';
import { stopSpeech } from './audio.js';
import { buildInviteLink, getClassMembers, getClassSessions } from './classlink.js';
import { ensureClassToken, formatToken, readCachedToken } from './membership.js';
import { registerCustomGame } from './customquiz.js';
import { createExerciseEditor } from './exercise-editor.js';
import { cloudAssets, hydrateExercise, hydrateLocalExercises } from './exercise-assets.js';
import { readStoredExercises } from './exercises.js';
import {
  loadClassItems,
  pushClassItem,
  removeClassItem,
  updateClassItem,
} from './firebase.js';
import './teacher.css';

const AVATARS = ['🐰', '🐻', '🦊', '🐼', '🐥', '🐨', '🦋', '🐸', '🐶', '🐱'];
const AGES = ['3', '4', '5', '6'];

function esc(value) {
  return String(value ?? '').replace(
    /[&<>"']/g,
    (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch],
  );
}

// Зургийг жижигрүүлж data URL болгоно (үүлэнд багтаахын тулд).
function readImageScaled(file, maxSide = 480, quality = 0.72) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = reject;
      img.src = String(reader.result || '');
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function cacheKey(uid, bucket) {
  return `misheel-teacher-v1:${uid}:${bucket}`;
}

function readCache(uid, bucket) {
  try {
    const value = JSON.parse(localStorage.getItem(cacheKey(uid, bucket)));
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function writeCache(uid, bucket, list) {
  const limit = bucket === 'drawings' ? 12 : bucket === 'questions' ? 24 : 60;
  try {
    localStorage.setItem(cacheKey(uid, bucket), JSON.stringify(list.slice(0, limit)));
  } catch {
    /* storage дүүрсэн */
  }
}

function accuracyColor(percent, total) {
  if (!total) return 'muted';
  if (percent >= 80) return 'green';
  if (percent >= 50) return 'yellow';
  return 'red';
}

function printWindow(html) {
  const win = window.open('', '_blank');
  if (!win) {
    alert('Хэвлэх цонх нээгдсэнгүй. Popup блоклосон эсэхийг шалгана уу.');
    return;
  }
  win.document.write(`<!doctype html><html lang="mn"><head><meta charset="utf-8" />
    <title>Мишээлтэй тоглоё — хэвлэл</title>
    <style>
      body{font-family:'Nunito',Segoe UI,sans-serif;padding:18px;color:#2e2a3b}
      h1{font-size:20px;margin:0 0 12px}
      .cards{display:flex;flex-wrap:wrap;gap:12px}
      .card{width:150px;border:2px dashed #c9b9a4;border-radius:14px;padding:10px;text-align:center}
      .card img{width:110px;height:110px;margin:0 auto}
      .card strong{display:block;font-size:15px;margin:4px 0 2px}
      .card small{display:block;font-size:11px;color:#6b5b86}
      .code{font-size:18px;font-weight:900;letter-spacing:.16em;margin:8px 0}
      @media print{.card{break-inside:avoid}}
    </style></head><body>${html}</body></html>`);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 500);
}

function exportCSV(rows, filename) {
  const lines = rows.map((row) => row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','));
  const blob = new Blob([`\uFEFF${lines.join('\n')}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function openTeacherPanel({
  account,
  children = [],
  games = {},
  results = [],
  addChild = () => null,
  updateChild = () => {},
  removeChild = () => {},
  playGame = null,
  initialTab = 'students',
  onClose = () => {},
}) {
  const uid = account?.uid;
  if (!uid) return;

  const className = readLocalClassName();
  let code = formatToken(readCachedToken(uid));
  let link = buildInviteLink({ uid, name: account.name, className });

  // «Миний тоглоом» ба «Дасгал» нэг «library» таб дотор хоёр хэсэг.
  let libraryTab = initialTab === 'exercises' ? 'exercises' : 'games';
  let tab =
    initialTab === 'games' || initialTab === 'exercises' ? 'library' : initialTab || 'students';
  let busy = true;
  let notice = '';
  let avatarPick = '🐰';
  let assignments = [];
  let questions = [];
  let invites = [];
  let drawings = [];
  let sessions = [];
  let members = [];
  let selectedGames = new Set();
  let assignTarget = 'class';
  let childStats = new Map();

  // Багшийн өөрөө зохиосон сорил тоглоомууд ба шинэ тоглоомын ноорог.
  let quizzes = [];
  let exercises = [];
  let editingId = '';
  const draftQuiz = { title: '', emoji: '🎯', questions: [] };
  const draftQ = {
    text: '',
    image: '',
    type: 'text',
    options: [
      { text: '', image: '' },
      { text: '', image: '' },
      { text: '', image: '' },
    ],
    correct: 0,
  };

  const sheet = document.createElement('div');
  sheet.className = 'sheet teacher-sheet';
  sheet.innerHTML = `
    <div class="sheet-card teacher-card">
      <div class="teacher-head">
        <div>
          <p class="eyebrow">Багш</p>
          <h2>Багшийн самбар</h2>
        </div>
        <button class="icon-btn" type="button" data-t-close aria-label="Хаах">✕</button>
      </div>
      <div class="teacher-code">
        <span>Ангийн код</span>
        <code data-t-code>${esc(code || '…')}</code>
        <button class="link-btn" type="button" data-t-copy-code>Хуулах</button>
      </div>
      <div class="teacher-tabs" role="tablist">
        ${[
          ['students', '🧒', 'Сурагчид'],
          ['assign', '🎯', 'Даалгавар'],
          ['library', '🎮', 'Миний тоглоом, дасгал'],
          ['report', '📊', 'Тайлан'],
          ['approve', '🖼️', 'Батлах'],
          ['parents', '✉️', 'Эцэг эх'],
        ]
          .map(
            ([id, emoji, label]) =>
              `<button class="teacher-tab${id === tab ? ' active' : ''}" type="button" data-t-tab="${id}">${emoji} ${label}</button>`,
          )
          .join('')}
      </div>
      <p class="teacher-notice" data-t-notice>${notice ? esc(notice) : ''}</p>
      <div class="teacher-body" data-t-body><p class="empty-line">Татаж байна…</p></div>
    </div>`;
  document.body.appendChild(sheet);

  const body = sheet.querySelector('[data-t-body]');
  const noticeEl = sheet.querySelector('[data-t-notice]');

  const say = (message) => {
    notice = message;
    noticeEl.textContent = message;
  };

  // «Дасгал» хэсэг — зөвхөн «Зурагтай асуулт» засварлагч. Ноорог нь самбар
  // нээлттэй байх хугацаанд хадгалагдаж, хэсэг солиход алдагдахгүй.
  const exerciseEditor = createExerciseEditor({ say, esc, uid });

  function readLocalClassName() {
    try {
      const raw = JSON.parse(localStorage.getItem(`misheel-class-v1:${uid}`));
      return raw?.name || 'Миний анги';
    } catch {
      return 'Миний анги';
    }
  }

  const close = () => {
    stopSpeech();
    sheet.remove();
    onClose();
  };

  sheet.querySelector('[data-t-close]').addEventListener('click', close);
  sheet.addEventListener('click', (e) => {
    if (e.target === sheet) close();
  });
  sheet.querySelector('[data-t-copy-code]').addEventListener('click', (e) => {
    const btn = e.currentTarget;
    navigator.clipboard?.writeText(code).then(() => {
      btn.textContent = 'Хуулагдлаа ✓';
      setTimeout(() => {
        btn.textContent = 'Хуулах';
      }, 1500);
    });
  });

  ensureClassToken(uid, className)
    .then((token) => {
      if (!token) return;
      code = formatToken(token);
      link = buildInviteLink({ uid, name: account.name, className, token });
      const codeEl = sheet.querySelector('[data-t-code]');
      if (codeEl) codeEl.textContent = code;
    })
    .catch(() => {});

  sheet.querySelectorAll('[data-t-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      tab = btn.dataset.tTab;
      sheet.querySelectorAll('[data-t-tab]').forEach((b) => b.classList.toggle('active', b.dataset.tTab === tab));
      render();
    });
  });

  const roster = () => {
    const byName = new Map();
    children.forEach((c) => byName.set(String(c.name).toLowerCase(), { ...c, source: 'local' }));
    members.forEach((m) => {
      const key = String(m.childName || '').toLowerCase();
      if (!key || byName.has(key)) return;
      byName.set(key, {
        id: `m-${key}`,
        name: m.childName,
        emoji: '🧒',
        age: '',
        source: 'class',
        parentName: m.parentName,
      });
    });
    return [...byName.values()];
  };

  function renderStudents() {
    const list = roster();
    body.innerHTML = `
      <form class="t-card" data-t-student-form>
        <h3>Сурагч нэмэх</h3>
        <p class="t-hint">Зөвхөн нэр/хоч, нас, аватар амьтан. Овог, хаяг, төрсөн огноо асуухгүй.</p>
        <div class="t-row">
          <input class="name-input" name="name" maxlength="16" placeholder="Нэр эсвэл хоч" autocomplete="off" />
          <select class="name-input t-age" name="age" aria-label="Нас">
            ${AGES.map((a) => `<option value="${a}"${a === '4' ? ' selected' : ''}>${a} нас</option>`).join('')}
          </select>
          <input class="name-input" name="group" maxlength="20" placeholder="Бүлэг (заавал биш)" autocomplete="off" />
        </div>
        <div class="t-avatars" role="radiogroup" aria-label="Аватар амьтан">
          ${AVATARS.map(
            (emoji) =>
              `<button class="t-avatar${emoji === avatarPick ? ' active' : ''}" type="button" data-avatar="${emoji}" aria-pressed="${emoji === avatarPick}">${emoji}</button>`,
          ).join('')}
        </div>
        <button class="big-btn primary" type="submit">＋ Сурагч нэмэх</button>
      </form>

      <div class="t-card">
        <h3>Ангийн сурагчид (${list.length})</h3>
        ${
          list.length
            ? `<div class="t-list">${list
                .map(
                  (c) => `
              <div class="t-item">
                <span class="t-item-emoji">${c.emoji || '🧒'}</span>
                <span class="t-item-main">
                  <strong>${esc(c.name)}</strong>
                  <small>${c.age ? `${esc(c.age)} нас · ` : ''}${c.group ? `${esc(c.group)} · ` : ''}${c.source === 'class' ? esc(c.parentName || 'Эцэг эх') : 'Миний бүртгэл'}</small>
                </span>
                <button class="big-btn t-mini" type="button" data-card="${esc(c.id)}">QR карт</button>
              </div>`,
                )
                .join('')}</div>`
            : '<p class="empty-line">Сурагч байхгүй. Дээрх формоор нэмнэ үү.</p>'
        }
        <div class="t-row t-row-end">
          <button class="big-btn" type="button" data-copy-link>🔗 Ангийн линк хуулах</button>
          <button class="big-btn" type="button" data-print-all>🖨 Бүх карт хэвлэх</button>
        </div>
      </div>`;

    body.querySelectorAll('[data-avatar]').forEach((btn) => {
      btn.addEventListener('click', () => {
        avatarPick = btn.dataset.avatar;
        body.querySelectorAll('[data-avatar]').forEach((b) => {
          b.classList.toggle('active', b.dataset.avatar === avatarPick);
          b.setAttribute('aria-pressed', String(b.dataset.avatar === avatarPick));
        });
      });
    });

    body.querySelector('[data-t-student-form]').addEventListener('submit', (e) => {
      e.preventDefault();
      const form = e.currentTarget;
      const data = new FormData(form);
      const name = String(data.get('name') || '').trim().slice(0, 16);
      const age = String(data.get('age') || '');
      const group = String(data.get('group') || '').trim().slice(0, 20);
      if (!name) return;
      const child = addChild(name, { emoji: avatarPick, age, group });
      if (child) {
        say(`«${child.name}» нэмэгдлээ.`);
        renderStudents();
      }
    });

    const printCards = async (listToPrint) => {
      const cards = await Promise.all(
        listToPrint.map(async (c) => {
          const qr = await QRCode.toDataURL(link, { margin: 1, width: 240, color: { dark: '#2e2a3b', light: '#ffffff' } });
          return `<div class="card"><img src="${qr}" alt="" /><strong>${esc(c.name)}</strong><small>${esc(className)}</small><span class="code">${esc(code)}</span></div>`;
        }),
      );
      printWindow(`<h1>${esc(className)} — сурагчийн QR карт</h1><div class="cards">${cards.join('')}</div>`);
    };

    body.querySelector('[data-print-all]').addEventListener('click', () => printCards(list));
    body.querySelectorAll('[data-card]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const child = list.find((c) => String(c.id) === btn.dataset.card) || { name: 'Сурагч' };
        printCards([child]);
      });
    });
    body.querySelector('[data-copy-link]').addEventListener('click', (e) => {
      navigator.clipboard?.writeText(link).then(() => {
        e.currentTarget.textContent = 'Хуулагдлаа ✓';
      });
    });

  }

  function renderAssign() {
    const list = roster();
    body.innerHTML = `
      <div class="t-card">
        <h3>Тоглоомын багц оноох</h3>
        <p class="t-hint">Тоглоомыг сонгоод анги эсвэл хүүхэд тус бүрт онооно.</p>
        <div class="t-games">
          ${Object.values(games)
            .map(
              (g) =>
                `<button class="t-game${selectedGames.has(g.id) ? ' active' : ''}" type="button" data-assign-game="${g.id}">
                  <span>${g.emoji}</span>${esc(g.title)}
                </button>`,
            )
            .join('')}
        </div>
        <div class="t-row">
          <select class="name-input" data-assign-target aria-label="Хэнд оноох">
            <option value="class">Бүх анги</option>
            ${list.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}
          </select>
          <button class="big-btn primary" type="button" data-assign-save>Оноох</button>
        </div>
      </div>

      <div class="t-card">
        <h3>Оноосон даалгавар (${assignments.length})</h3>
        ${
          assignments.length
            ? `<div class="t-list">${assignments
                .map(
                  (a) => `
              <div class="t-item">
                <span class="t-item-main">
                  <strong>${esc(a.target === 'class' ? 'Бүх анги' : a.childName || 'Хүүхэд')}</strong>
                  <small>${(a.games || []).map((id) => esc(games[id]?.title || id)).join(' · ')}</small>
                </span>
                <button class="icon-btn danger" type="button" data-assign-del="${esc(a.id)}" aria-label="Устгах">🗑</button>
              </div>`,
                )
                .join('')}</div>`
            : '<p class="empty-line">Одоогоор даалгавар байхгүй.</p>'
        }
      </div>`;

    body.querySelectorAll('[data-assign-game]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.assignGame;
        if (selectedGames.has(id)) selectedGames.delete(id);
        else selectedGames.add(id);
        btn.classList.toggle('active', selectedGames.has(id));
      });
    });

    body.querySelector('[data-assign-save]').addEventListener('click', async () => {
      if (!selectedGames.size) {
        say('Эхлээд дор хаяж нэг тоглоом сонгоно уу.');
        return;
      }
      const targetId = body.querySelector('[data-assign-target]').value;
      const targetChild = list.find((c) => String(c.id) === targetId);
      const item = {
        target: targetId === 'class' ? 'class' : 'child',
        childName: targetChild?.name || '',
        games: [...selectedGames],
        at: new Date().toISOString(),
      };
      const id = (await pushClassItem(uid, 'assignments', item)) || `a${Date.now()}`;
      assignments = [{ ...item, id }, ...assignments];
      writeCache(uid, 'assignments', assignments);
      selectedGames = new Set();
      say('Даалгавар оноогдлоо.');
      renderAssign();
    });

    body.querySelectorAll('[data-assign-del]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        assignments = assignments.filter((a) => a.id !== btn.dataset.assignDel);
        writeCache(uid, 'assignments', assignments);
        await removeClassItem(uid, 'assignments', btn.dataset.assignDel);
        renderAssign();
      });
    });
  }

  function renderLibrary() {
    body.innerHTML = `
      <div class="library-tabs" role="tablist" aria-label="Миний тоглоом ба дасгал">
        <button class="library-tab${libraryTab === 'games' ? ' active' : ''}" type="button" role="tab"
          aria-selected="${libraryTab === 'games'}" data-lib-tab="games">🎮 Миний тоглоом</button>
        <button class="library-tab${libraryTab === 'exercises' ? ' active' : ''}" type="button" role="tab"
          aria-selected="${libraryTab === 'exercises'}" data-lib-tab="exercises">🧩 Дасгал</button>
      </div>
      <div class="library-stage" data-lib-stage role="tabpanel"></div>`;

    body.querySelectorAll('[data-lib-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = btn.dataset.libTab === 'exercises' ? 'exercises' : 'games';
        if (next === libraryTab) return;
        libraryTab = next;
        renderLibrary();
      });
    });

    const stage = body.querySelector('[data-lib-stage]');
    if (libraryTab === 'exercises') exerciseEditor.render(stage);
    else renderGames(stage);
  }

  // `target` нь «Миний тоглоом, дасгал» доторх stage; эсвэл бүх самбарын body.
  function renderGames(target = body) {
    const body = target;
    const letters = ['🔤', '📷'];
    body.innerHTML = `
      <div class="t-card">
        <h3>Миний тоглоомууд (${quizzes.length})</h3>
        <p class="t-hint">Өөрийн асуултаас сорил тоглоом бүтээгээд ангийн хүүхдүүд тоглоно.</p>
        ${
          quizzes.length
            ? `<div class="t-list">${quizzes
                .map(
                  (q) => `
              <div class="t-item">
                <span class="t-item-emoji">${esc(q.emoji || '🎯')}</span>
                <span class="t-item-main">
                  <strong>${esc(q.title)}</strong>
                  <small>${(q.questions || []).length} асуулт${q.at ? ` · ${esc(String(q.at).slice(0, 10))}` : ''}</small>
                </span>
                <button class="big-btn t-mini" type="button" data-quiz-play="${esc(q.id)}">▶ Тоглох</button>
                <button class="icon-btn" type="button" data-quiz-edit="${esc(q.id)}" aria-label="Засах">✏️</button>
                <button class="icon-btn danger" type="button" data-quiz-del="${esc(q.id)}" aria-label="Устгах">🗑</button>
              </div>`,
                )
                .join('')}</div>`
            : '<p class="empty-line">Одоогоор тоглоом байхгүй. Доорх формоор эхний сорилоо бүтээгээрэй.</p>'
        }
      </div>

      <div class="t-card">
        <h3>${editingId ? 'Тоглоом засах' : 'Шинэ тоглоом'}</h3>
        <p class="t-hint">Нэр, дүрсээ сонгоод асуултаа нэмнэ. Асуулт бүрт хариулт нь зураг эсвэл текст байж болно.</p>
        <div class="t-row">
          <input class="name-input" name="title" maxlength="40" value="${esc(draftQuiz.title)}" placeholder="Тоглоомын нэр (жишээ: Миний амьтад)" />
          <select class="name-input t-age" name="emoji" aria-label="Дүрс">
            ${['🎯', '🐰', '🍎', '🔤', '🌳', '🚜']
              .map((em) => `<option value="${em}"${em === draftQuiz.emoji ? ' selected' : ''}>${em}</option>`)
              .join('')}
          </select>
        </div>

        <h4 class="t-sub">Асуулт нэмэх</h4>
        <div class="t-row">
          <input class="name-input" maxlength="60" value="${esc(draftQ.text)}" placeholder="Асуулт (жишээ: Энэ ямар амьтан бэ?)" data-dq-text />
        </div>
        <div class="t-row">
          <label class="big-btn t-file">🖼 Асуултын зураг (заавал биш)<input type="file" accept="image/*" hidden data-dq-image /></label>
          <span class="t-thumb" data-dq-thumb>${draftQ.image ? `<img src="${esc(draftQ.image)}" alt="" />` : ''}</span>
        </div>
        <div class="t-row">
          <label class="t-option"><input type="radio" name="dqtype" value="text"${draftQ.type === 'text' ? ' checked' : ''} /> 🔤 Текстэн хариулт</label>
          <label class="t-option"><input type="radio" name="dqtype" value="image"${draftQ.type === 'image' ? ' checked' : ''} /> 📷 Зурган хариулт</label>
        </div>
        ${draftQ.options
          .map((opt, i) =>
            draftQ.type === 'image'
              ? `<div class="t-row">
                   <label class="t-option"><input type="radio" name="dqcorrect" value="${i}"${i === draftQ.correct ? ' checked' : ''} /> ${i + 1}</label>
                   <label class="big-btn t-file">${letters[1]} Зураг<input type="file" accept="image/*" hidden data-dq-opt="${i}" /></label>
                   <span class="t-thumb" data-dq-opt-thumb="${i}">${opt.image ? `<img src="${esc(opt.image)}" alt="" />` : ''}</span>
                 </div>`
              : `<div class="t-row">
                   <label class="t-option"><input type="radio" name="dqcorrect" value="${i}"${i === draftQ.correct ? ' checked' : ''} /> ${i + 1}</label>
                   <input class="name-input" maxlength="24" value="${esc(opt.text)}" placeholder="Хариулт ${i + 1}" data-dq-opt-text="${i}" />
                 </div>`,
          )
          .join('')}
        <div class="t-row t-row-end">
          <button class="big-btn" type="button" data-dq-add>＋ Асуулт нэмэх</button>
        </div>

        <h4 class="t-sub">Энэ тоглоомын асуултууд (${draftQuiz.questions.length})</h4>
        ${
          draftQuiz.questions.length
            ? `<div class="t-list">${draftQuiz.questions
                .map(
                  (q, i) => `
              <div class="t-item">
                ${q.image ? `<img class="t-thumb-img" src="${esc(q.image)}" alt="" />` : '<span class="t-item-emoji">✍️</span>'}
                <span class="t-item-main">
                  <strong>${esc(q.text)}</strong>
                  <small>${q.type === 'image' ? 'Зурган хариулт' : 'Текстэн хариулт'} · ${(q.options || []).length} сонголт</small>
                </span>
                <button class="icon-btn danger" type="button" data-dq-del="${i}" aria-label="Устгах">🗑</button>
              </div>`,
                )
                .join('')}</div>`
            : '<p class="empty-line">Асуулт нэмээгүй байна.</p>'
        }

        ${
          questions.length
            ? `<p class="t-hint">Бэлэн асуултаас нэмэх:</p>
               <div class="t-games">${questions
                 .map(
                   (q) => `<button class="t-game" type="button" data-q-pick="${esc(q.id)}"><span>➕</span>${esc(q.text)}</button>`,
                 )
                 .join('')}</div>`
            : ''
        }

        <div class="t-row t-row-end">
          ${editingId ? '<button class="big-btn" type="button" data-quiz-cancel>✖ Болих</button>' : ''}
          <button class="big-btn primary" type="button" data-quiz-save>${
            editingId ? '💾 Өөрчлөлт хадгалах' : '💾 Тоглоом хадгалах'
          }</button>
        </div>
      </div>`;

    body.querySelector('[name="title"]').addEventListener('input', (e) => {
      draftQuiz.title = e.target.value;
    });
    body.querySelector('[name="emoji"]').addEventListener('change', (e) => {
      draftQuiz.emoji = e.target.value;
    });
    body.querySelector('[data-dq-text]').addEventListener('input', (e) => {
      draftQ.text = e.target.value;
    });
    body.querySelectorAll('[name="dqtype"]').forEach((el) => {
      el.addEventListener('change', () => {
        draftQ.type = el.value;
        draftQ.correct = 0;
        renderGames(body);
      });
    });
    body.querySelectorAll('[name="dqcorrect"]').forEach((el) => {
      el.addEventListener('change', () => {
        draftQ.correct = Number(el.value) || 0;
      });
    });
    body.querySelectorAll('[data-dq-opt-text]').forEach((el) => {
      el.addEventListener('input', () => {
        const slot = draftQ.options[Number(el.dataset.dqOptText)];
        if (slot) slot.text = el.value;
      });
    });
    body.querySelector('[data-dq-image]').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        draftQ.image = await readImageScaled(file, 480);
        renderGames(body);
      } catch {
        say('Зургийг уншиж чадсангүй.');
      }
    });
    body.querySelectorAll('[data-dq-opt]').forEach((el) => {
      el.addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          const slot = draftQ.options[Number(el.dataset.dqOpt)];
          if (!slot) return;
          slot.image = await readImageScaled(file, 320);
          renderGames(body);
        } catch {
          say('Зургийг уншиж чадсангүй.');
        }
      });
    });

    body.querySelector('[data-dq-add]').addEventListener('click', () => {
      const text = String(draftQ.text || '').trim().slice(0, 60);
      if (!text) {
        say('Эхлээд асуултын текстийг бичнэ үү.');
        return;
      }
      const kept = [];
      for (const opt of draftQ.options) {
        const value = draftQ.type === 'image' ? String(opt.image || '') : String(opt.text || '').trim().slice(0, 24);
        if (!value) break;
        kept.push(draftQ.type === 'image' ? { image: value } : { text: value });
      }
      if (kept.length < 2) {
        say(
          draftQ.type === 'image'
            ? 'Эхний 2 зурган хариултаа сонгоно уу.'
            : 'Эхний 2 хариултаа бичнэ үү.',
        );
        return;
      }
      draftQuiz.questions.push({
        text,
        image: String(draftQ.image || ''),
        type: draftQ.type,
        options: kept,
        correct: Math.min(Number(draftQ.correct) || 0, kept.length - 1),
      });
      draftQ.text = '';
      draftQ.image = '';
      draftQ.type = 'text';
      draftQ.correct = 0;
      draftQ.options = [
        { text: '', image: '' },
        { text: '', image: '' },
        { text: '', image: '' },
      ];
      say('Асуулт тоглоомд нэмэгдлээ.');
      renderGames(body);
    });

    body.querySelectorAll('[data-dq-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        draftQuiz.questions.splice(Number(btn.dataset.dqDel), 1);
        renderGames(body);
      });
    });

    body.querySelectorAll('[data-q-pick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const q = questions.find((item) => item.id === btn.dataset.qPick);
        if (!q) return;
        const options = (Array.isArray(q.options) ? q.options : [])
          .map((t) => String(t || '').trim().slice(0, 24))
          .filter(Boolean)
          .map((t) => ({ text: t }));
        if (options.length < 2) {
          say('Энэ асуултад хариулт хүрэлцэхгүй байна.');
          return;
        }
        draftQuiz.questions.push({
          text: String(q.text || '').slice(0, 60),
          image: String(q.image || ''),
          type: 'text',
          options,
          correct: Math.min(Number(q.correct) || 0, options.length - 1),
        });
        say('Сангаас нэмэгдлээ.');
        renderGames(body);
      });
    });

    body.querySelectorAll('[data-quiz-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const quiz = quizzes.find((q) => q.id === btn.dataset.quizEdit);
        if (!quiz) return;
        editingId = quiz.id;
        draftQuiz.title = quiz.title || '';
        draftQuiz.emoji = quiz.emoji || '🎯';
        draftQuiz.questions = (quiz.questions || []).map((q) => {
          const options = (Array.isArray(q.options) ? q.options : []).map((o) => ({
            text: String(o?.text || ''),
            image: String(o?.image || ''),
          }));
          return {
            text: String(q.text || ''),
            image: String(q.image || ''),
            type: q.type === 'image' ? 'image' : 'text',
            options: options.length ? options : [{ text: '', image: '' }, { text: '', image: '' }],
            correct: Number(q.correct) || 0,
          };
        });
        draftQ.text = '';
        draftQ.image = '';
        draftQ.type = 'text';
        draftQ.correct = 0;
        say(`«${quiz.title}» засаж байна.`);
        renderGames(body);
        body.querySelector('[data-quiz-save]')?.closest('.t-card')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
      });
    });

    body.querySelectorAll('[data-quiz-cancel]').forEach((btn) => {
      btn.addEventListener('click', () => {
        editingId = '';
        draftQuiz.title = '';
        draftQuiz.questions = [];
        say('Засах цуцлагдлаа.');
        renderGames(body);
      });
    });

    body.querySelector('[data-quiz-save]').addEventListener('click', async () => {
      const title = String(draftQuiz.title || '').trim().slice(0, 40);
      if (!title) {
        say('Тоглоомын нэрээ бичнэ үү.');
        return;
      }
      if (!draftQuiz.questions.length) {
        say('Дор хаяж нэг асуулт нэмнэ үү.');
        return;
      }
      const fields = {
        title,
        emoji: draftQuiz.emoji || '🎯',
        questions: draftQuiz.questions.slice(0, 20),
        at: new Date().toISOString(),
      };

      // Засаж байгаа бол хуучин бичлэгийг шинэчилнэ.
      if (editingId) {
        const ok = await updateClassItem(uid, 'assignments', editingId, fields);
        const index = quizzes.findIndex((q) => q.id === editingId);
        if (index >= 0) {
          quizzes[index] = { ...quizzes[index], ...fields };
          registerCustomGame(quizzes[index]);
        }
        writeCache(uid, 'quizzes', quizzes);
        editingId = '';
        draftQuiz.title = '';
        draftQuiz.questions = [];
        say(ok ? 'Өөрчлөлт хадгалагдлаа.' : 'Үүлэнд хадгалж чадсангүй. Интернэтээ шалгана уу.');
        renderGames(body);
        return;
      }

      const item = { kind: 'quiz', target: 'class', ...fields };
      const id = await pushClassItem(uid, 'assignments', item);
      const saved = { ...item, id: id || `quiz${Date.now()}` };
      quizzes = [saved, ...quizzes];
      writeCache(uid, 'quizzes', quizzes);
      registerCustomGame(saved);
      draftQuiz.title = '';
      draftQuiz.questions = [];
      say(
        id
          ? 'Тоглоом хадгалагдлаа. Сурагчдын нүүр хуудсанд «🎯 Багшийн тоглоом» хэсэгт гарна.'
          : 'Тоглоомыг үүлэнд хадгалж чадсангүй. Интернэтээ шалгана уу.',
      );
      renderGames(body);
    });

    body.querySelectorAll('[data-quiz-play]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const quiz = quizzes.find((q) => q.id === btn.dataset.quizPlay);
        if (!quiz) return;
        const game = registerCustomGame(quiz);
        if (!game) {
          say('Энэ тоглоомд бүрэн асуулт байхгүй байна.');
          return;
        }
        if (!playGame) {
          say('Тоглоом нээгдсэнгүй. Дахин оролдоно уу.');
          return;
        }
        close();
        setTimeout(() => playGame(game.id), 60);
      });
    });

    body.querySelectorAll('[data-quiz-del]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.quizDel;
        if (editingId === id) {
          editingId = '';
          draftQuiz.title = '';
          draftQuiz.questions = [];
        }
        quizzes = quizzes.filter((q) => q.id !== id);
        writeCache(uid, 'quizzes', quizzes);
        await removeClassItem(uid, 'assignments', id);
        delete games[id];
        say('Тоглоом устгагдлаа.');
        renderGames(body);
      });
    });
  }

  function computeStats() {
    const byGame = new Map();
    const byChild = new Map();

    const add = (childName, game, correct, total) => {
      const g = byGame.get(game) || { correct: 0, total: 0, plays: 0 };
      g.correct += Number(correct) || 0;
      g.total += Number(total) || 0;
      g.plays += 1;
      byGame.set(game, g);

      const key = String(childName || 'Тодорхойгүй');
      const c = byChild.get(key) || { correct: 0, total: 0, plays: 0 };
      c.correct += Number(correct) || 0;
      c.total += Number(total) || 0;
      c.plays += 1;
      byChild.set(key, c);
    };

    sessions.forEach((s) => add(s.childName, s.game, s.correct, s.total));
    results.forEach((r) => add(r.childName, r.game, r.correct, r.total));
    return { byGame, byChild };
  }

  function renderReport() {
    const { byGame, byChild } = computeStats();
    const totalPlays = [...byGame.values()].reduce((s, g) => s + g.plays, 0);
    const totalCorrect = [...byGame.values()].reduce((s, g) => s + g.correct, 0);
    const totalQuestions = [...byGame.values()].reduce((s, g) => s + g.total, 0);

    body.innerHTML = `
      ${busy ? '<p class="empty-line">Дүнг татаж байна…</p>' : ''}
      <div class="stat-grid">
        <div class="stat-card"><strong>${roster().length}</strong><span>сурагч</span></div>
        <div class="stat-card"><strong>${totalPlays}</strong><span>тоглолт</span></div>
        <div class="stat-card"><strong>${totalQuestions ? Math.round((totalCorrect / totalQuestions) * 100) : 0}%</strong><span>зөв</span></div>
      </div>

      <div class="t-card">
        <h3>Сэдэв тус бүрийн ахиц</h3>
        ${
          byGame.size
            ? `<div class="t-list">${[...byGame.entries()]
                .sort((a, b) => b[1].plays - a[1].plays)
                .map(([gameId, g]) => {
                  const percent = g.total ? Math.round((g.correct / g.total) * 100) : 0;
                  const tone = accuracyColor(percent, g.total);
                  return `<div class="t-item">
                    <span class="t-dot ${tone}"></span>
                    <span class="t-item-main">
                      <strong>${esc(games[gameId]?.title || gameId)}</strong>
                      <small>${g.plays} тоглолт · ${g.correct}/${g.total} зөв</small>
                    </span>
                    <span class="t-badge ${tone}">${percent}%</span>
                  </div>`;
                })
                .join('')}</div>`
            : '<p class="empty-line">Дүн байхгүй. Сурагчид тоглосны дараа энд харагдана.</p>'
        }
        <p class="t-legend"><span class="t-dot green"></span>80%+ <span class="t-dot yellow"></span>50–79% <span class="t-dot red"></span>50%-</p>
      </div>

      <div class="t-card">
        <h3>Хүүхэд тус бүр</h3>
        ${
          byChild.size
            ? `<div class="t-list">${[...byChild.entries()]
                .sort((a, b) => b[1].plays - a[1].plays)
                .map(([name, c]) => {
                  const percent = c.total ? Math.round((c.correct / c.total) * 100) : 0;
                  return `<div class="t-item">
                    <span class="t-item-emoji">🧒</span>
                    <span class="t-item-main">
                      <strong>${esc(name)}</strong>
                      <small>${c.plays} тоглолт · ${c.correct}/${c.total} зөв</small>
                    </span>
                    <span class="t-badge ${accuracyColor(percent, c.total)}">${percent}%</span>
                  </div>`;
                })
                .join('')}</div>`
            : '<p class="empty-line">Хүүхдийн дүн байхгүй.</p>'
        }
        <div class="t-row t-row-end">
          <button class="big-btn" type="button" data-report-print>🖨 Хэвлэх</button>
          <button class="big-btn" type="button" data-report-csv>⬇ CSV</button>
        </div>
      </div>`;

    body.querySelector('[data-report-print]').addEventListener('click', () => window.print());
    body.querySelector('[data-report-csv]').addEventListener('click', () => {
      const rows = [['Хүүхэд', 'Тоглоом', 'Зөв', 'Нийт', 'Хувь']];
      sessions.forEach((s) =>
        rows.push([s.childName, games[s.game]?.title || s.game, s.correct, s.total, s.total ? `${Math.round((s.correct / s.total) * 100)}%` : '—']),
      );
      results.forEach((r) =>
        rows.push([r.childName || 'Тодорхойгүй', r.title, r.correct, r.total, r.total ? `${Math.round((r.correct / r.total) * 100)}%` : '—']),
      );
      exportCSV(rows, `misheel-class-${code}.csv`);
    });
  }

  function renderApprove() {
    const pending = drawings.filter((d) => d.status !== 'approved');
    const approved = drawings.filter((d) => d.status === 'approved');
    body.innerHTML = `
      <div class="t-card">
        <h3>Батлах хүлээж буй зургууд (${pending.length})</h3>
        <p class="t-hint">Хүүхдийн зурсан зургийг баталсны дараа л ангийн самбарт гарна.</p>
        ${
          pending.length
            ? `<div class="t-gallery">${pending
                .map(
                  (d) => `<figure class="t-figure">
                    <img src="${esc(d.image)}" alt="${esc(d.childName)}" />
                    <figcaption>${esc(d.childName)}${d.name ? ` · ${esc(d.name)}` : ''}</figcaption>
                    <div class="t-row">
                      <button class="big-btn primary t-mini" type="button" data-approve="${esc(d.id)}">✓ Батлах</button>
                      <button class="big-btn t-mini" type="button" data-reject="${esc(d.id)}">Хасах</button>
                    </div>
                  </figure>`,
                )
                .join('')}</div>`
            : '<p class="empty-line">Батлах зураг байхгүй. Эцэг эх амьтан амилуулсны дараа энд ирнэ.</p>'
        }
      </div>
      <div class="t-card">
        <h3>Батлагдсан самбар (${approved.length})</h3>
        ${
          approved.length
            ? `<div class="t-gallery">${approved
                .map(
                  (d) => `<figure class="t-figure"><img src="${esc(d.image)}" alt="${esc(d.childName)}" /><figcaption>${esc(d.childName)}</figcaption></figure>`,
                )
                .join('')}</div>`
            : '<p class="empty-line">Батлагдсан зураг байхгүй.</p>'
        }
      </div>`;

    body.querySelectorAll('[data-approve]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        drawings = drawings.map((d) => (d.id === btn.dataset.approve ? { ...d, status: 'approved' } : d));
        writeCache(uid, 'drawings', drawings);
        await updateClassItem(uid, 'drawings', btn.dataset.approve, { status: 'approved' });
        renderApprove();
      });
    });
    body.querySelectorAll('[data-reject]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        drawings = drawings.filter((d) => d.id !== btn.dataset.reject);
        writeCache(uid, 'drawings', drawings);
        await removeClassItem(uid, 'drawings', btn.dataset.reject);
        renderApprove();
      });
    });
  }

  function renderParents() {
    body.innerHTML = `
      <form class="t-card" data-t-invite-form>
        <h3>Эцэг эхийг урих</h3>
        <p class="t-hint">Имэйлээр урих ба тайлан хуваалцах эрхийг сонгоно.</p>
        <div class="t-row">
          <input class="name-input" name="email" type="email" maxlength="120" placeholder="parent@example.com" autocomplete="off" />
          <button class="big-btn primary" type="submit">✉️ Урих</button>
        </div>
        <label class="t-check"><input type="checkbox" name="share" checked /> Тайлан хуваалцахыг зөвшөөрөх</label>
      </form>

      <div class="t-card">
        <h3>Урилгууд (${invites.length})</h3>
        ${
          invites.length
            ? `<div class="t-list">${invites
                .map(
                  (inv) => `<div class="t-item">
                    <span class="t-item-emoji">✉️</span>
                    <span class="t-item-main">
                      <strong>${esc(inv.email)}</strong>
                      <small>${inv.share ? 'Тайлан хуваалцана' : 'Зөвхөн урилга'}</small>
                    </span>
                    <button class="icon-btn" type="button" data-inv-toggle="${esc(inv.id)}" aria-label="Эрх солих">🔁</button>
                    <button class="icon-btn danger" type="button" data-inv-del="${esc(inv.id)}" aria-label="Устгах">🗑</button>
                  </div>`,
                )
                .join('')}</div>`
            : '<p class="empty-line">Урилга байхгүй.</p>'
        }
      </div>`;

    body.querySelector('[data-t-invite-form]').addEventListener('submit', async (e) => {
      e.preventDefault();
      const data = new FormData(e.currentTarget);
      const email = String(data.get('email') || '').trim().slice(0, 120);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        say('Имэйл буруу байна.');
        return;
      }
      const item = { email, share: Boolean(data.get('share')), at: new Date().toISOString() };
      const id = (await pushClassItem(uid, 'invites', item)) || `i${Date.now()}`;
      invites = [{ ...item, id }, ...invites];
      writeCache(uid, 'invites', invites);
      say('Урилга нэмэгдлээ.');
      renderParents();
    });

    body.querySelectorAll('[data-inv-del]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        invites = invites.filter((i) => i.id !== btn.dataset.invDel);
        writeCache(uid, 'invites', invites);
        await removeClassItem(uid, 'invites', btn.dataset.invDel);
        renderParents();
      });
    });
    body.querySelectorAll('[data-inv-toggle]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const inv = invites.find((i) => i.id === btn.dataset.invToggle);
        if (!inv) return;
        inv.share = !inv.share;
        writeCache(uid, 'invites', invites);
        await updateClassItem(uid, 'invites', inv.id, { share: inv.share });
        renderParents();
      });
    });
  }

  function render() {
    if (tab === 'students') renderStudents();
    else if (tab === 'assign') renderAssign();
    else if (tab === 'library') renderLibrary();
    else if (tab === 'report') renderReport();
    else if (tab === 'approve') renderApprove();
    else renderParents();
  }

  const loadAll = async () => {
    const [remoteAssignments, remoteQuestions, remoteInvites, remoteDrawings, remoteSessions, remoteMembers] =
      await Promise.all([
        loadClassItems(uid, 'assignments'),
        loadClassItems(uid, 'questions'),
        loadClassItems(uid, 'invites'),
        loadClassItems(uid, 'drawings'),
        getClassSessions(uid),
        getClassMembers(uid),
      ]);

    const allAssignments = Array.isArray(remoteAssignments)
      ? remoteAssignments
      : [
          ...readCache(uid, 'assignments'),
          ...readCache(uid, 'quizzes'),
          ...(await hydrateLocalExercises(readStoredExercises(uid))),
        ];
    const assets = cloudAssets(allAssignments);
    quizzes = allAssignments.filter((a) => a && a.kind === 'quiz');
    quizzes.forEach((q) => registerCustomGame(q));
    exercises = allAssignments
      .filter((a) => a && a.kind === 'exercise')
      .map((exercise) => hydrateExercise(exercise, assets));
    await exerciseEditor.setExercises(exercises);
    assignments = allAssignments.filter(
      (a) => a && a.kind !== 'quiz' && a.kind !== 'exercise' && a.kind !== 'asset',
    );
    questions = Array.isArray(remoteQuestions) ? remoteQuestions : readCache(uid, 'questions');
    invites = Array.isArray(remoteInvites) ? remoteInvites : readCache(uid, 'invites');
    drawings = Array.isArray(remoteDrawings) ? remoteDrawings : readCache(uid, 'drawings');
    sessions = Array.isArray(remoteSessions) ? remoteSessions : [];
    members = Array.isArray(remoteMembers) ? remoteMembers : [];

    if (Array.isArray(remoteAssignments)) {
      writeCache(uid, 'assignments', assignments);
      writeCache(uid, 'quizzes', quizzes);
      // Дасгал нь `misheel-exercises-v1:<uid>`-д аль хэдийн бүтнээрээ байна —
      // ижил base64 зургуудыг кэшэд хоёр дахь удаа бичихгүй.
      try {
        localStorage.removeItem(cacheKey(uid, 'exercises'));
      } catch {
        /* storage хаалттай */
      }
    }
    if (Array.isArray(remoteQuestions)) writeCache(uid, 'questions', questions);
    if (Array.isArray(remoteInvites)) writeCache(uid, 'invites', invites);
    if (Array.isArray(remoteDrawings)) writeCache(uid, 'drawings', drawings);

    busy = false;
    render();
  };

  render();
  loadAll().catch(() => {
    busy = false;
    render();
  });

  return { close };
}
