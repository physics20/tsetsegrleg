// Дасгалын зургийг контентоор нь нэг л удаа хадгална:
//   `asset:<hash>` ref бичлэгт, бодит зураг IndexedDB (локал) ба
//   `assignments` доторх `kind:'asset'` бичлэг (үүл) дээр нэг хуулбар.
// Ижил зураг (жишээ нь «Хуулах») хоёр дахин зай эзлэхгүй.

import { readStoredExercises, writeStoredExercises } from './exercises.js';

const DB_NAME = 'misheel-assets-v1';
const STORE = 'assets';
export const ASSET_PREFIX = 'asset:';

export function isAssetRef(value) {
  return typeof value === 'string' && value.startsWith(ASSET_PREFIX);
}

export function assetRef(id) {
  return `${ASSET_PREFIX}${id}`;
}

// 64-битийн богино hash — ижил зургийн ref ижил болно.
export async function hashImage(src) {
  const text = String(src || '');
  try {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return [...new Uint8Array(digest)]
      .slice(0, 8)
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('');
  } catch {
    let hash = 0x811c9dc5;
    for (let i = 0; i < text.length; i += 1) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 0x01000193);
    }
    return (hash >>> 0).toString(16).padStart(8, '0');
  }
}

function eachImageSrc(exercise, visit) {
  const rounds = Array.isArray(exercise?.rounds) ? exercise.rounds : [];
  rounds.forEach((round) => {
    if (round?.imageSrc) visit(round.imageSrc, (value) => (round.imageSrc = value));
    (Array.isArray(round?.options) ? round.options : []).forEach((option) => {
      if (option?.imageSrc) visit(option.imageSrc, (value) => (option.imageSrc = value));
    });
    (Array.isArray(round?.pairs) ? round.pairs : []).forEach((pair) => {
      ['left', 'right'].forEach((side) => {
        const option = pair?.[side];
        if (option?.imageSrc) visit(option.imageSrc, (value) => (option.imageSrc = value));
      });
    });
  });
}

// Дасгалыг ref болгож хувиргана; шинэ (өмнө харж байгаагүй) зургуудыг буцаана.
export async function packExercise(exercise) {
  const clone = JSON.parse(JSON.stringify(exercise ?? {}));
  const assets = new Map();
  const pending = [];
  eachImageSrc(clone, (src, apply) => {
    if (isAssetRef(src) || !String(src).startsWith('data:')) return;
    pending.push(
      (async () => {
        const id = `a${await hashImage(src)}`;
        if (!assets.has(id)) {
          assets.set(id, { kind: 'asset', id, src, at: new Date().toISOString() });
        }
        apply(assetRef(id));
      })(),
    );
  });
  await Promise.all(pending);
  return { exercise: clone, assets: [...assets.values()] };
}

// Үүлэнээс ирсэн `kind:'asset'` бичлэгүүдийг id → data URL болгоно.
export function cloudAssets(list) {
  const map = new Map();
  (Array.isArray(list) ? list : []).forEach((item) => {
    if (item?.kind === 'asset' && item.id && item.src) map.set(item.id, item.src);
  });
  return map;
}

// ref-уудыг бодит зургаар солино (олдохгүй бол ref хэвээр — апп унахгүй).
export function hydrateExercise(exercise, assets) {
  const clone = JSON.parse(JSON.stringify(exercise ?? {}));
  const resolve = (src) => {
    if (!isAssetRef(src)) return src;
    return assets?.get(src.slice(ASSET_PREFIX.length)) || src;
  };
  eachImageSrc(clone, (src, apply) => apply(resolve(src)));
  return clone;
}

export function assetIdsOf(exercise) {
  const ids = new Set();
  eachImageSrc(exercise, (src) => {
    if (isAssetRef(src)) ids.add(src.slice(ASSET_PREFIX.length));
  });
  return [...ids];
}

// Устгасан дасгалын asset-уудаас үлдсэн дасгалд хэрэглэгдэхгүйг л буцаана.
// Хуваалцсан зургийг хэзээ ч устгахгүй.
export function unusedAssetIds(deletedIds, remainingExercises) {
  const used = new Set(
    (Array.isArray(remainingExercises) ? remainingExercises : []).flatMap(assetIdsOf),
  );
  const unique = new Set(
    (Array.isArray(deletedIds) ? deletedIds : []).filter(
      (id) => typeof id === 'string' && id,
    ),
  );
  return [...unique].filter((id) => !used.has(id));
}

/* ---------------- IndexedDB (локал) ---------------- */

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB байхгүй'));
      return;
    }
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) {
        request.result.createObjectStore(STORE, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function putLocalAssets(assets) {
  const list = [...(assets || [])];
  if (!list.length) return true;
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      const store = tx.objectStore(STORE);
      list.forEach((asset) => store.put({ id: asset.id, src: asset.src }));
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return true;
  } catch {
    return false;
  }
}

export async function getLocalAssets(ids) {
  const wanted = [...new Set(ids || [])];
  const result = new Map();
  if (!wanted.length) return result;
  try {
    const db = await openDb();
    await Promise.all(
      wanted.map(
        (id) =>
          new Promise((resolve) => {
            const request = db.transaction(STORE, 'readonly').objectStore(STORE).get(id);
            request.onsuccess = () => {
              if (request.result?.src) result.set(id, request.result.src);
              resolve();
            };
            request.onerror = () => resolve();
          }),
      ),
    );
    db.close();
  } catch {
    /* IndexedDB хаалттай — дуудагч fallback хийнэ */
  }
  return result;
}

export async function hydrateLocalExercise(exercise) {
  const ids = assetIdsOf(exercise);
  if (!ids.length) return exercise;
  const assets = await getLocalAssets(ids);
  return hydrateExercise(exercise, assets);
}

export async function removeLocalAssets(ids) {
  const list = [...new Set(ids || [])];
  if (!list.length) return true;
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      const store = tx.objectStore(STORE);
      list.forEach((id) => store.delete(id));
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return true;
  } catch {
    return false;
  }
}

export async function hydrateLocalExercises(list) {
  return Promise.all((Array.isArray(list) ? list : []).map(hydrateLocalExercise));
}

// Локал хадгалалт: зургийг IndexedDB-д нэг удаа, localStorage-д зөвхөн ref.
// IndexedDB ажиллахгүй бол хуучин загвараар (бүтэн data URL) бичнэ.
export async function saveLocalExercises(uid, list) {
  const items = Array.isArray(list) ? list : [];
  const assets = new Map();
  const packed = [];
  for (const item of items) {
    const result = await packExercise(item);
    packed.push(result.exercise);
    result.assets.forEach((asset) => assets.set(asset.id, asset));
  }
  const stored = await putLocalAssets(assets.values());
  if (stored) return writeStoredExercises(uid, packed);
  return writeStoredExercises(uid, items);
}

// Локал сангаас жагсаалтыг уншиж, ref-уудыг IndexedDB-ээс сэргээнэ.
export async function loadLocalExercises(uid) {
  return hydrateLocalExercises(readStoredExercises(uid));
}
