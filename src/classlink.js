// Ангийн линк: багш ангийнхаа линкийг үүсгэж эцэг эхэд илгээнэ.
// Эцэг эх линкээр орж хүүхдийн нэрээр бүртгүүлнэ.

import {
  loadClass as loadClassRemote,
  loadClassMembers,
  loadClassSessions,
  loadJoinCode,
  saveClass,
  saveJoinCode,
} from './firebase.js';
import { isValidToken, normalizeToken, syncMembership } from './membership.js';

const CLASS_KEY = 'misheel-class-v1';
const MEMBER_CACHE = 'misheel-class-members-v1';
const CONTEXT_KEY = 'misheel-class-context-v1';
const DEFAULT_CLASS = 'Миний анги';

function esc(value) {
  return String(value ?? '').replace(
    /[&<>"']/g,
    (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch],
  );
}

/* ---------------- Линк ба код ---------------- */

export function encodeInvite(payload) {
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  let binary = '';
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeInvite(code) {
  const base = String(code).trim().replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(base);
  const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes));
}

export function buildInviteLink({ uid, name, className, token }) {
  const payload = { t: uid, n: name, c: className };
  const key = normalizeToken(token);
  if (isValidToken(key)) payload.k = key;
  return `${location.origin}${location.pathname}#join=${encodeInvite(payload)}`;
}

export function parseInviteLink() {
  const params = new URLSearchParams(location.hash.replace(/^#/, ''));
  const raw = params.get('join');
  if (!raw) return null;
  try {
    const data = decodeInvite(raw);
    if (!data || typeof data.t !== 'string' || !data.t) return null;
    const token = normalizeToken(data.k);
    return {
      teacherUid: data.t,
      teacherName: String(data.n || 'Багш').slice(0, 40),
      className: String(data.c || DEFAULT_CLASS).slice(0, 40),
      token: isValidToken(token) ? token : '',
    };
  } catch {
    return null;
  }
}

export function clearInviteHash() {
  try {
    history.replaceState(null, '', `${location.pathname}${location.search}`);
  } catch {
    location.hash = '';
  }
}

// Багшид хэлэхэд амар 6 тэмдэгтийн код (I, O, 0, 1 гэх мэт андуурагдахыг хассан).
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function makeJoinCode() {
  const bytes = new Uint8Array(6);
  try {
    crypto.getRandomValues(bytes);
  } catch {
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  return [...bytes].map((b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
}

export function normalizeJoinCode(value) {
  return String(value || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
}

export function memberCode({ childName, parentName }) {
  return `M-${encodeInvite({ n: String(childName || ''), p: String(parentName || '') })}`;
}

export function parseMemberCode(code) {
  const data = decodeInvite(String(code || '').trim().replace(/^M-/i, ''));
  return {
    childName: String(data?.n || '').trim().slice(0, 16),
    parentName: String(data?.p || '').trim().slice(0, 32),
  };
}

/* ---------------- Багшийн анги ---------------- */

// Эцэг эхийн төхөөрөмж дээр: аль багшийн ангид бүртгүүлснээ хадгална.
export function saveClassContext({ teacherUid, className, token }) {
  if (!teacherUid) return;
  const key = normalizeToken(token);
  try {
    localStorage.setItem(
      CONTEXT_KEY,
      JSON.stringify({
        teacherUid,
        className,
        ...(isValidToken(key) ? { token: key } : {}),
        at: new Date().toISOString(),
      }),
    );
  } catch {
    /* storage хаалттай */
  }
}

export function readClassContext() {
  try {
    const value = JSON.parse(localStorage.getItem(CONTEXT_KEY));
    if (value && typeof value.teacherUid === 'string' && value.teacherUid) return value;
  } catch {
    /* storage хаалттай */
  }
  return null;
}

function cacheMembers(uid, list) {
  try {
    localStorage.setItem(`${MEMBER_CACHE}:${uid}`, JSON.stringify(list.slice(0, 200)));
  } catch {
    /* storage дүүрсэн */
  }
}

function readCachedMembers(uid) {
  try {
    const list = JSON.parse(localStorage.getItem(`${MEMBER_CACHE}:${uid}`));
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

// Үүлэн холболт хаалттай үед сүүлд татсан жагсаалтыг ашиглана.
export async function getClassMembers(uid) {
  const remote = await loadClassMembers(uid);
  if (Array.isArray(remote)) {
    cacheMembers(uid, remote);
    return remote;
  }
  return readCachedMembers(uid);
}

export async function getClassSessions(uid) {
  const remote = await loadClassSessions(uid);
  return Array.isArray(remote) ? remote : [];
}

export function readClassInfo(uid) {
  try {
    const raw = JSON.parse(localStorage.getItem(`${CLASS_KEY}:${uid}`));
    if (raw && typeof raw.name === 'string' && raw.name.trim()) return { name: raw.name.trim() };
  } catch {
    /* storage хаалттай */
  }
  return { name: DEFAULT_CLASS };
}

function writeClassInfo(uid, name) {
  const clean = String(name || '').trim().slice(0, 40) || DEFAULT_CLASS;
  try {
    localStorage.setItem(`${CLASS_KEY}:${uid}`, JSON.stringify({ name: clean }));
  } catch {
    /* storage хаалттай */
  }
  return clean;
}

function copyText(text, button, doneLabel = 'Хуулагдлаа ✓') {
  const original = button.textContent;
  const done = () => {
    button.textContent = doneLabel;
    setTimeout(() => {
      button.textContent = original;
    }, 1600);
  };

  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).then(done).catch(() => {});
  } else {
    try {
      const area = document.createElement('textarea');
      area.value = text;
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      area.remove();
      done();
    } catch {
      /* хуулах боломжгүй */
    }
  }
}

export function openClassSheet({ account, addChild, after = () => {} }) {
  let className = readClassInfo(account.uid).name;

  const sheet = document.createElement('div');
  sheet.className = 'sheet';
  sheet.innerHTML = `
    <div class="sheet-card class-card">
      <div class="account-badge">👩‍🏫</div>
      <h2>Ангийн линк</h2>
      <p class="lede">Энэ линкийг ангийн эцэг эхэд илгээнэ. Тэд линкээр орж хүүхдийн нэрээр бүртгүүлнэ.</p>

      <div class="field">
        <label class="field-label" for="class-name">Ангийн нэр</label>
        <input class="name-input" id="class-name" maxlength="40" value="${esc(className)}" placeholder="Жишээ нь: Нарны анги" />
      </div>

      <div class="field">
        <label class="field-label" for="class-link">Эцэг эхэд өгөх линк</label>
        <div class="invite-box">
          <input class="name-input invite-link" id="class-link" readonly value="${esc(
            buildInviteLink({ uid: account.uid, name: account.name, className }),
          )}" />
          <button class="big-btn primary" type="button" data-copy>Хуулах</button>
        </div>
      </div>

      <div class="class-members" data-members>
        <p class="empty-line">Бүртгүүлсэн хүүхдүүдийг татаж байна…</p>
      </div>

      <ol class="flow-steps">
        <li><strong>1. Линк илгээ</strong><span>Эцэг эх линкээр орж хүүхдийн нэрээр бүртгүүлнэ.</span></li>
        <li><strong>2. Автоматаар ирнэ</strong><span>Холболттой бол сурагч доорх жагсаалтад шууд нэмэгдэнэ.</span></li>
        <li><strong>3. Гараар нэмэх</strong><span>Нэрийг шууд бичих эсвэл 6 тэмдэгтийн кодыг оруулна.</span></li>
      </ol>

      <div class="field">
        <label class="field-label" for="class-child">Сурагч нэмэх</label>
        <div class="invite-box">
          <input class="name-input" id="class-child" maxlength="16" autocomplete="off" placeholder="Хүүхдийн нэр" />
          <button class="big-btn primary" type="button" data-add-child>Нэмэх</button>
        </div>
      </div>

      <div class="field">
        <label class="field-label" for="class-code">Богино код (заавал биш)</label>
        <div class="invite-box">
          <input class="name-input code-input" id="class-code" maxlength="8" placeholder="A7K3Q2" autocomplete="off" />
          <button class="big-btn" type="button" data-add-code>Кодоор нэмэх</button>
        </div>
        <p class="code-hint">Эцэг эх бүртгүүлсний дараа гарах 6 тэмдэгтийн кодыг оруулбал хүүхэд автоматаар нэмэгдэнэ.</p>
      </div>

      <p class="auth-error" data-status role="status"></p>

      <div class="sheet-actions">
        <button class="big-btn" type="button" data-close>Хаах</button>
      </div>
    </div>`;

  document.body.appendChild(sheet);

  const close = () => {
    sheet.remove();
    after();
  };
  sheet.addEventListener('click', (e) => {
    if (e.target === sheet) close();
  });

  const nameInput = sheet.querySelector('#class-name');
  const linkInput = sheet.querySelector('#class-link');
  const status = sheet.querySelector('[data-status]');
  const membersBox = sheet.querySelector('[data-members]');

  sheet.querySelector('[data-copy]').addEventListener('click', (e) => {
    copyText(linkInput.value, e.currentTarget);
  });

  nameInput.addEventListener('change', () => {
    className = writeClassInfo(account.uid, nameInput.value);
    nameInput.value = className;
    linkInput.value = buildInviteLink({ uid: account.uid, name: account.name, className });
    saveClass(account.uid, { className, teacherName: account.name });
    status.textContent = 'Ангийн нэр хадгалагдлаа.';
  });

  let members = [];

  const renderMembers = () => {
    if (!members.length) {
      membersBox.innerHTML =
        '<p class="empty-line">Одоогоор сурагч байхгүй. Линкээ илгээх эсвэл хүүхдийн нэрийг доор нэмнэ үү.</p>';
      return;
    }
    membersBox.innerHTML = `
      <h3 class="member-title">Ангийн сурагчид (${members.length})</h3>
      <div class="member-list">
        ${members
          .map(
            (m) => `
          <div class="member-item">
            <strong>${esc(m.childName)}</strong>
            <small>${esc(m.parentName || 'Эцэг эх')}${m.at ? ` · ${esc(m.at.slice(0, 10))}` : ''}</small>
          </div>`,
          )
          .join('')}
      </div>`;
  };

  const addMember = (rawName, parentName = '') => {
    const name = String(rawName || '').trim().slice(0, 16);
    if (!name) return null;
    const child = addChild(name);
    if (!child) return null;
    if (!members.some((m) => String(m.childName).toLowerCase() === name.toLowerCase())) {
      members.unshift({ childName: name, parentName, at: new Date().toISOString() });
      renderMembers();
    }
    return child;
  };

  getClassMembers(account.uid).then((list) => {
    members = Array.isArray(list) ? list : [];
    if (sheet.isConnected) renderMembers();
  });

  loadClassRemote(account.uid).then((remote) => {
    if (!remote?.className || remote.className === className || !sheet.isConnected) return;
    className = writeClassInfo(account.uid, remote.className);
    nameInput.value = className;
    linkInput.value = buildInviteLink({ uid: account.uid, name: account.name, className });
  });

  const nameField = sheet.querySelector('#class-child');
  const codeField = sheet.querySelector('#class-code');

  const submitName = () => {
    const child = addMember(nameField.value, '');
    if (!child) {
      status.textContent = 'Хүүхдийн нэрээ бичнэ үү.';
      nameField.focus();
      return;
    }
    nameField.value = '';
    status.textContent = `«${child.name}» ангийн жагсаалтад нэмэгдлээ.`;
  };

  sheet.querySelector('[data-add-child]').addEventListener('click', submitName);
  nameField.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      submitName();
    }
  });

  codeField.addEventListener('input', () => {
    codeField.value = normalizeJoinCode(codeField.value);
  });

  sheet.querySelector('[data-add-code]').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    const code = normalizeJoinCode(codeField.value);
    if (code.length < 4) {
      status.textContent = 'Кодоо оруулна уу (жишээ нь A7K3Q2).';
      codeField.focus();
      return;
    }

    btn.disabled = true;
    btn.textContent = 'Хайж байна…';
    const found = await loadJoinCode(code);
    btn.disabled = false;
    btn.textContent = 'Кодоор нэмэх';

    if (!found?.childName) {
      status.textContent =
        'Код олдсонгүй. Кодоо дахин шалгах эсвэл хүүхдийн нэрийг шууд оруулна уу.';
      return;
    }

    const child = addMember(found.childName, found.parentName);
    codeField.value = '';
    status.textContent = child ? `«${child.name}» нэмэгдлээ.` : 'Нэр хоосон байна.';
  });

  sheet.querySelector('[data-close]').addEventListener('click', close);
}

/* ---------------- Эцэг эхийн бүртгэл ---------------- */

export function openJoinSheet({
  invite,
  getAccount,
  registerNew,
  registerExisting,
  after = () => {},
}) {
  const signedIn = Boolean(getAccount());
  let mode = 'up';

  const sheet = document.createElement('div');
  sheet.className = 'sheet';
  sheet.innerHTML = `
    <div class="sheet-card auth-card join-card">
      <div class="account-badge">🏫</div>
      <h2>«${esc(invite.className)}» анги</h2>
      <p class="lede">Багш: ${esc(invite.teacherName)}. Хүүхдийн нэрээр бүртгүүлэхэд багш ангийн жагсаалтад харна.</p>

      ${
        signedIn
          ? ''
          : `<div class="tabs" role="tablist">
               <button class="tab active" type="button" data-tab="up">Бүртгүүлэх</button>
               <button class="tab" type="button" data-tab="in">Нэвтрэх</button>
             </div>`
      }

      <form class="auth-form" id="join-form" novalidate>
        <div class="field">
          <label class="field-label" for="join-child">Хүүхдийн нэр</label>
          <input class="name-input" id="join-child" name="child" maxlength="16" autocomplete="off" placeholder="Жишээ нь: Ануу" />
        </div>

        <div class="field${signedIn ? ' hidden' : ''}" data-parent-field>
          <label class="field-label" for="join-parent">Таны нэр</label>
          <input class="name-input" id="join-parent" name="parent" autocomplete="name" placeholder="Жишээ нь: Болор" />
        </div>

        <div class="field${signedIn ? ' hidden' : ''}" data-cred-field>
          <label class="field-label" for="join-email">Имэйл</label>
          <input class="name-input" id="join-email" name="email" type="email" autocomplete="email" placeholder="name@example.com" />
        </div>

        <div class="field${signedIn ? ' hidden' : ''}" data-cred-field>
          <label class="field-label" for="join-password">Нууц үг</label>
          <input class="name-input" id="join-password" name="password" type="password" autocomplete="new-password" placeholder="6+ тэмдэгт" />
        </div>

        <p class="auth-error" id="join-error" role="alert"></p>
        <button class="big-btn primary auth-submit" type="submit" data-submit>${
          signedIn ? 'Хүүхдээ бүртгэх' : 'Бүртгүүлэх'
        }</button>
      </form>

      <button class="link-btn" type="button" data-close>Болих</button>
    </div>`;

  document.body.appendChild(sheet);

  const form = sheet.querySelector('#join-form');
  const errorEl = sheet.querySelector('#join-error');
  const submit = sheet.querySelector('[data-submit]');
  const parentField = sheet.querySelector('[data-parent-field]');
  const credFields = sheet.querySelectorAll('[data-cred-field]');
  const passwordInput = sheet.querySelector('#join-password');

  sheet.addEventListener('click', (e) => {
    if (e.target === sheet) sheet.remove();
  });
  sheet.querySelector('[data-close]').addEventListener('click', () => sheet.remove());

  const setMode = (next) => {
    mode = next;
    sheet.querySelectorAll('[data-tab]').forEach((tab) => {
      tab.classList.toggle('active', tab.dataset.tab === mode);
    });
    parentField.classList.toggle('hidden', mode !== 'up');
    passwordInput.autocomplete = mode === 'up' ? 'new-password' : 'current-password';
    submit.textContent = mode === 'up' ? 'Бүртгүүлэх' : 'Нэвтрэх';
    errorEl.textContent = '';
  };

  sheet.querySelectorAll('[data-tab]').forEach((tab) => {
    tab.addEventListener('click', () => setMode(tab.dataset.tab));
  });

  const showDone = async ({ child, sent }, parentName) => {
    if (!child) {
      errorEl.textContent = 'Хүүхдийн нэрээ бичнэ үү.';
      return;
    }
    clearInviteHash();
    saveClassContext({ teacherUid: invite.teacherUid, className: invite.className, token: invite.token });
    if (invite.token) {
      // Гишүүнчлэлийн тэмдэг: RTDB + Firestore. Амжилтгүй бол дараалалд орж дараа нь дахин оролдоно.
      void syncMembership({
        teacherUid: invite.teacherUid,
        token: invite.token,
        className: invite.className,
      });
    }

    const code = makeJoinCode();
    const codeSaved = await saveJoinCode(code, {
      childName: child.name,
      parentName,
      teacherUid: invite.teacherUid,
      className: invite.className,
    });

    sheet.querySelector('.sheet-card').innerHTML = `
      <div class="account-badge">🎉</div>
      <h2>Бүртгэгдлээ!</h2>
      <p class="lede">«${esc(child.name)}» «${esc(invite.className)}» ангид бүртгэгдлээ.</p>

      ${
        sent
          ? '<p class="voice-note ok">✅ Багшид автоматаар мэдэгдлээ. Одоо тоглож эхэлж болно.</p>'
          : ''
      }

      ${
        codeSaved
          ? `<p class="voice-note ok">Энэ богино кодыг багшид хэлэхэд хангалттай. Багш кодоор эсвэл нэрээр ч нэмж болно.</p>
             <div class="invite-code">
               <code>${esc(code)}</code>
               <button class="big-btn" type="button" data-copy-code>Хуулах</button>
             </div>`
          : `<p class="voice-note warn">Багш автоматаар хүлээж авахгүй байна. Багш ангийн хуудаст «${esc(
              child.name,
            )}» гэсэн нэрийг шууд оруулаад нэмнэ.</p>`
      }

      <div class="sheet-actions">
        <button class="big-btn primary" type="button" data-finish>Тоглож эхлэх</button>
      </div>`;

    sheet.querySelector('[data-copy-code]')?.addEventListener('click', (e) => {
      copyText(code, e.currentTarget);
    });
    sheet.querySelector('[data-finish]').addEventListener('click', () => {
      sheet.remove();
      after();
    });
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errorEl.textContent = '';

    const data = new FormData(form);
    const childName = String(data.get('child') || '').trim().slice(0, 16);
    const parentName = String(data.get('parent') || '').trim();
    const email = String(data.get('email') || '').trim();
    const password = String(data.get('password') || '');
    const active = Boolean(getAccount());

    if (!childName) {
      errorEl.textContent = 'Хүүхдийн нэрээ бичнэ үү.';
      sheet.querySelector('#join-child').focus();
      return;
    }

    if (!active) {
      if (!email || !password) {
        errorEl.textContent = 'Имэйл, нууц үгээ бөглөнө үү.';
        return;
      }
      if (mode === 'up' && !parentName) {
        errorEl.textContent = 'Нэрээ бичнэ үү.';
        return;
      }
      if (mode === 'up' && password.length < 6) {
        errorEl.textContent = 'Нууц үг дор хаяж 6 тэмдэгт байх ёстой.';
        return;
      }
    }

    submit.disabled = true;
    submit.textContent = 'Түр хүлээнэ үү…';

    try {
      const result = active
        ? await registerExisting({ childName, email, password, invite })
        : mode === 'up'
          ? await registerNew({ childName, parentName, email, password, invite })
          : await registerExisting({ childName, email, password, invite });
      await showDone(result, parentName || getAccount()?.name || '');
    } catch (err) {
      errorEl.textContent = err?.message === 'auth/unavailable'
        ? 'Firebase ачаалагдсангүй. Дахин оролдоно уу.'
        : err?.code
          ? errorTextFor(err)
          : 'Бүртгэл хийж чадсангүй. Дахин оролдоно уу.';
      submit.disabled = false;
      submit.textContent = active ? 'Хүүхдээ бүртгэх' : mode === 'up' ? 'Бүртгүүлэх' : 'Нэвтрэх';
    }
  });
}

// classlink нь auth.js-ийг импортлохгүй байхын тулд алдааны текстийг энд богиноор.
function errorTextFor(err) {
  const code = err?.code || '';
  if (code === 'auth/email-already-in-use') return 'Энэ имэйл аль хэдийн бүртгэгдсэн байна. «Нэвтрэх» табаар орно уу.';
  if (code === 'auth/invalid-email') return 'Имэйл хаяг буруу байна.';
  if (code === 'auth/weak-password') return 'Нууц үг дор хаяж 6 тэмдэгт байх ёстой.';
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'Имэйл эсвэл нууц үг буруу байна.';
  }
  if (code === 'auth/too-many-requests') return 'Хэт олон оролдлого. Түр хүлээгээд дахин оролдоно уу.';
  if (code === 'auth/network-request-failed') return 'Сүлжээний алдаа. Интернэтээ шалгана уу.';
  return 'Алдаа гарлаа. Дахин оролдоно уу.';
}

