import './style.css';
import './games.css';
import './extras.css';
import './art.css';
import './fresh.css';
import './ui.css';
import { CATEGORIES, GAMES } from './games/index.js';
import { hasMongolianVoice, sfx, soundOn, speak, stopSpeech, toggleSound } from './audio.js';
import {
  loadChildren as loadChildrenRemote,
  loadClassItems,
  saveChildren as saveChildrenRemote,
  saveClassMember,
  saveClassSession,
  saveSession,
} from './firebase.js';
import {
  errorText,
  signInAccount,
  signOutAccount,
  signUpAccount,
  watchAuth,
} from './auth.js';
import { openAnimalStudio } from './animal.js';
import {
  getClassMembers,
  getClassSessions,
  openClassSheet,
  openJoinSheet,
  parseInviteLink,
  readClassContext,
} from './classlink.js';
import { flushPendingMembership, syncMembership } from './membership.js';
import { confetti } from './effects.js';
import { DEMOS, hasSeenDemo, markDemoSeen, openDemo } from './demos.js';
import { openTeacherPanel } from './teacher.js';
import { registerCustomGame } from './customquiz.js';
import { cloudAssets, hydrateExercise } from './exercise-assets.js';
import { exerciseGameId, exerciseToGame, publishedExercises } from './exercises.js';
import { startExercise } from './exercise-games.js';
import { createAppMenu } from './menu.js';
import { missedSummary } from './result-stats.js';

const app = document.querySelector('#app');

// Одоогийн дэлгэц — цэснээс хаашаа буцахаа зөв сонгоход хэрэглэнэ.
let view = 'home';

// Бүх дэлгэцэд ижил ☰ цэс: нэг удаа үүсгэж, дэлгэц бүрт sync хийнэ.
const appMenu = createAppMenu({
  onChild: () => openChildSheet(view === 'home' ? 'home' : 'dashboard'),
  onAccount: () => openAccountSheet(),
  onAnimal: () => openAnimal(),
  onDashboard: () => renderDashboard(),
  onMakeGame: () => openTeacherPanelAt('games', view),
});

function syncAppMenu(visible = true) {
  appMenu.sync({
    visible,
    stars: progress.stars,
    childName: currentChild()?.name || '',
    accountName: account?.name || '',
    accountEmoji: account ? roleMeta(account.role).emoji : '🔐',
    isTeacher: account?.role === 'teacher',
    signedIn: Boolean(account),
  });
}
const BASE_KEY = 'misheel-progress-v2';

// Тоглоом бүрийн зураглалын ертөнц (src/art.css)
const WORLDS = {
  feelings: 'sky',
  manners: 'sky',
  hidden: 'meadow',
  flashlight: 'night',
  differences: 'meadow',
  farm: 'farm',
  market: 'market',
  ger: 'steppe',
  soundmatch: 'sky',
  firstletter: 'paper',
  story: 'forest',
  memory: 'board',
  pattern: 'paper',
  shapes: 'board',
  coloring: 'craft',
  scenebuilder: 'meadow',
  storybuilder: 'forest',
};

const ROLES = {
  teacher: { emoji: '👩‍🏫', label: 'Багш' },
  parent: { emoji: '👨‍👩‍👧', label: 'Эцэг эх' },
};

let account = null;
let progress = readProgress();
let run = null;

function roleMeta(role) {
  return ROLES[role] || ROLES.parent;
}

function progressKey() {
  return account?.uid ? `${BASE_KEY}:${account.uid}` : BASE_KEY;
}

function readProgress() {
  try {
    const raw = JSON.parse(localStorage.getItem(progressKey()));
    return { stars: Number(raw?.stars) || 0, plays: raw?.plays || {} };
  } catch {
    return { stars: 0, plays: {} };
  }
}

function writeProgress() {
  try {
    localStorage.setItem(progressKey(), JSON.stringify(progress));
  } catch {
    /* storage хаалттай */
  }
}

/* ---------------- Хүүхэд ба үр дүн ---------------- */

const CHILD_KEY = 'misheel-children-v1';
const RESULT_KEY = 'misheel-results-v1';
const CURRENT_CHILD_KEY = 'misheel-current-child-v1';
const AVATARS = ['🐰', '🐻', '🦊', '🐼', '🐥', '🐨', '🦋', '🐸'];

let children = [];
let results = [];
let currentChildId = '';
let classAssignments = [];
let classQuizzes = [];
let classExercises = [];
let assignmentsSig = '';

function ownerKey() {
  return account?.uid ?? 'guest';
}

function readList(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function readChildren() {
  return readList(`${CHILD_KEY}:${ownerKey()}`);
}

function readResults() {
  return readList(`${RESULT_KEY}:${ownerKey()}`);
}

function readCurrentChildId() {
  try {
    return localStorage.getItem(`${CURRENT_CHILD_KEY}:${ownerKey()}`) || '';
  } catch {
    return '';
  }
}

function pushChildrenRemote() {
  if (!account?.uid) return;
  saveChildrenRemote(account.uid, children);
}

function saveChildren() {
  try {
    localStorage.setItem(`${CHILD_KEY}:${ownerKey()}`, JSON.stringify(children));
  } catch {
    /* storage хаалттай */
  }
  pushChildrenRemote();
}

// Нэвтрэхэд акаунтын хүүхдийн жагсаалтыг татаж, локал жагсаалттай нэгтгэнэ.
async function syncChildrenFromRemote() {
  if (!account?.uid) return;
  const remote = await loadChildrenRemote(account.uid);

  if (Array.isArray(remote)) {
    const byId = new Map(remote.map((c) => [c.id, c]));
    children.forEach((c) => {
      if (!byId.has(c.id)) byId.set(c.id, c);
    });
    const merged = [...byId.values()].sort((a, b) => String(a.at || '').localeCompare(String(b.at || '')));

    if (merged.length !== children.length) {
      children = merged;
      saveChildren();
      if (run === null && !document.querySelector('.sheet')) renderHome();
      return;
    }
  }

  pushChildrenRemote();
}

function saveResults() {
  try {
    localStorage.setItem(`${RESULT_KEY}:${ownerKey()}`, JSON.stringify(results));
  } catch {
    /* storage хаалттай */
  }
}

function saveCurrentChildId() {
  try {
    localStorage.setItem(`${CURRENT_CHILD_KEY}:${ownerKey()}`, currentChildId);
  } catch {
    /* storage хаалттай */
  }
}

function reloadChildren() {
  children = readChildren();
  results = readResults();
  currentChildId = readCurrentChildId();
  if (currentChildId && !children.some((c) => c.id === currentChildId)) {
    currentChildId = '';
    saveCurrentChildId();
  }
}

function currentChild() {
  return children.find((c) => c.id === currentChildId) || null;
}

function updateChild(id, patch) {
  const child = children.find((c) => c.id === id);
  if (!child || !patch) return null;
  Object.assign(child, patch);
  saveChildren();
  return child;
}

function childResults(id) {
  return results.filter((r) => r.childId === id);
}

function childStars(id) {
  return childResults(id).reduce((sum, r) => sum + (Number(r.stars) || 0), 0);
}

function childPlays(id) {
  return childResults(id).length;
}

function lastPlayedAt(id) {
  return childResults(id).reduce((last, r) => (r.at > last ? r.at : last), '');
}

function csvCell(value) {
  const text = String(value ?? '');
  return /[",\n;]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function downloadCSV(filename, rows) {
  const csv = `\uFEFF${rows.map((row) => row.map(csvCell).join(',')).join('\r\n')}`;
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function exportResultsCSV(list, filename) {
  const rows = [
    ['Хүүхэд', 'Тоглоом', 'Од', 'Зөв хариулт', 'Нийт', 'Огноо'],
    ...[...list]
      .sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')))
      .map((r) => [
        r.childName || 'Тодорхойгүй',
        r.title,
        Number(r.stars) || 0,
        Number(r.correct) || 0,
        Number(r.total) || 0,
        formatDate(r.at),
      ]),
  ];
  downloadCSV(filename, rows);
}

function stamp() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function printMeta(label) {
  return `<p class="print-only">Мишээлтэй тоглоё · ${escapeHTML(label)} · ${formatDate(new Date().toISOString())}</p>`;
}

function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}.${p(d.getMonth() + 1)}.${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

function addChild(name, extra = {}) {
  const clean = String(name).trim().slice(0, 16);
  if (!clean) return null;

  const existing = children.find(
    (c) => String(c.name).trim().toLowerCase() === clean.toLowerCase(),
  );
  if (existing) {
    if (extra.emoji) existing.emoji = extra.emoji;
    if (extra.age) existing.age = String(extra.age);
    if (extra.group !== undefined) existing.group = String(extra.group).slice(0, 20);
    saveChildren();
    currentChildId = existing.id;
    saveCurrentChildId();
    return existing;
  }

  const child = {
    id: `c${Date.now()}`,
    name: clean,
    emoji: extra.emoji || AVATARS[children.length % AVATARS.length],
    age: extra.age ? String(extra.age) : '',
    group: extra.group ? String(extra.group).slice(0, 20) : '',
    at: new Date().toISOString(),
  };
  children.push(child);
  saveChildren();
  currentChildId = child.id;
  saveCurrentChildId();
  return child;
}

reloadChildren();

/* ---------------- Зочны дүнг нэгтгэх ---------------- */

function guestSnapshot() {
  let prog = null;
  try {
    prog = JSON.parse(localStorage.getItem(BASE_KEY));
  } catch {
    prog = null;
  }

  const playsMap = prog?.plays || {};
  const plays = Object.values(playsMap).reduce((sum, n) => sum + (Number(n) || 0), 0);

  let guestChild = '';
  try {
    guestChild = localStorage.getItem(`${CURRENT_CHILD_KEY}:guest`) || '';
  } catch {
    guestChild = '';
  }

  return {
    stars: Number(prog?.stars) || 0,
    plays,
    playsMap,
    children: readList(`${CHILD_KEY}:guest`),
    results: readList(`${RESULT_KEY}:guest`),
    currentChildId: guestChild,
  };
}

function hasGuestData(guest) {
  return guest.stars > 0 || guest.plays > 0 || guest.children.length > 0 || guest.results.length > 0;
}

function mergeGuestIntoAccount(guest) {
  progress.stars += guest.stars;
  Object.entries(guest.playsMap).forEach(([game, count]) => {
    progress.plays[game] = (progress.plays[game] || 0) + (Number(count) || 0);
  });
  writeProgress();

  const knownChildren = new Set(children.map((c) => c.id));
  guest.children.forEach((child) => {
    if (!knownChildren.has(child.id)) children.push(child);
  });
  saveChildren();

  const knownResults = new Set(results.map((r) => r.id));
  results = [...guest.results.filter((r) => !knownResults.has(r.id)), ...results].slice(0, 400);
  saveResults();

  if (
    !currentChildId &&
    guest.currentChildId &&
    children.some((c) => c.id === guest.currentChildId)
  ) {
    currentChildId = guest.currentChildId;
    saveCurrentChildId();
  }

  clearGuestData();
}

function clearGuestData() {
  try {
    localStorage.removeItem(BASE_KEY);
    localStorage.removeItem(`${CHILD_KEY}:guest`);
    localStorage.removeItem(`${RESULT_KEY}:guest`);
    localStorage.removeItem(`${CURRENT_CHILD_KEY}:guest`);
  } catch {
    /* storage хаалттай */
  }
}

function openMergeSheet(guest) {
  const sheet = document.createElement('div');
  sheet.className = 'sheet';
  sheet.innerHTML = `
    <div class="sheet-card">
      <div class="account-badge">⭐</div>
      <h2>Зочны дүнг нэгтгэх үү?</h2>
      <p class="lede">Энэ төхөөрөмж дээр зочноор тоглосон дүн байна. Нэгтгэвэл од, тоглолт, хүүхдийн бүртгэл хамт акаунт руу шилжинэ.</p>
      <ul class="merge-list">
        ${guest.stars > 0 ? `<li>⭐ ${guest.stars} од</li>` : ''}
        ${guest.plays > 0 ? `<li>🎮 ${guest.plays} тоглолт</li>` : ''}
        ${guest.children.length ? `<li>👶 ${guest.children.length} хүүхдийн бүртгэл</li>` : ''}
        ${guest.results.length ? `<li>📊 ${guest.results.length} дүн</li>` : ''}
      </ul>
      <div class="sheet-actions">
        <button class="big-btn primary" type="button" data-merge>Нэгтгэх</button>
        <button class="big-btn" type="button" data-keep>Үлдээх</button>
      </div>
    </div>`;
  document.body.appendChild(sheet);

  const close = () => {
    sheet.remove();
    renderHome();
  };

  sheet.addEventListener('click', (e) => {
    if (e.target === sheet) close();
  });

  sheet.querySelector('[data-merge]').addEventListener('click', () => {
    mergeGuestIntoAccount(guestSnapshot());
    sfx('win');
    close();
  });

  sheet.querySelector('[data-keep]').addEventListener('click', close);
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[c]);
}

/* ---------------- Нүүр ---------------- */

function cardHTML(game) {
  const assigned = classAssignments.some((a) => (a.games || []).includes(game.id));
  return `
    <button class="game-card compact${assigned ? ' assigned' : ''}" type="button" data-game="${game.id}">
      <span class="game-thumb">
        ${game.art ? `<img src="${game.art}" alt="" />` : `<span class="thumb-emoji">${game.emoji}</span>`}
      </span>
      <span class="game-body">
        <span class="game-title">${game.title}</span>
        <span class="game-meta">${assigned ? '🎯 Багшийн даалгавар' : game.meta}</span>
      </span>
      <span class="play-pill">Тоглох</span>
    </button>`;
}

// Багшийн оноосон даалгаврыг (ангийн контекст байвал) татна.
async function loadAssignments() {
  const ctx = readClassContext();
  // Багш өөрийн төхөөрөмж дээр ч ангийнхаа даалгавар, тоглоомыг харна.
  const teacherUid = ctx?.teacherUid || (account?.role === 'teacher' ? account.uid : '');
  if (!teacherUid || !account?.uid) {
    classAssignments = [];
    classQuizzes = [];
    classExercises = [];
    return;
  }
  const list = await loadClassItems(teacherUid, 'assignments');
  if (!Array.isArray(list)) return;

  // Багшийн өөрөө зохиосон сорил тоглоомууд (`kind: 'quiz'`) — жагсаалтад бүртгэнэ.
  const quizzes = list.filter(
    (a) => a && a.kind === 'quiz' && Array.isArray(a.questions) && a.questions.length,
  );
  quizzes.forEach((quiz) => registerCustomGame(quiz));
  classQuizzes = quizzes;

  // Багшийн нийтэлсэн дасгалууд (`kind: 'exercise'`, `status: 'published'`).
  // Ноорог эсвэл дутуу дасгал энд хэзээ ч орохгүй.
  const assets = cloudAssets(list);
  const exercises = publishedExercises(list).map((exercise) => hydrateExercise(exercise, assets));
  exercises.forEach((exercise) => {
    const game = exerciseToGame(exercise);
    if (!game) return;
    GAMES[game.id] = {
      id: game.id,
      title: game.title,
      meta: game.meta,
      emoji: game.emoji,
      art: game.art,
      custom: true,
      start: (api) => startExercise(api, exercise),
    };
  });
  classExercises = exercises;

  const childName = String(currentChild()?.name || '').trim().toLowerCase();
  const next = list.filter(
    (a) =>
      a &&
      a.kind !== 'quiz' &&
      a.kind !== 'exercise' &&
      a.kind !== 'asset' &&
      (a.target === 'class' ||
        (childName && String(a.childName || '').trim().toLowerCase() === childName)),
  );
  const sig = JSON.stringify([
    next.map((a) => [a.id, a.childName, a.games]),
    quizzes.map((q) => [q.id, q.title, q.questions?.length || 0]),
    exercises.map((e) => [e.id, e.title, e.rounds?.length || 0]),
  ]);
  classAssignments = next;
  if (sig !== assignmentsSig && run === null && !document.querySelector('.sheet') && document.querySelector('.home')) {
    assignmentsSig = sig;
    renderHome();
  } else {
    assignmentsSig = sig;
  }
}

function setWorld(name) {
  if (name) document.body.dataset.world = name;
  else delete document.body.dataset.world;
}

function renderHome() {
  stopSpeech();
  setWorld(null);
  run = null;
  view = 'home';

  const sections = CATEGORIES.map(
    (cat) => `
      <section class="hub-section">
        <h2 class="section-title">${cat.title}</h2>
        <div class="game-grid compact">${cat.games.map((id) => cardHTML(GAMES[id])).join('')}</div>
      </section>`,
  ).join('');

  app.innerHTML = `
    <div class="screen home">
      <header class="hero">
        <div class="hero-art small"><img src="/img/hero.jpg" alt="Мишээл туулай" /></div>
        <div class="hero-text">
          <p class="eyebrow">4–5 насны хүүхдэд</p>
          <h1>Мишээлтэй тоглоё</h1>
          <p class="lede">${
            account
              ? `Сайн уу, ${escapeHTML(account.name)}!`
              : 'Сэтгэл, сайхан үг, хайх, тоолох, бүтээх — бүгд нэг дор.'
          }</p>
        </div>

      </header>

      <section class="studio-banner">
        <div class="studio-banner-art" aria-hidden="true">🐟</div>
        <div class="studio-banner-copy">
          <p class="eyebrow">Шинэ</p>
          <h2>Зурсан амьтнаа амилуул</h2>
          <p>Цаасан дээр амьтнаа зураад зураг аваарай.</p>
        </div>
        <button class="big-btn primary" type="button" data-animal>🎨 Эхлэх</button>
      </section>

      ${
        classAssignments.length
          ? `<section class="assign-banner">
               <strong>🎯 Багшийн даалгавар</strong>
               <span>${escapeHTML(
                 [...new Set(classAssignments.flatMap((a) => a.games || []))]
                   .map((id) => GAMES[id]?.title || id)
                   .join(' · '),
               )}</span>
             </section>`
          : ''
      }

      ${sections}

      ${
        classQuizzes.length
          ? `<section class="hub-section">
               <h2 class="section-title">🎯 Багшийн тоглоом</h2>
               <div class="game-grid compact">${classQuizzes
                 .map((quiz) => {
                   const game = GAMES[`custom:${quiz.id}`];
                   if (!game) return '';
                   const assigned = classAssignments.some((a) => (a.games || []).includes(game.id));
                   return `<button class="game-card compact${assigned ? ' assigned' : ''}" type="button" data-custom="${escapeHTML(game.id)}">
                     <span class="game-thumb">${
                       game.art
                         ? `<img src="${game.art}" alt="" />`
                         : `<span class="thumb-emoji">${game.emoji}</span>`
                     }</span>
                     <span class="game-body">
                       <span class="game-title">${escapeHTML(game.title)}</span>
                       <span class="game-meta">${escapeHTML(game.meta)}</span>
                     </span>
                     <span class="play-pill">Тоглох</span>
                   </button>`;
                 })
                 .join('')}</div>
             </section>`
          : ''
      }

      ${
        classExercises.length
          ? `<section class="hub-section">
               <h2 class="section-title">🎯 Багшийн дасгал</h2>
               <div class="game-grid compact">${classExercises
                 .map((exercise) => {
                   const game = GAMES[exerciseGameId(exercise.id)];
                   if (!game) return '';
                   return `<button class="game-card compact assigned" type="button" data-exercise="${escapeHTML(game.id)}">
                     <span class="game-thumb">${
                       game.art
                         ? `<img src="${escapeHTML(game.art)}" alt="" />`
                         : `<span class="thumb-emoji">${game.emoji}</span>`
                     }</span>
                     <span class="game-body">
                       <span class="game-title">${escapeHTML(game.title)}</span>
                       <span class="game-meta">${escapeHTML(game.meta)}</span>
                     </span>
                     <span class="play-pill">Тоглох</span>
                   </button>`;
                 })
                 .join('')}</div>
             </section>`
          : ''
      }

      <footer class="home-foot">
        <button class="sound-btn" type="button" data-sound>
          ${soundOn() ? '🔊 Дуу асаалттай' : '🔇 Дуу хаалттай'}
        </button>
        ${
          account
            ? ''
            : '<p>Багш, эцэг эх акаунт үүсгэвэл од ба үр дүн хадгалагдана</p>'
        }
      </footer>
    </div>`;

  app.querySelectorAll('[data-game]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sfx('tap');
      openGame(btn.dataset.game);
    });
  });

  app.querySelectorAll('[data-custom]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sfx('tap');
      openGame(btn.dataset.custom);
    });
  });

  app.querySelectorAll('[data-exercise]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sfx('tap');
      openGame(btn.dataset.exercise);
    });
  });

  const soundBtn = app.querySelector('[data-sound]');
  soundBtn.addEventListener('click', () => {
    const on = toggleSound();
    soundBtn.textContent = on ? '🔊 Дуу асаалттай' : '🔇 Дуу хаалттай';
  });

  syncAppMenu(true);
  app.querySelectorAll('[data-animal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sfx('tap');
      openAnimal();
    });
  });

  loadAssignments();
}

function openAnimal() {
  if (location.hash) history.replaceState(null, '', location.pathname);
  view = 'animal';
  syncAppMenu(true);
  openAnimalStudio({ owner: ownerKey(), childName: currentChild()?.name || '', onHome: renderHome });
}

/* ---------------- Акаунт ---------------- */

/* ---------------- Ангийн линк ---------------- */

function sendClassMember(invite, childName, parentName, parentEmail) {
  return saveClassMember(invite.teacherUid, {
    childName,
    parentName,
    parentEmail,
    className: invite.className,
  });
}

async function joinAddChild({ childName, invite }) {
  const child = addChild(childName);
  if (!child) return { child: null, sent: false };
  const sent = await sendClassMember(invite, child.name, account?.name || '', account?.email || '');
  return { child, sent };
}

async function joinSignUp({ childName, parentName, email, password, invite }) {
  const acc = await signUpAccount({ name: parentName, role: 'parent', email, password });
  account = acc;
  progress = readProgress();
  reloadChildren();
  const child = addChild(childName);
  const sent = child ? await sendClassMember(invite, child.name, parentName, email) : false;
  return { child, sent };
}

async function joinSignIn({ childName, email, password, invite }) {
  const acc = await signInAccount({ email, password });
  account = acc;
  progress = readProgress();
  reloadChildren();
  const child = addChild(childName);
  const sent = child ? await sendClassMember(invite, child.name, acc.name, email) : false;
  return { child, sent };
}

function joinExisting({ childName, email, password, invite }) {
  if (account) return joinAddChild({ childName, invite });
  return joinSignIn({ childName, email, password, invite });
}

function openLinkedInvite() {
  const invite = parseInviteLink();
  if (!invite || document.querySelector('.join-card')) return;
  openJoinSheet({
    invite,
    getAccount: () => account,
    registerNew: joinSignUp,
    registerExisting: joinExisting,
    after: renderHome,
  });
}

function openClassLinkSheet() {
  if (!account) {
    openAuthSheet();
    return;
  }
  openClassSheet({ account, addChild, after: renderHome });
}

function openAccountSheet() {
  if (account) openProfileSheet();
  else openAuthSheet();
}

function hookSheet(sheet) {
  const close = () => sheet.remove();
  sheet.addEventListener('click', (e) => {
    if (e.target === sheet) close();
  });
  sheet.querySelector('[data-close]')?.addEventListener('click', close);
  return close;
}

function openProfileSheet() {
  const meta = roleMeta(account.role);
  const plays = Object.values(progress.plays).reduce((sum, n) => sum + n, 0);
  const guest = guestSnapshot();

  const sheet = document.createElement('div');
  sheet.className = 'sheet';
  sheet.innerHTML = `
    <div class="sheet-card">
      <div class="account-badge">${meta.emoji}</div>
      <h2>${escapeHTML(account.name)}</h2>
      <p class="lede">${meta.label} · ${escapeHTML(account.email)}</p>
      <div class="account-stats">
        <span>⭐ ${progress.stars} од</span>
        <span>🎮 ${plays} тоглоом</span>
      </div>
      ${
        guest.stars > 0
          ? `<button class="big-btn" type="button" data-merge-now>⭐ Зочны ${guest.stars} одыг нэгтгэх</button>`
          : ''
      }
      ${
        account.role === 'teacher'
          ? '<button class="big-btn" type="button" data-class-link>🔗 Ангийн линк</button>'
          : ''
      }
      <div class="sheet-actions">
        <button class="big-btn primary" type="button" data-sheet-dashboard>📊 Дүн харах</button>
        <button class="big-btn" type="button" data-close>Хаах</button>
        <button class="big-btn" type="button" data-signout>Гарах</button>
      </div>
    </div>`;
  document.body.appendChild(sheet);
  hookSheet(sheet);

  const mergeNow = sheet.querySelector('[data-merge-now]');
  if (mergeNow) {
    mergeNow.addEventListener('click', () => {
      mergeGuestIntoAccount(guestSnapshot());
      sfx('win');
      sheet.remove();
      renderHome();
    });
  }

  const classLinkBtn = sheet.querySelector('[data-class-link]');
  if (classLinkBtn) {
    classLinkBtn.addEventListener('click', () => {
      sheet.remove();
      openClassLinkSheet();
    });
  }

  sheet.querySelector('[data-sheet-dashboard]').addEventListener('click', () => {
    sheet.remove();
    renderDashboard();
  });

  sheet.querySelector('[data-signout]').addEventListener('click', async () => {
    await signOutAccount();
    sheet.remove();
    renderHome();
  });
}

function openAuthSheet() {
  let mode = 'in';
  let role = 'parent';
  const mnVoice = hasMongolianVoice();

  const sheet = document.createElement('div');
  sheet.className = 'sheet';
  sheet.innerHTML = `
    <div class="sheet-card auth-card">
      <div class="auth-head">
        <h2>Багш, эцэг эх</h2>
        <p class="lede">Акаунт үүсгэвэл хүүхдийн од, үр дүн хадгалагдана.</p>
      </div>

      <div class="tabs" role="tablist">
        <button class="tab active" type="button" data-tab="in">Нэвтрэх</button>
        <button class="tab" type="button" data-tab="up">Бүртгүүлэх</button>
      </div>

      <form class="auth-form" id="auth-form" novalidate>
        <div class="field hidden" data-role-field>
          <span class="field-label">Та хэн бэ?</span>
          <div class="role-pick">
            <button class="role active" type="button" data-role="parent">👨‍👩‍👧 Эцэг эх</button>
            <button class="role" type="button" data-role="teacher">👩‍🏫 Багш</button>
          </div>
        </div>

        <div class="field hidden" data-name-field>
          <label class="field-label" for="auth-name">Нэр</label>
          <input class="name-input" id="auth-name" name="name" type="text" autocomplete="name" placeholder="Жишээ нь: Болор" />
        </div>

        <div class="field">
          <label class="field-label" for="auth-email">Имэйл</label>
          <input class="name-input" id="auth-email" name="email" type="email" autocomplete="email" placeholder="name@example.com" />
        </div>

        <div class="field">
          <label class="field-label" for="auth-password">Нууц үг</label>
          <input class="name-input" id="auth-password" name="password" type="password" autocomplete="current-password" placeholder="6+ тэмдэгт" />
        </div>

        <p class="auth-error" id="auth-error" role="alert"></p>
        <button class="big-btn primary auth-submit" type="submit" data-submit>Нэвтрэх</button>
      </form>

      <div class="voice-row">
        <p class="voice-note ok">
          🔈 Монгол хоолой: <strong>Bataa</strong> (neural). Шинэ өгүүлбэрийг эхний удаа интернэтээр бэлтгэж, дараа нь төхөөрөмж дээрээ хадгална.
        </p>
        <button class="link-btn" type="button" data-voice-test>🔊 Шалгах</button>
      </div>

      <button class="link-btn" type="button" data-close>Болих</button>
    </div>`;

  document.body.appendChild(sheet);
  hookSheet(sheet);

  const form = sheet.querySelector('#auth-form');
  const errorEl = sheet.querySelector('#auth-error');

  sheet.querySelector('[data-voice-test]').addEventListener('click', () => {
    if (!soundOn()) {
      errorEl.textContent = 'Эхлээд дуугаа асаана уу (🔊 товч).';
      return;
    }
    errorEl.textContent = '';
    speak('Сайн байна уу! Би монголоор ярьж байна.');
  });
  const submit = sheet.querySelector('[data-submit]');
  const nameField = sheet.querySelector('[data-name-field]');
  const roleField = sheet.querySelector('[data-role-field]');
  const passwordInput = sheet.querySelector('#auth-password');

  const setMode = (next) => {
    mode = next;
    sheet.querySelectorAll('[data-tab]').forEach((tab) => {
      tab.classList.toggle('active', tab.dataset.tab === mode);
    });
    nameField.classList.toggle('hidden', mode !== 'up');
    roleField.classList.toggle('hidden', mode !== 'up');
    submit.textContent = mode === 'up' ? 'Бүртгүүлэх' : 'Нэвтрэх';
    passwordInput.autocomplete = mode === 'up' ? 'new-password' : 'current-password';
    errorEl.textContent = '';
  };

  sheet.querySelectorAll('[data-tab]').forEach((tab) => {
    tab.addEventListener('click', () => setMode(tab.dataset.tab));
  });

  sheet.querySelectorAll('[data-role]').forEach((btn) => {
    btn.addEventListener('click', () => {
      role = btn.dataset.role;
      sheet.querySelectorAll('[data-role]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
    });
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errorEl.textContent = '';

    const data = new FormData(form);
    const name = String(data.get('name') || '').trim();
    const email = String(data.get('email') || '').trim();
    const password = String(data.get('password') || '');

    if (!email || !password) {
      errorEl.textContent = 'Имэйл, нууц үгээ бөглөнө үү.';
      return;
    }
    if (mode === 'up' && !name) {
      errorEl.textContent = 'Нэрээ бичнэ үү.';
      return;
    }
    if (mode === 'up' && password.length < 6) {
      errorEl.textContent = 'Нууц үг дор хаяж 6 тэмдэгт байх ёстой.';
      return;
    }

    submit.disabled = true;
    submit.textContent = 'Түр хүлээнэ үү…';

    try {
      account =
        mode === 'up'
          ? await signUpAccount({ name, role, email, password })
          : await signInAccount({ email, password });
      progress = readProgress();
      reloadChildren();
      await syncChildrenFromRemote();
      sfx(mode === 'up' ? 'win' : 'tap');

      const guest = guestSnapshot();
      sheet.remove();

      if (hasGuestData(guest)) {
        openMergeSheet(guest);
      } else {
        renderHome();
      }
    } catch (err) {
      errorEl.textContent = errorText(err);
      submit.disabled = false;
      submit.textContent = mode === 'up' ? 'Бүртгүүлэх' : 'Нэвтрэх';
    }
  });
}

/* ---------------- Хүүхэд сонгох ---------------- */

function openChildSheet(origin = 'home') {
  // Хүүхэд сонгох нь зөвхөн нэвтэрсний дараа — зочинд нэвтрэх цонх гаргана.
  if (!account) {
    openAccountSheet();
    return;
  }

  const sheet = document.createElement('div');
  sheet.className = 'sheet';

  const after = () => {
    if (origin === 'dashboard') renderDashboard();
    else renderHome();
  };

  sheet.innerHTML = `
    <div class="sheet-card child-sheet">
      <h2>Хүүхэд сонгох</h2>
      <p class="lede">Аль хүүхэд тоглох вэ? Тоглолтын дүн хүүхэд бүрээр хадгалагдана.</p>

      <div class="child-list">
        ${
          children.length
            ? children
                .map(
                  (c) => `
              <div class="child-item">
                <button class="child-row${c.id === currentChildId ? ' active' : ''}" type="button" data-pick="${c.id}">
                  <span class="child-avatar">${c.emoji}</span>
                  <span class="child-info">
                    <strong>${escapeHTML(c.name)}</strong>
                    <small>${childPlays(c.id)} тоглолт · ${childStars(c.id)} од</small>
                  </span>
                  <span class="child-check">${c.id === currentChildId ? '✓' : ''}</span>
                </button>
                <button class="icon-btn child-tool" type="button" data-edit="${c.id}" aria-label="${escapeHTML(c.name)} — нэр засах">✎</button>
                <button class="icon-btn child-tool danger" type="button" data-del="${c.id}" aria-label="${escapeHTML(c.name)} — устгах">🗑</button>
              </div>`,
                )
                .join('')
            : `<p class="empty-line">Одоогоор хүүхэд бүртгээгүй. Нэрээр нь нэмээрэй.</p>`
        }
      </div>

      <form class="child-form" id="child-form">
        <input class="name-input" name="child" maxlength="16" placeholder="Хүүхдийн нэр" autocomplete="off" />
        <button class="big-btn primary" type="submit">Нэмэх</button>
      </form>

      <div class="sheet-actions">
        <button class="big-btn" type="button" data-none>Хүүхэдгүйгээр</button>
        <button class="big-btn" type="button" data-close>Хаах</button>
      </div>
    </div>`;

  document.body.appendChild(sheet);
  hookSheet(sheet);

  sheet.querySelectorAll('[data-pick]').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentChildId = btn.dataset.pick;
      saveCurrentChildId();
      sfx('ok');
      sheet.remove();
      after();
    });
  });

  const refresh = () => {
    if (origin === 'dashboard') renderDashboard();
    else renderHome();
  };

  sheet.querySelectorAll('[data-edit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const child = children.find((c) => c.id === btn.dataset.edit);
      if (!child) return;
      sheet.remove();
      openRenameSheet(child, () => {
        refresh();
        openChildSheet(origin);
      });
    });
  });

  sheet.querySelectorAll('[data-del]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const child = children.find((c) => c.id === btn.dataset.del);
      if (!child) return;
      sheet.remove();
      openDeleteChildSheet(child, () => {
        refresh();
        openChildSheet(origin);
      });
    });
  });

  sheet.querySelector('[data-none]').addEventListener('click', () => {
    currentChildId = '';
    saveCurrentChildId();
    sheet.remove();
    after();
  });

  sheet.querySelector('#child-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = sheet.querySelector('.name-input');
    const child = addChild(input.value);
    if (!child) {
      input.focus();
      return;
    }
    sfx('ok');
    sheet.remove();
    after();
  });
}

function openRenameSheet(child, after) {
  const sheet = document.createElement('div');
  sheet.className = 'sheet';
  sheet.innerHTML = `
    <div class="sheet-card">
      <div class="account-badge">${child.emoji}</div>
      <h2>Нэр засах</h2>
      <form class="child-form" id="rename-form">
        <input class="name-input" name="child" maxlength="16" autocomplete="off" value="${escapeHTML(child.name)}" />
        <button class="big-btn primary" type="submit">Хадгалах</button>
      </form>
      <button class="link-btn" type="button" data-close>Болих</button>
    </div>`;
  document.body.appendChild(sheet);
  hookSheet(sheet);

  const input = sheet.querySelector('.name-input');
  input.focus();
  input.select();

  sheet.querySelector('#rename-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = input.value.trim().slice(0, 16);
    if (!name) {
      input.focus();
      return;
    }
    child.name = name;
    saveChildren();
    results = results.map((r) => (r.childId === child.id ? { ...r, childName: name } : r));
    saveResults();
    sfx('ok');
    sheet.remove();
    after();
  });
}

function openDeleteChildSheet(child, after) {
  const sheet = document.createElement('div');
  sheet.className = 'sheet';
  sheet.innerHTML = `
    <div class="sheet-card">
      <div class="account-badge">${child.emoji}</div>
      <h2>Хүүхдийг устгах уу?</h2>
      <p class="lede">«${escapeHTML(child.name)}»-ийн бүртгэл устана. Тоглолтын дүн нь «Тодорхойгүй» хэсэгт хадгалагдана.</p>
      <div class="sheet-actions">
        <button class="big-btn danger" type="button" data-delete>Устгах</button>
        <button class="big-btn" type="button" data-close>Болих</button>
      </div>
    </div>`;
  document.body.appendChild(sheet);
  hookSheet(sheet);

  sheet.querySelector('[data-delete]').addEventListener('click', () => {
    children = children.filter((c) => c.id !== child.id);
    results = results.map((r) => (r.childId === child.id ? { ...r, childId: null } : r));
    saveChildren();
    saveResults();
    if (currentChildId === child.id) {
      currentChildId = '';
      saveCurrentChildId();
    }
    sfx('ok');
    sheet.remove();
    after();
  });
}

/* ---------------- Дүнгийн самбар ---------------- */

// Багшийн ангийн сурагчид (үүлэн бүртгэл + локал хүүхдүүд).
let classRoster = { uid: '', loading: false, loaded: false, members: [], sessions: [] };
let currentRoster = [];

function loadClassRoster(uid) {
  if (!uid) return;
  if (classRoster.uid === uid && (classRoster.loading || classRoster.loaded)) return;
  classRoster = { uid, loading: true, loaded: false, members: [], sessions: [] };

  Promise.all([getClassMembers(uid), getClassSessions(uid)])
    .then(([members, sessions]) => {
      classRoster = { uid, loading: false, loaded: true, members, sessions };
      if (run === null && account?.uid === uid && document.querySelector('.dashboard')) {
        renderDashboard();
      }
    })
    .catch(() => {
      classRoster = { uid, loading: false, loaded: true, members: [], sessions: [] };
    });
}

function resultsForName(name) {
  const key = String(name || '').trim().toLowerCase();
  const local = results.filter((r) => String(r.childName || '').trim().toLowerCase() === key);
  const remote = (classRoster.sessions || []).filter(
    (r) => String(r.childName || '').trim().toLowerCase() === key,
  );

  const seen = new Set();
  return [...local, ...remote]
    .filter((r) => {
      const id = `${r.game}|${r.at}|${r.stars}|${r.correct ?? ''}`;
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    })
    .sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')));
}

function buildRoster() {
  const seen = new Set();
  const list = [];

  const add = (name, parent, at) => {
    const clean = String(name || '').trim().slice(0, 16);
    if (!clean) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    list.push({ name: clean, parent: parent || '', at: at || '' });
  };

  (classRoster.members || []).forEach((m) => add(m.childName, m.parentName, m.at));
  children.forEach((c) => add(c.name, '', c.at));

  return list
    .map((item) => {
      const entries = resultsForName(item.name);
      return {
        ...item,
        plays: entries.length,
        stars: entries.reduce((sum, r) => sum + (Number(r.stars) || 0), 0),
      };
    })
    .sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')));
}

function teacherRosterHTML(roster) {
  if (!roster.length) {
    return `
      <div class="roster-empty">
        <p class="empty-line">Одоогоор бүртгэгдсэн сурагч байхгүй байна. Ангийн линкээ илгээх эсвэл хүүхдийн нэрийг шууд нэмнэ үү.</p>
        <button class="big-btn primary" type="button" data-class-link>🔗 Ангийн линк</button>
      </div>`.trim();
  }

  return `
    <h3 class="roster-title">🏫 Ангийн сурагчид <span>${roster.length}</span></h3>
    <div class="child-list">
      ${roster
        .map(
          (m, i) => `
        <button class="child-row" type="button" data-member="${i}">
          <span class="child-avatar">🧒</span>
          <span class="child-info">
            <strong>${escapeHTML(m.name)}</strong>
            <small>${m.plays} тоглолт · ${m.stars} од${m.parent ? ` · ${escapeHTML(m.parent)}` : ''}</small>
          </span>
          <span class="child-arrow">→</span>
        </button>`,
        )
        .join('')}
    </div>`;
}

// Багшийн самбарыг өгөгдсөн таб дээр нээнэ (нүүр/ цэс/ дүнгийн самбараас).
function openTeacherPanelAt(tab, from = 'home') {
  if (!account || account.role !== 'teacher') {
    openAccountSheet();
    return;
  }
  view = 'teacher';
  syncAppMenu(false);
  openTeacherPanel({
    account,
    children,
    games: GAMES,
    results,
    addChild,
    updateChild,
    playGame: openGame,
    initialTab: tab,
    onClose: from === 'home' ? renderHome : renderDashboard,
  });
}

function missedPanelHTML(list) {
  const summary = missedSummary(list);
  if (!summary.length) return '';
  const total = summary.reduce((sum, game) => sum + game.mistakes, 0);

  return `
    <section class="missed-panel" aria-label="Алдсан хэсгүүд">
      <div class="missed-heading">
        <h3>🎯 Алдсан хэсгүүд</h3>
        <span>${total} алдаа</span>
      </div>
      <div class="missed-list">
        ${summary
          .map(
            (game) => `
          <article class="missed-card">
            <div class="missed-card-head">
              <strong>${escapeHTML(game.title)}</strong>
              <span>${game.mistakes} алдаа</span>
            </div>
            ${
              game.items.length
                ? `<ul class="missed-items">${game.items
                    .map(
                      (item) => `
                  <li class="missed-item">
                    <span class="missed-round">${item.round ? `${item.round}-р үе` : 'Хэсэг'}</span>
                    <span class="missed-label">${escapeHTML(item.label || 'Тодорхойгүй хэсэг')}</span>
                    ${item.count > 1 ? `<span class="missed-count">${item.count} удаа</span>` : ''}
                  </li>`,
                    )
                    .join('')}</ul>`
                : '<p class="missed-note">Энэ дүнд үений дэлгэрэнгүй мэдээлэл хадгалагдаагүй. Дараагийн тоглолтоос харагдана.</p>'
            }
          </article>`,
          )
          .join('')}
      </div>
    </section>`;
}

function renderDashboard() {
  stopSpeech();
  view = 'dashboard';
  syncAppMenu(true);
  setWorld(null);

  const unassigned = results.filter((r) => !r.childId);

  const isTeacher = account?.role === 'teacher';
  if (isTeacher && account) loadClassRoster(account.uid);
  const roster = isTeacher ? buildRoster() : [];
  currentRoster = roster;

  // Багшид ангийн үүлэн дэх дүн (өөр төхөөрөмжөөс ирсэн) ч тооцогдоно.
  const classSessions = isTeacher ? classRoster.sessions || [] : [];
  const totalStars = isTeacher
    ? classSessions.reduce((sum, r) => sum + (Number(r.stars) || 0), 0)
    : results.reduce((sum, r) => sum + (Number(r.stars) || 0), 0);
  const totalPlays = isTeacher ? classSessions.length : results.length;
  const totalChildren = isTeacher ? roster.length : children.length;

  const rows = children
    .map((child) => ({
      ...child,
      plays: childPlays(child.id),
      stars: childStars(child.id),
      last: lastPlayedAt(child.id),
    }))
    .sort((a, b) => b.plays - a.plays);

  const rowHTML = (child) => `
    <button class="child-row" type="button" data-open="${child.id}">
      <span class="child-avatar">${child.emoji}</span>
      <span class="child-info">
        <strong>${escapeHTML(child.name)}</strong>
        <small>${child.plays} тоглолт · ${child.stars} од${child.last ? ` · ${formatDate(child.last)}` : ''}</small>
      </span>
      <span class="child-arrow">→</span>
    </button>`;

  app.innerHTML = `
    <div class="screen dashboard">
      <div class="topbar">
        <button class="icon-btn" type="button" data-back aria-label="Буцах">←</button>
        <p class="topbar-title">Дүнгийн самбар</p>
        <div class="star-chip small"><span aria-hidden="true">⭐</span><strong>${totalStars}</strong></div>
      </div>

      <div class="stat-grid">
        <div class="stat-card"><strong>${totalChildren}</strong><span>хүүхэд</span></div>
        <div class="stat-card"><strong>${totalPlays}</strong><span>тоглолт</span></div>
        <div class="stat-card"><strong>${totalStars}</strong><span>од</span></div>
      </div>

      ${printMeta('Дүнгийн самбар')}

      <div class="dash-toolbar">
        ${account ? '<button class="big-btn" type="button" data-add-child>+ Хүүхэд нэмэх</button>' : ''}
        ${account ? '<button class="big-btn" type="button" data-child-switch>👶 Хүүхэд солих</button>' : ''}
        <button class="big-btn" type="button" data-print>🖨 Хэвлэх</button>
        <button class="big-btn" type="button" data-csv>⬇ CSV татах</button>
        ${account?.role === 'teacher' ? '<button class="big-btn primary" type="button" data-teacher-panel>👩‍🏫 Багшийн самбар</button>' : ''}
        ${account?.role === 'teacher' ? '<button class="big-btn" type="button" data-make-game="dashboard">🎮 Тоглоом хийх</button>' : ''}
        ${account?.role === 'teacher' ? '<button class="big-btn" type="button" data-class-link>🔗 Ангийн линк</button>' : ''}
      </div>

      ${
        isTeacher
          ? teacherRosterHTML(roster)
          : rows.length
            ? `<div class="child-list">${rows.map(rowHTML).join('')}</div>`
            : account
              ? `<p class="empty-line">Одоогоор хүүхэд бүртгээгүй байна. «Хүүхэд нэмэх» товчоор эхэл.</p>`
              : '<p class="empty-line">Хүүхдийн бүртгэл нэвтэрсний дараа харагдана.</p>'
      }

      ${
        unassigned.length
          ? `<div class="child-list">
               <button class="child-row" type="button" data-open="none">
                 <span class="child-avatar">🙂</span>
                 <span class="child-info">
                   <strong>Тодорхойгүй</strong>
                   <small>${unassigned.length} тоглолт · хүүхэд сонгоогүй үеийн дүн</small>
                 </span>
                 <span class="child-arrow">→</span>
               </button>
             </div>`
          : ''
      }

      <p class="dash-note">${
        account
          ? `${roleMeta(account.role).label} · ${escapeHTML(account.email)}`
          : 'Багш/эцэг эх акаунт үүсгэвэл дүн үүлэнд хадгалагдана.'
      }</p>
    </div>`;

  app.querySelector('[data-back]').addEventListener('click', renderHome);
  app.querySelector('[data-add-child]')?.addEventListener('click', () => openChildSheet('dashboard'));
  app.querySelector('[data-child-switch]')?.addEventListener('click', () => openChildSheet('dashboard'));
  app.querySelector('[data-print]').addEventListener('click', () => window.print());
  app.querySelector('[data-csv]').addEventListener('click', () => {
    exportResultsCSV(results, `misheel-report-${stamp()}.csv`);
  });
  app.querySelectorAll('[data-class-link]').forEach((btn) => {
    btn.addEventListener('click', openClassLinkSheet);
  });
  app.querySelectorAll('[data-teacher-panel]').forEach((btn) => {
    btn.addEventListener('click', () => openTeacherPanelAt('students', view));
  });
  app.querySelectorAll('[data-make-game]').forEach((btn) => {
    btn.addEventListener('click', () => openTeacherPanelAt('games', view));
  });
  app.querySelectorAll('[data-open]').forEach((btn) => {
    btn.addEventListener('click', () => renderChildResults(btn.dataset.open));
  });

  app.querySelectorAll('[data-member]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = currentRoster[Number(btn.dataset.member)];
      if (item) renderClassChild(item.name);
    });
  });
}

function renderChildResults(id) {
  stopSpeech();
  view = 'child';
  syncAppMenu(true);

  const child = id === 'none' ? null : children.find((c) => c.id === id);
  const list = results.filter((r) => (id === 'none' ? !r.childId : r.childId === id));
  const totalStars = list.reduce((sum, r) => sum + (Number(r.stars) || 0), 0);

  const byGame = new Map();
  list.forEach((r) => {
    const cur = byGame.get(r.game) || {
      title: r.title,
      plays: 0,
      bestStars: 0,
      bestCorrect: 0,
      bestTotal: 0,
      last: r.at,
    };
    cur.plays += 1;
    cur.bestStars = Math.max(cur.bestStars, Number(r.stars) || 0);
    if ((Number(r.correct) || 0) > cur.bestCorrect) {
      cur.bestCorrect = Number(r.correct) || 0;
      cur.bestTotal = Number(r.total) || 0;
    }
    if (r.at > cur.last) cur.last = r.at;
    byGame.set(r.game, cur);
  });

  const rows = [...byGame.values()].sort((a, b) => b.plays - a.plays);

  app.innerHTML = `
    <div class="screen dashboard">
      <div class="topbar">
        <button class="icon-btn" type="button" data-back aria-label="Буцах">←</button>
        <p class="topbar-title">${child ? `${child.emoji} ${escapeHTML(child.name)}` : '🙂 Тодорхойгүй'}</p>
        <div class="star-chip small"><span aria-hidden="true">⭐</span><strong>${totalStars}</strong></div>
      </div>

      ${printMeta(child ? `Хүүхэд: ${child.name}` : 'Хүүхэд: Тодорхойгүй')}

      <div class="stat-grid">
        <div class="stat-card"><strong>${list.length}</strong><span>тоглолт</span></div>
        <div class="stat-card"><strong>${rows.length}</strong><span>тоглоом</span></div>
        <div class="stat-card"><strong>${totalStars}</strong><span>од</span></div>
      </div>

      ${
        rows.length
          ? `<table class="result-table">
               <thead>
                 <tr><th>Тоглоом</th><th>Оролд.</th><th>Хамгийн сайн</th><th>Сүүлд</th></tr>
               </thead>
               <tbody>
                 ${rows
                   .map(
                     (r) => `
                   <tr>
                     <td>${escapeHTML(r.title)}</td>
                     <td>${r.plays}</td>
                     <td>⭐ ${r.bestStars} · ${r.bestCorrect}/${r.bestTotal}</td>
                     <td>${formatDate(r.last)}</td>
                   </tr>`,
                   )
                   .join('')}
               </tbody>
             </table>`
          : `<p class="empty-line">Энэ хүүхдийн дүн одоогоор байхгүй. Тоглоом тоглоод эргэж ирээрэй.</p>`
      }

      ${missedPanelHTML(list)}

      ${
        list.length
          ? `<div class="recent">
               <h3>Сүүлийн тоглолтууд</h3>
               ${list
                 .slice(0, 6)
                 .map(
                   (r) => `
                 <div class="recent-row">
                   <span>${escapeHTML(r.title)}</span>
                   <span>⭐ ${r.stars}</span>
                   <span>${formatDate(r.at)}</span>
                 </div>`,
                 )
                 .join('')}
             </div>`
          : ''
      }

      <div class="story-actions">
        <button class="big-btn" type="button" data-print>🖨 Хэвлэх</button>
        <button class="big-btn" type="button" data-csv>⬇ CSV татах</button>
        <button class="big-btn" type="button" data-back-dash>← Бүх хүүхэд</button>
        <button class="big-btn" type="button" data-home>Нүүр</button>
      </div>
    </div>`;

  app.querySelector('[data-back]').addEventListener('click', renderDashboard);
  app.querySelector('[data-back-dash]').addEventListener('click', renderDashboard);
  app.querySelector('[data-home]').addEventListener('click', renderHome);
  app.querySelector('[data-print]').addEventListener('click', () => window.print());
  app.querySelector('[data-csv]').addEventListener('click', () => {
    const label = child ? child.name : 'todorkhoigui';
    exportResultsCSV(list, `misheel-${label}-${stamp()}.csv`);
  });
}

// Багшийн ангийн сурагчийн дүн (нэрээр нь локал + үүлэн дүнгээс).
function renderClassChild(name) {
  view = 'child';
  syncAppMenu(true);
  stopSpeech();
  setWorld(null);

  const entries = resultsForName(name);
  const member = (classRoster.members || []).find((m) => m.childName === name);
  const totalStars = entries.reduce((sum, r) => sum + (Number(r.stars) || 0), 0);

  const byGame = new Map();
  entries.forEach((r) => {
    const cur = byGame.get(r.game) || {
      title: r.title,
      plays: 0,
      bestStars: 0,
      bestCorrect: 0,
      bestTotal: 0,
      last: r.at,
    };
    cur.plays += 1;
    cur.bestStars = Math.max(cur.bestStars, Number(r.stars) || 0);
    if ((Number(r.correct) || 0) > cur.bestCorrect) {
      cur.bestCorrect = Number(r.correct) || 0;
      cur.bestTotal = Number(r.total) || 0;
    }
    if (r.at > cur.last) cur.last = r.at;
    byGame.set(r.game, cur);
  });

  const rows = [...byGame.values()].sort((a, b) => b.plays - a.plays);

  app.innerHTML = `
    <div class="screen dashboard">
      <div class="topbar">
        <button class="icon-btn" type="button" data-back aria-label="Буцах">←</button>
        <p class="topbar-title">🧒 ${escapeHTML(name)}</p>
        <div class="star-chip small"><span aria-hidden="true">⭐</span><strong>${totalStars}</strong></div>
      </div>

      ${printMeta(`Хүүхэд: ${name}`)}

      ${member?.parentName ? `<p class="child-parent">👨‍👩‍👧 Эцэг эх: ${escapeHTML(member.parentName)}</p>` : ''}

      <div class="stat-grid">
        <div class="stat-card"><strong>${entries.length}</strong><span>тоглолт</span></div>
        <div class="stat-card"><strong>${rows.length}</strong><span>тоглоом</span></div>
        <div class="stat-card"><strong>${totalStars}</strong><span>од</span></div>
      </div>

      ${
        rows.length
          ? `<table class="result-table">
               <thead>
                 <tr><th>Тоглоом</th><th>Оролд.</th><th>Хамгийн сайн</th><th>Сүүлд</th></tr>
               </thead>
               <tbody>
                 ${rows
                   .map(
                     (r) => `
                   <tr>
                     <td>${escapeHTML(r.title)}</td>
                     <td>${r.plays}</td>
                     <td>⭐ ${r.bestStars} · ${r.bestCorrect}/${r.bestTotal}</td>
                     <td>${formatDate(r.last)}</td>
                   </tr>`,
                   )
                   .join('')}
               </tbody>
             </table>`
          : `<p class="empty-line">Энэ хүүхдийн дүн одоогоор байхгүй. Эцэг эхийн төхөөрөмжөөс ирсэн дүн үүлэн холболт нээгдмэгц энд харагдана.</p>`
      }

      ${missedPanelHTML(entries)}

      ${
        entries.length
          ? `<div class="recent">
               <h3>Сүүлийн тоглолтууд</h3>
               ${entries
                 .slice(0, 8)
                 .map(
                   (r) => `
                 <div class="recent-row">
                   <span>${escapeHTML(r.title)}</span>
                   <span>⭐ ${Number(r.stars) || 0}</span>
                   <span>${formatDate(r.at)}</span>
                 </div>`,
                 )
                 .join('')}
             </div>`
          : ''
      }

      <div class="story-actions">
        <button class="big-btn" type="button" data-print>🖨 Хэвлэх</button>
        <button class="big-btn" type="button" data-csv>⬇ CSV татах</button>
        <button class="big-btn" type="button" data-back-dash>← Бүх сурагч</button>
        <button class="big-btn" type="button" data-home>Нүүр</button>
      </div>
    </div>`;

  app.querySelector('[data-back]').addEventListener('click', renderDashboard);
  app.querySelector('[data-back-dash]').addEventListener('click', renderDashboard);
  app.querySelector('[data-home]').addEventListener('click', renderHome);
  app.querySelector('[data-print]').addEventListener('click', () => window.print());
  app.querySelector('[data-csv]').addEventListener('click', () => {
    exportResultsCSV(entries, `misheel-class-${name}-${stamp()}.csv`);
  });
}

/* ---------------- Тоглоомын хүрээ ---------------- */

function openGame(id) {
  const game = GAMES[id];
  if (!game) {
    renderHome();
    return;
  }
  stopSpeech();
  // Тоглоомын үеэр ☰ цэс харагдахгүй (дээд талд амь, од байна).
  view = 'game';
  syncAppMenu(false);
  setWorld(WORLDS[id] || 'sky');
  // Тоглолт бүр 2 амьтай: 2 удаа алдвал тоглоом дуусна.
  run = {
    id,
    stars: 0,
    correct: 0,
    total: 0,
    lives: 2,
    mistakes: 0,
    totalTasks: 0,
    currentTask: 0,
    missed: [],
    failed: false,
  };

  app.innerHTML = `
    <div class="screen play" data-world="${WORLDS[id] || 'sky'}">
      <div class="topbar">
        <button class="icon-btn" type="button" data-back aria-label="Буцах">←</button>
        <p class="topbar-title">${game.title}</p>
        <div class="lives-chip" id="livesChip" aria-label="Амь">
          <span id="livesHearts" aria-hidden="true">❤️❤️</span>
        </div>
        <div class="star-chip small" aria-label="Од">
          <span aria-hidden="true">⭐</span><strong id="starCount">0</strong>
        </div>
      </div>
      <div class="howbar">
        <button class="how-btn" type="button" data-how>❓ Хэрхэн тоглох вэ?</button>
      </div>
      <div class="dots" id="dots" hidden></div>
      <div class="stage" id="game-root"></div>
    </div>`;

  app.querySelector('[data-back]').addEventListener('click', () => {
    sfx('tap');
    renderHome();
  });

  app.querySelector('[data-how]')?.addEventListener('click', () => {
    sfx('tap');
    stopSpeech();
    openDemo(game, { audience: 'child' });
  });

  const myRun = run;
  const livesEl = app.querySelector('#livesHearts');
  const paintLives = () => {
    if (!livesEl) return;
    livesEl.textContent = run.lives > 0 ? '❤️'.repeat(run.lives) : '💔';
  };
  const api = {
    root: app.querySelector('#game-root'),
    content(html) {
      if (run !== myRun || run.failed) return;
      api.root.innerHTML = html;
    },
    star() {
      if (run !== myRun || run.failed) return;
      run.stars += 1;
      const count = document.querySelector('#starCount');
      if (count) count.textContent = run.stars;
      const chip = document.querySelector('.star-chip.small');
      if (chip) {
        chip.classList.remove('bump');
        void chip.offsetWidth;
        chip.classList.add('bump');
      }
    },
    progress(done, total) {
      if (run !== myRun || run.failed) return;
      if (total) {
        run.totalTasks = Math.max(run.totalTasks || 0, total);
        run.currentTask = Math.max(0, Math.min(Number(total), Number(done) + 1));
      }
      const dots = document.querySelector('#dots');
      if (!dots) return;
      if (!total) {
        dots.hidden = true;
        dots.innerHTML = '';
        return;
      }
      dots.hidden = false;
      dots.innerHTML = Array.from(
        { length: total },
        (_, i) => `<span class="dot ${i < done ? 'done' : ''} ${i === done ? 'now' : ''}"></span>`,
      ).join('');
    },
    // Хүүхэд алдвал нэг амь хасагдана. Амь дуусвал тоглоом тэр дор нь дуусна.
    miss(meta = {}) {
      if (run !== myRun || run.failed) return;
      run.mistakes += 1;
      const promptEl = api.root.querySelector('.prompt');
      const label = String(meta?.label || promptEl?.textContent || '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 120);
      const round = Math.max(0, Math.floor(Number(meta?.round) || run.currentTask || 0));
      const seen = run.missed.find((item) => item.round === round && item.label === label);
      if (seen) seen.count += 1;
      else if (run.missed.length < 40) run.missed.push({ round, label, count: 1 });
      run.lives = Math.max(0, run.lives - 1);
      paintLives();
      const chip = app.querySelector('#livesChip');
      if (chip) {
        chip.classList.remove('lost');
        void chip.offsetWidth;
        chip.classList.add('lost');
        chip.classList.toggle('empty', run.lives === 0);
      }
      if (run.lives === 0) {
        run.failed = true;
        stopSpeech();
        setTimeout(() => {
          if (run === myRun) renderFinish();
        }, 900);
      }
    },
    speak,
    finish(result = {}) {
      if (run !== myRun || run.failed) return;
      const total = Number(result.total) || run.totalTasks || run.stars || 0;
      // Амь алдаагүй бол бүтэн оноо. Алдсан бол алдсан амь бүрээс нэг оноо хасна.
      run.correct =
        run.mistakes === 0
          ? total
          : Math.max(0, total - run.mistakes);
      run.total = total;
      renderFinish();
    },
    home: renderHome,
  };

  const startGame = () => game.start(api);
  const owner = ownerKey();

  if (DEMOS[id] && !hasSeenDemo(id, owner)) {
    markDemoSeen(id, owner);
    openDemo(game, { onClose: startGame });
  } else {
    startGame();
  }
}

function renderFinish() {
  stopSpeech();
  setWorld(null);
  const game = GAMES[run.id];

  // Амь дуусч зогссон бол хийсэн зүйлээр нь оноо бодно.
  if (run.failed) {
    const total = run.totalTasks || Math.max(run.stars, 1);
    run.total = total;
    run.correct = Math.min(run.stars, total);
  }

  progress.stars += run.stars;
  progress.plays[run.id] = (progress.plays[run.id] || 0) + 1;
  writeProgress();
  view = 'finish';
  syncAppMenu(true);

  const child = currentChild();
  const entry = {
    id: `r${Date.now()}`,
    childId: child?.id ?? null,
    childName: child?.name ?? null,
    game: run.id,
    title: game.title,
    stars: run.stars,
    correct: run.correct,
    total: run.total,
    mistakes: run.mistakes,
    missed: run.missed,
    at: new Date().toISOString(),
  };
  results.unshift(entry);
  results = results.slice(0, 400);
  saveResults();

  saveSession({
    uid: account?.uid,
    childId: entry.childId,
    childName: entry.childName,
    game: run.id,
    title: game.title,
    stars: run.stars,
    correct: run.correct,
    total: run.total,
    mistakes: run.mistakes,
    missed: run.missed,
  });

  // Линкээр бүртгүүлсэн бол дүнгээ багшийн ангид хүргэнэ (боломжтой бол).
  const classCtx = readClassContext();
  if (classCtx?.teacherUid && account?.uid && entry.childName) {
    saveClassSession(classCtx.teacherUid, {
      childName: entry.childName,
      parentUid: account.uid,
      parentName: account.name,
      game: run.id,
      title: game.title,
      stars: run.stars,
      correct: run.correct,
      total: run.total,
      mistakes: run.mistakes,
      missed: run.missed,
      at: entry.at,
    });
  }

  const failed = Boolean(run.failed);
  const stars = failed
    ? '💔'
    : run.stars > 0
      ? '⭐'.repeat(Math.min(run.stars, 5))
      : '🌱';

  app.innerHTML = `
    <div class="screen finish">
      <p class="finish-stars" aria-hidden="true">${stars}</p>
      <img class="finish-mascot" src="/img/hero.jpg" alt="Мишээл туулай" />
      <h1>${failed ? 'Амь дууслаа' : 'Гайхалтай!'}</h1>
      <p class="lede">${
        failed
          ? `${game.title} тоглоом амь дуусахад зогслоо. ${run.stars} од цуглууллаа.`
          : `${game.title} тоглоомоос ${run.stars} од цуглууллаа.`
      }</p>
      ${run.total ? `<p class="finish-score">Оноо: ${run.correct}/${run.total}</p>` : ''}
      <div class="finish-actions">
        <button class="big-btn primary" type="button" data-again>Дахин тоглох</button>
        <button class="big-btn" type="button" data-home>Нүүр хуудас</button>
      </div>
    </div>`;

  if (failed) {
    sfx('nope');
    speak('Амь дууслаа. Дахин оролдоорой.');
  } else {
    sfx('win');
    speak('Гайхалтай! Баяр хүргэе.');
    confetti();
  }

  app.querySelector('[data-again]').addEventListener('click', () => openGame(run.id));
  app.querySelector('[data-home]').addEventListener('click', renderHome);
}

watchAuth((user) => {
  const prev = account?.uid ?? null;
  const next = user?.uid ?? null;
  account = user;
  // Гишүүнчлэлийг сэргээх: линкээр өмнө нь орсон бол тэмдгийг дахин бичнэ.
  const ctx = readClassContext();
  if (account?.uid && ctx?.token) {
    void syncMembership({ teacherUid: ctx.teacherUid, token: ctx.token, className: ctx.className });
  }
  void flushPendingMembership();
  openLinkedInvite();
  if (prev === next) return;
  progress = readProgress();
  reloadChildren();
  if (run === null) renderHome();
  syncChildrenFromRemote();
});

renderHome();
openLinkedInvite();
if (location.hash === '#draw') openAnimal();
window.addEventListener('hashchange', () => {
  if (location.hash === '#draw') openAnimal();
  else openLinkedInvite();
});
