// Ангийн гишүүнчлэл — токеноор баталгаажна.
// Багш нэг токен үүсгэж RTDB (`classes/<uid>/code`, `classCodes/<token>`) ба
// Firestore (`invites/<token>`) -д бичнэ. Эцэг эх линкээр орж
// `classes/<uid>/membersUid/<uid>` ба `members/<uid>/parents/<uid>`-г бичнэ.
// Дүрэм токеныг шалгана (өөрөө бичсэн толь биш).

import { get, ref, runTransaction, set } from 'firebase/database';
import { auth } from './auth.js';
import { db } from './firebase.js';
import { putInvite, putMember } from './firestore.js';

const TOKEN_KEY = 'misheel-class-token-v1';
const PENDING_KEY = 'misheel-membership-pending-v1';
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function makeToken() {
  const bytes = new Uint8Array(6);
  try {
    crypto.getRandomValues(bytes);
  } catch {
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  return [...bytes].map((b) => ALPHABET[b % ALPHABET.length]).join('');
}

export function normalizeToken(value) {
  return String(value || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
}

export function isValidToken(value) {
  return /^[A-Z0-9]{6}$/.test(String(value || ''));
}

export function formatToken(token) {
  const clean = normalizeToken(token);
  return clean.length === 6 ? `${clean.slice(0, 3)}-${clean.slice(3)}` : clean;
}

function cacheKey(uid) {
  return `${TOKEN_KEY}:${uid}`;
}

function cacheToken(uid, token) {
  try {
    localStorage.setItem(cacheKey(uid), token);
  } catch {
    /* storage хаалттай */
  }
}

export function readCachedToken(uid) {
  try {
    const token = normalizeToken(localStorage.getItem(cacheKey(uid)));
    return isValidToken(token) ? token : '';
  } catch {
    return '';
  }
}

// Багшийн ангийн токен: байвал буцаана, байхгүй бол шинээр үүсгэж хоёр санд бичнэ.
export async function ensureClassToken(teacherUid, className) {
  if (!teacherUid || !db) return '';

  const cached = readCachedToken(teacherUid);
  if (cached) {
    // Firestore тал дутуу байж болзошгүй — фон дээр нөхнө.
    void ensureInvite(cached, teacherUid, className);
    return cached;
  }

  let token = '';
  try {
    const result = await runTransaction(ref(db, `misheel/classes/${teacherUid}/code`), (current) => {
      if (current && isValidToken(current.token)) return current;
      return { token: makeToken(), at: new Date().toISOString(), className: String(className || '').slice(0, 40) };
    });
    token = normalizeToken(result?.snapshot?.val()?.token);
  } catch (err) {
    console.warn('Ангийн код үүсгэж чадсангүй:', err?.code ?? err?.message ?? err);
    return '';
  }

  if (!isValidToken(token)) return '';
  cacheToken(teacherUid, token);

  // RTDB дэх урвуу хайлт (дүрэмд хэрэгтэй).
  try {
    await set(ref(db, `misheel/classCodes/${token}`), {
      teacherUid,
      className: String(className || '').slice(0, 40),
      at: new Date().toISOString(),
    });
  } catch (err) {
    console.warn('classCodes бичигдсэнгүй:', err?.code ?? err?.message ?? err);
  }

  void ensureInvite(token, teacherUid, className);
  return token;
}

async function ensureInvite(token, teacherUid, className) {
  try {
    // Шууд `merge` бичилт: байхгүй урилгыг унших нь дүрмээр
    // permission-denied буцаадаг байсныг тойрно.
    await putInvite(token, { teacherUid, className });
  } catch {
    /* Firestore идэвхгүй — RTDB тал ажиллана */
  }
}

/* ---------------- Гишүүнчлэлийн тэмдэг ---------------- */

export async function syncMembership({ teacherUid, token, className }) {
  const uid = auth?.currentUser?.uid || '';
  if (!uid) return { ok: false, reason: 'auth' };
  if (!teacherUid || !isValidToken(token)) return { ok: false, reason: 'token' };
  if (!db) return { ok: false, reason: 'unavailable' };

  let rtdb = false;
  try {
    await set(ref(db, `misheel/classes/${teacherUid}/membersUid/${uid}`), {
      code: normalizeToken(token),
      at: new Date().toISOString(),
    });
    rtdb = true;
  } catch (err) {
    console.warn('Гишүүнчлэл (RTDB) бичигдсэнгүй:', err?.code ?? err?.message ?? err);
  }

  let firestore = false;
  try {
    firestore = await putMember(teacherUid, uid, { token: normalizeToken(token), joinedAt: Date.now() });
  } catch {
    firestore = false;
  }

  if (!rtdb || !firestore) {
    queuePending({ teacherUid, token: normalizeToken(token), className, uid });
  }
  return { ok: rtdb && firestore, rtdb, firestore, reason: rtdb ? '' : 'denied' };
}

export async function hasMembership(teacherUid, uid) {
  if (!teacherUid || !uid || !db) return false;
  try {
    const snap = await get(ref(db, `misheel/classes/${teacherUid}/membersUid/${uid}`));
    return snap.exists();
  } catch {
    return false;
  }
}

/* ---------------- Дараалал (auto-heal) ---------------- */

function readPending() {
  try {
    const list = JSON.parse(localStorage.getItem(PENDING_KEY));
    return Array.isArray(list) ? list.slice(0, 20) : [];
  } catch {
    return [];
  }
}

function writePending(list) {
  try {
    localStorage.setItem(PENDING_KEY, JSON.stringify(list.slice(0, 20)));
  } catch {
    /* storage дүүрсэн */
  }
}

function queuePending(entry) {
  if (!entry?.teacherUid || !isValidToken(entry.token)) return;
  const list = readPending().filter(
    (item) => !(item.teacherUid === entry.teacherUid && item.uid === entry.uid),
  );
  list.unshift({ ...entry, at: new Date().toISOString() });
  writePending(list);
}

export async function flushPendingMembership() {
  const list = readPending();
  if (!list.length) return;
  const keep = [];
  for (const entry of list) {
    const result = await syncMembership(entry);
    if (!result.ok) keep.push(entry);
  }
  writePending(keep);
}
