import { initializeApp } from 'firebase/app';
import { get, getDatabase, push, ref, set, update } from 'firebase/database';

const firebaseConfig = {
  apiKey: 'AIzaSyCNWh5yXA3RAzPNCifGXhihAOXhYboIIWY',
  authDomain: 'shalgalt-6933b.firebaseapp.com',
  databaseURL:
    'https://shalgalt-6933b-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'shalgalt-6933b',
  storageBucket: 'shalgalt-6933b.firebasestorage.app',
  messagingSenderId: '310915000638',
  appId: '1:310915000638:web:ef29d46f8779ed287be46f',
  measurementId: 'G-JJ5S3PPCKK',
};

let app = null;
let db = null;
try {
  app = initializeApp(firebaseConfig);
  db = getDatabase(app);
} catch (err) {
  console.warn('Firebase эхэлсэнгүй:', err?.message ?? err);
}

export { app, db };

const DEVICE_KEY = 'misheel-device';

function deviceId() {
  try {
    let id = localStorage.getItem(DEVICE_KEY);
    if (!id) {
      id = (crypto?.randomUUID?.() ?? `${Date.now()}`).replace(/-/g, '').slice(0, 16);
      localStorage.setItem(DEVICE_KEY, id);
    }
    return id;
  } catch {
    return 'anonymous';
  }
}

function sessionPath(uid) {
  return uid ? `misheel/users/${uid}/sessions` : `misheel/sessions/${deviceId()}`;
}

function cleanMissed(list) {
  return (Array.isArray(list) ? list : [])
    .slice(0, 40)
    .map((item) => ({
      round: Math.max(0, Math.floor(Number(item?.round) || 0)),
      label: String(item?.label ?? '').replace(/\s+/g, ' ').trim().slice(0, 120),
      count: Math.max(1, Math.floor(Number(item?.count) || 1)),
    }))
    .filter((item) => item.round || item.label);
}

// Тоглоомын үр дүнг Realtime Database-д хадгална. Дүрэм хоригловол чимээгүй өнгөрнө.
export async function saveSession({
  uid,
  childId,
  childName,
  game,
  title,
  stars,
  correct,
  total,
  mistakes = 0,
  missed = [],
}) {
  if (!db) return false;
  try {
    await set(push(ref(db, sessionPath(uid))), {
      childId: childId ?? null,
      childName: childName ?? null,
      game,
      title,
      // Realtime Database-ийн дүрэм stars-ыг 0..3 гэж хязгаарладаг тул үүлэнд
      // бичихдээ багтаана; локал дүн бүтнээрээ хадгалагдана.
      stars: Math.max(0, Math.min(3, Number(stars) || 0)),
      correct,
      total,
      mistakes: Math.max(0, Math.floor(Number(mistakes) || 0)),
      missed: cleanMissed(missed),
      at: new Date().toISOString(),
    });
    return true;
  } catch (err) {
    console.warn('Firebase-д хадгалсангүй:', err?.code ?? err?.message ?? err);
    return false;
  }
}

// Хүүхдийн профайлын жагсаалт (нэр, эможи) — акаунтад хадгална.
export async function saveChildren(uid, children) {
  if (!db || !uid) return false;
  try {
    const list = (Array.isArray(children) ? children : []).slice(0, 40).map((c) => ({
      id: String(c?.id ?? ''),
      name: String(c?.name ?? '').slice(0, 32),
      emoji: String(c?.emoji ?? '').slice(0, 8),
      at: String(c?.at ?? ''),
    }));
    await set(ref(db, `misheel/users/${uid}/children`), list);
    return true;
  } catch (err) {
    console.warn('Хүүхдийн жагсаалтыг хадгалсангүй:', err?.code ?? err?.message ?? err);
    return false;
  }
}

export async function loadChildren(uid) {
  if (!db || !uid) return null;
  try {
    const snap = await get(ref(db, `misheel/users/${uid}/children`));
    const value = snap.val();
    if (!value) return [];
    const list = Array.isArray(value) ? value : Object.values(value);
    return list
      .filter((c) => c && typeof c === 'object')
      .map((c) => ({
        id: String(c.id ?? ''),
        name: String(c.name ?? '').trim().slice(0, 32),
        emoji: String(c.emoji ?? '🐰').slice(0, 8) || '🐰',
        at: String(c.at ?? ''),
      }))
      .filter((c) => c.id && c.name)
      .slice(0, 40);
  } catch (err) {
    console.warn('Хүүхдийн жагсаалтыг татаж чадсангүй:', err?.code ?? err?.message ?? err);
    return null;
  }
}

/* ---------------- Ангийн линк ---------------- */

// Багшийн ангийн мэдээлэл (нэр).
export async function saveClass(uid, { className, teacherName }) {
  if (!db || !uid) return false;
  try {
    await set(ref(db, `misheel/classes/${uid}/info`), {
      className: String(className ?? '').slice(0, 40),
      teacherName: String(teacherName ?? '').slice(0, 40),
      at: new Date().toISOString(),
    });
    return true;
  } catch (err) {
    console.warn('Ангийн мэдээллийг хадгалсангүй:', err?.code ?? err?.message ?? err);
    return false;
  }
}

export async function loadClass(uid) {
  if (!db || !uid) return null;
  try {
    const snap = await get(ref(db, `misheel/classes/${uid}/info`));
    const value = snap.val();
    if (!value) return null;
    return {
      className: String(value.className ?? '').slice(0, 40),
      teacherName: String(value.teacherName ?? '').slice(0, 40),
    };
  } catch (err) {
    console.warn('Ангийн мэдээллийг татаж чадсангүй:', err?.code ?? err?.message ?? err);
    return null;
  }
}

// Линкээр бүртгүүлсэн хүүхдийг багшийн ангид бүртгэнэ.
export async function saveClassMember(teacherUid, member) {
  if (!db || !teacherUid) return false;
  const childName = String(member?.childName ?? '').trim().slice(0, 16);
  if (!childName) return false;
  try {
    await set(push(ref(db, `misheel/classes/${teacherUid}/members`)), {
      childName,
      parentName: String(member?.parentName ?? '').trim().slice(0, 32),
      parentEmail: String(member?.parentEmail ?? '').trim().slice(0, 120),
      className: String(member?.className ?? '').slice(0, 40),
      at: new Date().toISOString(),
    });
    return true;
  } catch (err) {
    console.warn('Ангийн бүртгэлийг хадгалсангүй:', err?.code ?? err?.message ?? err);
    return false;
  }
}

// Богино бүртгэлийн код → сурагчийн мэдээлэл (багш кодоор нэмэхэд).
export async function saveJoinCode(code, payload) {
  if (!db || !code) return false;
  try {
    await set(ref(db, `misheel/joinCodes/${code}`), {
      childName: String(payload?.childName ?? '').slice(0, 16),
      parentName: String(payload?.parentName ?? '').slice(0, 32),
      teacherUid: String(payload?.teacherUid ?? ''),
      className: String(payload?.className ?? '').slice(0, 40),
      at: new Date().toISOString(),
    });
    return true;
  } catch (err) {
    console.warn('Кодыг хадгалсангүй:', err?.code ?? err?.message ?? err);
    return false;
  }
}

export async function loadJoinCode(code) {
  if (!db || !code) return null;
  try {
    const snap = await get(ref(db, `misheel/joinCodes/${code}`));
    const value = snap.val();
    if (!value || !value.childName) return null;
    return {
      childName: String(value.childName).slice(0, 16),
      parentName: String(value.parentName ?? '').slice(0, 32),
      teacherUid: String(value.teacherUid ?? ''),
      className: String(value.className ?? '').slice(0, 40),
    };
  } catch (err) {
    console.warn('Кодыг уншиж чадсангүй:', err?.code ?? err?.message ?? err);
    return null;
  }
}

// Ангийн сурагчдын тоглолтын дүн (эцэг эхийн төхөөрөмжөөс).
export async function saveClassSession(teacherUid, session) {
  if (!db || !teacherUid) return false;
  const childName = String(session?.childName ?? '').trim().slice(0, 16);
  if (!childName) return false;
  try {
    await set(push(ref(db, `misheel/classes/${teacherUid}/sessions`)), {
      childName,
      parentUid: String(session?.parentUid ?? ''),
      parentName: String(session?.parentName ?? '').slice(0, 32),
      game: String(session?.game ?? ''),
      title: String(session?.title ?? '').slice(0, 60),
      stars: Number(session?.stars) || 0,
      correct: Number(session?.correct) || 0,
      total: Number(session?.total) || 0,
      mistakes: Math.max(0, Math.floor(Number(session?.mistakes) || 0)),
      missed: cleanMissed(session?.missed),
      at: String(session?.at ?? new Date().toISOString()),
    });
    return true;
  } catch (err) {
    console.warn('Ангийн дүнг хадгалсангүй:', err?.code ?? err?.message ?? err);
    return false;
  }
}

export async function loadClassSessions(teacherUid) {
  if (!db || !teacherUid) return null;
  try {
    const snap = await get(ref(db, `misheel/classes/${teacherUid}/sessions`));
    const value = snap.val();
    if (!value) return [];
    return Object.values(value)
      .filter((item) => item && item.childName)
      .map((item) => ({
        childName: String(item.childName).slice(0, 16),
        parentName: String(item.parentName ?? '').slice(0, 32),
        game: String(item.game ?? ''),
        title: String(item.title ?? '').slice(0, 60),
        stars: Number(item.stars) || 0,
        correct: Number(item.correct) || 0,
        total: Number(item.total) || 0,
        mistakes: Math.max(0, Math.floor(Number(item.mistakes) || 0)),
        missed: cleanMissed(item.missed),
        at: String(item.at ?? ''),
      }))
      .sort((a, b) => String(b.at).localeCompare(String(a.at)))
      .slice(0, 500);
  } catch (err) {
    console.warn('Ангийн дүнг татаж чадсангүй:', err?.code ?? err?.message ?? err);
    return null;
  }
}

// null — холболтгүй/хориглосон, [] — бүртгэл байхгүй.
export async function loadClassMembers(uid) {
  if (!db || !uid) return null;
  try {
    const snap = await get(ref(db, `misheel/classes/${uid}/members`));
    const value = snap.val();
    if (!value) return [];
    return Object.values(value)
      .filter((item) => item && typeof item === 'object' && item.childName)
      .map((item) => ({
        childName: String(item.childName).slice(0, 16),
        parentName: String(item.parentName ?? '').slice(0, 32),
        parentEmail: String(item.parentEmail ?? '').slice(0, 120),
        at: String(item.at ?? ''),
      }))
      .sort((a, b) => String(a.at).localeCompare(String(b.at)));
  } catch (err) {
    console.warn('Ангийн бүртгэлийг татаж чадсангүй:', err?.code ?? err?.message ?? err);
    return null;
  }
}

/* ---------------- Амьдруулсан амьтад ---------------- */

export async function saveCreature(uid, creature) {
  if (!db || !uid) return false;
  const name = String(creature?.name ?? '').trim().slice(0, 16);
  const image = String(creature?.image ?? '');
  if (!name || !image.startsWith('data:image/') || image.length > 900000) return false;
  try {
    await set(push(ref(db, `misheel/users/${uid}/creatures`)), {
      id: String(creature?.id ?? `a${Date.now()}`),
      name,
      kind: String(creature?.kind ?? 'other').slice(0, 20),
      image,
      at: String(creature?.at ?? new Date().toISOString()),
    });
    return true;
  } catch (err) {
    console.warn('Амьтныг хадгалсангүй:', err?.code ?? err?.message ?? err);
    return false;
  }
}

export async function loadCreatures(uid) {
  if (!db || !uid) return null;
  try {
    const snap = await get(ref(db, `misheel/users/${uid}/creatures`));
    const value = snap.val();
    if (!value) return [];
    return Object.values(value)
      .filter((item) => item && item.image && item.name)
      .map((item) => ({
        id: String(item.id ?? ''),
        name: String(item.name).slice(0, 16),
        kind: String(item.kind ?? 'other').slice(0, 20),
        image: String(item.image),
        at: String(item.at ?? ''),
      }))
      .sort((a, b) => String(b.at).localeCompare(String(a.at)))
      .slice(0, 9);
  } catch (err) {
    console.warn('Амьтдыг татаж чадсангүй:', err?.code ?? err?.message ?? err);
    return null;
  }
}

// Акаунтын профайл (үүлэнд) — шинэ төхөөрөмж дээр дүрээ сэргээхэд.
export async function loadProfile(uid) {
  if (!db || !uid) return null;
  try {
    const snap = await get(ref(db, `misheel/users/${uid}/profile`));
    const value = snap.val();
    if (!value) return null;
    return {
      name: String(value.name ?? '').slice(0, 40),
      role: value.role === 'teacher' ? 'teacher' : 'parent',
    };
  } catch (err) {
    console.warn('Профайлыг татаж чадсангүй:', err?.code ?? err?.message ?? err);
    return null;
  }
}

/* ---------------- Багшийн самбарын өгөгдөл ---------------- */

// classes/<багш>/<bucket> — даалгавар, асуулт, урилга, зураг батлах.
export async function pushClassItem(teacherUid, bucket, item) {
  if (!db || !teacherUid || !bucket) return null;
  try {
    const result = await push(ref(db, `misheel/classes/${teacherUid}/${bucket}`), item);
    return result.key || null;
  } catch (err) {
    console.warn('Багшийн өгөгдөл хадгалсангүй:', err?.code ?? err?.message ?? err);
    return null;
  }
}

export async function loadClassItems(teacherUid, bucket) {
  if (!db || !teacherUid || !bucket) return null;
  try {
    const snap = await get(ref(db, `misheel/classes/${teacherUid}/${bucket}`));
    const value = snap.val();
    if (!value) return [];
    return Object.entries(value)
      .filter(([, item]) => item && typeof item === 'object')
      .map(([id, item]) => ({ ...item, id: String(item.id ?? id) }));
  } catch (err) {
    console.warn(`classes/${bucket} татаж чадсангүй:`, err?.code ?? err?.message ?? err);
    return null;
  }
}

// Тодорхой id-аар бичих (шинэчилэх) — дасгалын бичлэгийг тогтвортой id-тай байлгана.
export async function setClassItem(teacherUid, bucket, id, item) {
  if (!db || !teacherUid || !bucket || !id) return false;
  try {
    await set(ref(db, `misheel/classes/${teacherUid}/${bucket}/${id}`), item);
    return true;
  } catch (err) {
    console.warn('Багшийн өгөгдөл хадгалсангүй:', err?.code ?? err?.message ?? err);
    return false;
  }
}

export async function removeClassItem(teacherUid, bucket, id) {
  if (!db || !teacherUid || !bucket || !id) return false;
  try {
    await set(ref(db, `misheel/classes/${teacherUid}/${bucket}/${id}`), null);
    return true;
  } catch (err) {
    console.warn('Багшийн өгөгдөл устсангүй:', err?.code ?? err?.message ?? err);
    return false;
  }
}

export async function updateClassItem(teacherUid, bucket, id, patch) {
  if (!db || !teacherUid || !bucket || !id) return false;
  try {
    await update(ref(db, `misheel/classes/${teacherUid}/${bucket}/${id}`), patch);
    return true;
  } catch (err) {
    console.warn('Багшийн өгөгдөл шинэчлэгдсэнгүй:', err?.code ?? err?.message ?? err);
    return false;
  }
}

// Хүүхдийн зургийг багшид батлуулахаар илгээнэ.
export async function submitClassDrawing(teacherUid, drawing) {
  if (!db || !teacherUid) return false;
  const image = String(drawing?.image ?? '');
  const childName = String(drawing?.childName ?? '').trim().slice(0, 16);
  if (!childName || !image.startsWith('data:image/') || image.length > 900000) return false;
  try {
    await push(ref(db, `misheel/classes/${teacherUid}/drawings`), {
      childName,
      name: String(drawing?.name ?? '').slice(0, 16),
      image,
      status: 'pending',
      at: new Date().toISOString(),
    });
    return true;
  } catch (err) {
    console.warn('Зургийг багшид илгээж чадсангүй:', err?.code ?? err?.message ?? err);
    return false;
  }
}

// Багш/эцэг эхийн акаунтын профайл.
export async function saveAccount(uid, { name, role, email }) {
  if (!db || !uid) return false;
  try {
    await set(ref(db, `misheel/users/${uid}/profile`), {
      name,
      role,
      email,
      at: new Date().toISOString(),
    });
    return true;
  } catch (err) {
    console.warn('Профайлыг хадгалсангүй:', err?.code ?? err?.message ?? err);
    return false;
  }
}
