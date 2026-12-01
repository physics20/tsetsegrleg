// Firestore — зөвхөн хүнд файл (asset) ба гишүүнчлэлийн толь.
// RTDB нь тоглоомын схем, анги, даалгавар, дүнг хадгална.
// Firestore идэвхгүй/сүлжээгүй үед функцууд null буцааж, апп унахгүй.

import { getFirestore, doc, getDoc, setDoc, deleteDoc } from 'firebase/firestore';
import { app } from './firebase.js';

let store = null;
try {
  if (app) store = getFirestore(app);
} catch (err) {
  console.warn('Firestore эхэлсэнгүй:', err?.code ?? err?.message ?? err);
}

export const firestore = store;

export function firestoreReady() {
  return Boolean(store);
}

function safe(fn) {
  if (!store) return null;
  return fn().catch((err) => {
    console.warn('Firestore:', err?.code ?? err?.message ?? err);
    return null;
  });
}

/* ---------------- Гишүүнчлэл ---------------- */

// Урилгын токеныг багш бичнэ; эцэг эх уншиж чадахгүй (зөвхөн дүрэм шалгана).
export async function getInvite(token) {
  if (!token) return null;
  return safe(async () => {
    const snap = await getDoc(doc(store, 'invites', token));
    return snap.exists() ? snap.data() : null;
  });
}

export async function putInvite(token, { teacherUid, className }) {
  if (!token || !teacherUid) return false;
  const result = await safe(async () => {
    // `merge` — урилга аль хэдийн байвал бичих (update) зөвшөөрөгдсөн тул
    // урьдчилж `getInvite` унших шаардлагагүй (байхгүй doc уншихад дүрэм
    // permission-denied буцаадаг байсан).
    await setDoc(
      doc(store, 'invites', token),
      {
        teacherUid,
        className: String(className || '').slice(0, 40),
        createdAt: Date.now(),
      },
      { merge: true },
    );
    return true;
  });
  return result === true;
}

export async function putMember(teacherUid, parentUid, { token, joinedAt }) {
  if (!teacherUid || !parentUid || !token) return false;

  // Гишүүнчлэл аль хэдийн бий бол дахин бичихгүй: `firestore.rules` нь
  // members update-ыг хориглодог тул `setDoc` нь permission-denied өгч,
  // дараалалд алдаатай бичлэг үүсгэдэг байсан.
  const existing = await getMember(teacherUid, parentUid);
  if (existing) return true;

  const result = await safe(async () => {
    await setDoc(doc(store, 'members', teacherUid, 'parents', parentUid), {
      token,
      joinedAt: Number(joinedAt) || Date.now(),
    });
    return true;
  });
  if (result === true) return true;

  // Өөр таб зэрэг зэрэг үүсгэсэн бол дахин шалгана.
  return Boolean(await getMember(teacherUid, parentUid));
}

export async function getMember(teacherUid, parentUid) {
  return safe(async () => {
    const snap = await getDoc(doc(store, 'members', teacherUid, 'parents', parentUid));
    return snap.exists() ? snap.data() : null;
  });
}

/* ---------------- Asset ---------------- */

export async function getAssetDoc(assetId) {
  if (!assetId) return null;
  return safe(async () => {
    const snap = await getDoc(doc(store, 'assets', assetId));
    return snap.exists() ? { id: snap.id, ...snap.data() } : null;
  });
}

export async function putAssetDoc(assetId, data) {
  if (!assetId || !data) return false;
  const result = await safe(async () => {
    await setDoc(doc(store, 'assets', assetId), {
      kind: data.kind === 'audio' ? 'audio' : 'image',
      url: String(data.url || ''),
      alt: String(data.alt || '').slice(0, 100),
      license: String(data.license || '').slice(0, 80),
      ownerTeacherId: String(data.ownerTeacherId || ''),
      approved: data.approved === true,
      bytes: Number(data.bytes) || 0,
      w: Number(data.w) || 0,
      h: Number(data.h) || 0,
      durationMs: Number(data.durationMs) || 0,
      storage: 'firestore',
      createdAt: Date.now(),
    });
    return true;
  });
  return result === true;
}

export async function deleteAssetDoc(assetId) {
  if (!assetId) return false;
  const result = await safe(async () => {
    await deleteDoc(doc(store, 'assets', assetId));
    return true;
  });
  return result === true;
}
