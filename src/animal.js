// «Амьтнаа амилуул» — цаасан зураг → дэвсгэр арилгах → 2D амьдруулах.
// Зургийг Gemini (сервер талын proxy) танина; хөдөлгөөн нь CSS 2D (Арга А).

import QRCode from 'qrcode';
import { sfx, speak, stopSpeech } from './audio.js';
import { loadCreatures, saveCreature, submitClassDrawing } from './firebase.js';
import { readClassContext } from './classlink.js';
import './animal.css';

const GALLERY_KEY = 'misheel-creatures-v1';
const MAX_CREATURES = 9;
const MAX_SIDE = 512;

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

function loadImageFromFile(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('image load failed'));
    };
    img.src = url;
  });
}

function drawScaled(img, maxSide) {
  const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, width, height);
  return { canvas, ctx, width, height };
}

// Гэрэлтүүлгийн ялгааг тэгшлэхийн тулд гэрэлтлийн орон нутгийн дундажийг бодно.
function localMeanLum(lum, width, height, radius) {
  const stride = width + 1;
  const integral = new Float64Array(stride * (height + 1));
  for (let y = 0; y < height; y += 1) {
    let row = 0;
    for (let x = 0; x < width; x += 1) {
      row += lum[y * width + x];
      integral[(y + 1) * stride + x + 1] = integral[y * stride + x + 1] + row;
    }
  }

  const out = new Float32Array(width * height);
  for (let y = 0; y < height; y += 1) {
    const y0 = Math.max(0, y - radius);
    const y1 = Math.min(height, y + radius + 1);
    for (let x = 0; x < width; x += 1) {
      const x0 = Math.max(0, x - radius);
      const x1 = Math.min(width, x + radius + 1);
      const sum =
        integral[y1 * stride + x1] -
        integral[y0 * stride + x1] -
        integral[y1 * stride + x0] +
        integral[y0 * stride + x0];
      out[y * width + x] = sum / ((y1 - y0) * (x1 - x0));
    }
  }
  return out;
}

// Гол бэхээс хол орших салангид зураас, толбыг (цаасны атираа) хасна.
function pruneFarFlecks(mask, width, height, limit) {
  const total = width * height;
  const seen = new Uint8Array(total);
  const queue = [];
  let main = null;
  for (let start = 0; start < total; start += 1) {
    if (!mask[start] || seen[start]) continue;
    const members = [];
    seen[start] = 1;
    queue.push(start);
    while (queue.length) {
      const idx = queue.pop();
      members.push(idx);
      const x = idx % width;
      const y = (idx / width) | 0;
      if (x > 0 && mask[idx - 1] && !seen[idx - 1]) {
        seen[idx - 1] = 1;
        queue.push(idx - 1);
      }
      if (x < width - 1 && mask[idx + 1] && !seen[idx + 1]) {
        seen[idx + 1] = 1;
        queue.push(idx + 1);
      }
      if (y > 0 && mask[idx - width] && !seen[idx - width]) {
        seen[idx - width] = 1;
        queue.push(idx - width);
      }
      if (y < height - 1 && mask[idx + width] && !seen[idx + width]) {
        seen[idx + width] = 1;
        queue.push(idx + width);
      }
    }
    if (!main || members.length > main.length) main = members;
  }
  if (!main || main.length < total * 0.002) return mask;

  const dist = new Int32Array(total).fill(-1);
  queue.length = 0;
  for (const idx of main) {
    dist[idx] = 0;
    queue.push(idx);
  }
  let head = 0;
  while (head < queue.length) {
    const idx = queue[head];
    head += 1;
    const current = dist[idx];
    if (current >= limit) continue;
    const x = idx % width;
    const y = (idx / width) | 0;
    const next = current + 1;
    if (x > 0 && dist[idx - 1] === -1) {
      dist[idx - 1] = next;
      queue.push(idx - 1);
    }
    if (x < width - 1 && dist[idx + 1] === -1) {
      dist[idx + 1] = next;
      queue.push(idx + 1);
    }
    if (y > 0 && dist[idx - width] === -1) {
      dist[idx - width] = next;
      queue.push(idx - width);
    }
    if (y < height - 1 && dist[idx + width] === -1) {
      dist[idx + width] = next;
      queue.push(idx + width);
    }
  }

  const out = new Uint8Array(total);
  for (let i = 0; i < total; i += 1) {
    if (mask[i] && dist[i] >= 0 && dist[i] <= limit) out[i] = 1;
  }
  return out;
}

// Бодит гэрэл зургаас цаас, ширээ, сүүдрийг арилгана.
// 1) Орон нутгийн гэрэлтлээс харанхуй шугам, өнгөт будгийг «бэх» гэж танина.
// 2) Зургийн хүрээтэй холбоотой (ширээ, гарын сүүдэр) бэхийг хасна.
// 3) Шугамыг бага зэрэг зузаатгаж, битүү хэсгийг (амьтны бие) цагаанаар бөглөнө.
function removePaper(ctx, width, height) {
  const image = ctx.getImageData(0, 0, width, height);
  const data = image.data;
  const total = width * height;
  const lum = new Float32Array(total);
  const chroma = new Uint8Array(total);

  for (let i = 0; i < total; i += 1) {
    const o = i * 4;
    const r = data[o];
    const g = data[o + 1];
    const b = data[o + 2];
    lum[i] = 0.299 * r + 0.587 * g + 0.114 * b;
    chroma[i] = Math.max(r, g, b) - Math.min(r, g, b);
  }

  const mean = localMeanLum(
    lum,
    width,
    height,
    Math.max(4, Math.round(Math.min(width, height) * 0.012)),
  );

  // Цаасны өнгө нь гэрлийн хамаарлаар шаргал болдог тул өнгөний босгыг
  // зургийн өөрийнх нь өнгөний тархалтаас тооцно.
  const chromaSorted = Array.from(chroma).sort((a, b) => a - b);
  const chromaP75 = chromaSorted[Math.floor(chromaSorted.length * 0.75)] || 40;
  const chromaCut = Math.min(100, Math.max(45, chromaP75 + 12));

  // Бэх: орон нутгийн дундажаас мэдэгдэхүйц харанхуй эсвэл өнгөт будаг.
  const ink = new Uint8Array(total);
  for (let i = 0; i < total; i += 1) {
    ink[i] = lum[i] < mean[i] - 10 || chroma[i] >= chromaCut ? 1 : 0;
  }

  const stack = [];
  const seen = new Uint8Array(total);
  let keepInk = new Uint8Array(total);
  const minArea = Math.max(24, Math.round(total * 0.0004));

  // Зургийн ирмэгт хүрсэн бэх нь ширээ/сүүдэр — үлдээхгүй.
  for (let start = 0; start < total; start += 1) {
    if (!ink[start] || seen[start]) continue;
    let area = 0;
    let touchesEdge = false;
    let sumContrast = 0;
    const members = [];
    seen[start] = 1;
    stack.push(start);
    while (stack.length) {
      const idx = stack.pop();
      members.push(idx);
      area += 1;
      sumContrast += mean[idx] - lum[idx];
      const x = idx % width;
      const y = (idx / width) | 0;
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) touchesEdge = true;
      if (x > 0 && ink[idx - 1] && !seen[idx - 1]) {
        seen[idx - 1] = 1;
        stack.push(idx - 1);
      }
      if (x < width - 1 && ink[idx + 1] && !seen[idx + 1]) {
        seen[idx + 1] = 1;
        stack.push(idx + 1);
      }
      if (y > 0 && ink[idx - width] && !seen[idx - width]) {
        seen[idx - width] = 1;
        stack.push(idx - width);
      }
      if (y < height - 1 && ink[idx + width] && !seen[idx + width]) {
        seen[idx + width] = 1;
        stack.push(idx + width);
      }
    }
    // Цагаан-шаргал цаас (орон нутгийн дундажаас бараг харанхуй биш) бэх биш.
    const contrast = area ? sumContrast / area : 0;
    if (!touchesEdge && area >= minArea && contrast >= 7) {
      for (const idx of members) keepInk[idx] = 1;
    }
  }

  // Зургийн гол дүрсээс хол байгаа цаасны атираа, толбыг арилгана.
  keepInk = pruneFarFlecks(keepInk, width, height, Math.max(10, Math.round(Math.min(width, height) * 0.08)));

  // Биеийн цагаан хэсгийг бөглөх: шугамыг зузаатгаад, гаднаас хүрэхгүй хэсгийг олно.
  const radius = Math.max(8, Math.round(Math.min(width, height) * 0.07));
  let grown = keepInk.slice();
  for (let pass = 0; pass < radius; pass += 1) {
    const prev = grown;
    grown = grown.slice();
    for (let y = 1; y < height - 1; y += 1) {
      for (let x = 1; x < width - 1; x += 1) {
        const idx = y * width + x;
        if (grown[idx]) continue;
        if (
          prev[idx - 1] ||
          prev[idx + 1] ||
          prev[idx - width] ||
          prev[idx + width] ||
          prev[idx - width - 1] ||
          prev[idx - width + 1] ||
          prev[idx + width - 1] ||
          prev[idx + width + 1]
        ) {
          grown[idx] = 1;
        }
      }
    }
  }

  const outside = new Uint8Array(total);
  stack.length = 0;
  const pushOut = (idx) => {
    if (grown[idx] || outside[idx]) return;
    outside[idx] = 1;
    stack.push(idx);
  };
  for (let x = 0; x < width; x += 1) {
    pushOut(x);
    pushOut((height - 1) * width + x);
  }
  for (let y = 0; y < height; y += 1) {
    pushOut(y * width);
    pushOut(y * width + width - 1);
  }
  while (stack.length) {
    const idx = stack.pop();
    const x = idx % width;
    const y = (idx / width) | 0;
    if (x > 0) pushOut(idx - 1);
    if (x < width - 1) pushOut(idx + 1);
    if (y > 0) pushOut(idx - width);
    if (y < height - 1) pushOut(idx + width);
  }

  const keep = new Uint8Array(total);
  const fill = new Uint8Array(total);
  let kept = 0;
  for (let i = 0; i < total; i += 1) {
    const isFill = !keepInk[i] && grown[i] && !outside[i];
    const value = keepInk[i] || isFill ? 1 : 0;
    keep[i] = value;
    fill[i] = isFill ? 1 : 0;
    kept += value;
  }

  // Шугамыг хааж (dilate → erode) гаргасан «битүү» хэлбэр: шугамын жижиг
  // цоорхойг хааж, зузаан цагаан бүс үүсгэхгүй. Үүгээр цаасан зах руу
  // тэлсэн бөглөлтийг (дүрсийг ороосон цагаан «хүрээ») хасна.
  const distBg = new Int32Array(total).fill(-1);
  stack.length = 0;
  for (let i = 0; i < total; i += 1) {
    if (!grown[i]) {
      distBg[i] = 0;
      stack.push(i);
    }
  }
  let qhead = 0;
  while (qhead < stack.length) {
    const idx = stack[qhead];
    qhead += 1;
    const current = distBg[idx];
    const x = idx % width;
    const y = (idx / width) | 0;
    const next = current + 1;
    if (x > 0 && distBg[idx - 1] === -1) {
      distBg[idx - 1] = next;
      stack.push(idx - 1);
    }
    if (x < width - 1 && distBg[idx + 1] === -1) {
      distBg[idx + 1] = next;
      stack.push(idx + 1);
    }
    if (y > 0 && distBg[idx - width] === -1) {
      distBg[idx - width] = next;
      stack.push(idx - width);
    }
    if (y < height - 1 && distBg[idx + width] === -1) {
      distBg[idx + width] = next;
      stack.push(idx + width);
    }
  }
  const sealedInk = new Uint8Array(total);
  for (let i = 0; i < total; i += 1) {
    if (grown[i] && (distBg[i] === -1 || distBg[i] > radius)) sealedInk[i] = 1;
  }

  const outsideInk = new Uint8Array(total);
  stack.length = 0;
  const pushInkOut = (idx) => {
    if (sealedInk[idx] || outsideInk[idx]) return;
    outsideInk[idx] = 1;
    stack.push(idx);
  };
  for (let x = 0; x < width; x += 1) {
    pushInkOut(x);
    pushInkOut((height - 1) * width + x);
  }
  for (let y = 0; y < height; y += 1) {
    pushInkOut(y * width);
    pushInkOut(y * width + width - 1);
  }
  while (stack.length) {
    const idx = stack.pop();
    const x = idx % width;
    const y = (idx / width) | 0;
    if (x > 0) pushInkOut(idx - 1);
    if (x < width - 1) pushInkOut(idx + 1);
    if (y > 0) pushInkOut(idx - width);
    if (y < height - 1) pushInkOut(idx + width);
  }
  for (let i = 0; i < total; i += 1) {
    if (!fill[i] || !outsideInk[i]) continue;
    keep[i] = 0;
    fill[i] = 0;
    kept -= 1;
  }

  // Бэх огт олдсонгүй бол зургийг бүтнээр нь үлдээнэ (хоосон болгохоос дээр).
  let untouched = false;
  if (kept < total * 0.002) {
    untouched = true;
    for (let i = 0; i < total; i += 1) keep[i] = 1;
  }

  // Хамгийн том дүрсийг л үлдээж, цаасны атираа/толбо зэрэг салангид
  // жижиг хэсгүүдийг хасна.
  if (!untouched) {
    const seen2 = new Uint8Array(total);
    const groups = [];
    for (let start = 0; start < total; start += 1) {
      if (!keep[start] || seen2[start]) continue;
      const members = [];
      seen2[start] = 1;
      stack.push(start);
      while (stack.length) {
        const idx = stack.pop();
        members.push(idx);
        const x = idx % width;
        const y = (idx / width) | 0;
        if (x > 0 && keep[idx - 1] && !seen2[idx - 1]) {
          seen2[idx - 1] = 1;
          stack.push(idx - 1);
        }
        if (x < width - 1 && keep[idx + 1] && !seen2[idx + 1]) {
          seen2[idx + 1] = 1;
          stack.push(idx + 1);
        }
        if (y > 0 && keep[idx - width] && !seen2[idx - width]) {
          seen2[idx - width] = 1;
          stack.push(idx - width);
        }
        if (y < height - 1 && keep[idx + width] && !seen2[idx + width]) {
          seen2[idx + width] = 1;
          stack.push(idx + width);
        }
      }
      groups.push({ members, area: members.length });
    }

    let main = null;
    for (const group of groups) {
      if (!main || group.area > main.area) main = group;
    }
    if (main && main.area >= total * 0.002) {
      const minGroup = Math.max(30, Math.round(main.area * 0.06));
      // Гол дүрсээс хол зайд байгаа атираа, толбыг хасах зай.
      const limit = Math.max(8, Math.round(Math.min(width, height) * 0.06));

      const dist = new Int16Array(total).fill(-1);
      stack.length = 0;
      for (const idx of main.members) {
        dist[idx] = 0;
        stack.push(idx);
      }
      let head = 0;
      while (head < stack.length) {
        const idx = stack[head];
        head += 1;
        const current = dist[idx];
        if (current >= limit) continue;
        const x = idx % width;
        const y = (idx / width) | 0;
        const next = current + 1;
        if (x > 0 && dist[idx - 1] === -1) {
          dist[idx - 1] = next;
          stack.push(idx - 1);
        }
        if (x < width - 1 && dist[idx + 1] === -1) {
          dist[idx + 1] = next;
          stack.push(idx + 1);
        }
        if (y > 0 && dist[idx - width] === -1) {
          dist[idx - width] = next;
          stack.push(idx - width);
        }
        if (y < height - 1 && dist[idx + width] === -1) {
          dist[idx + width] = next;
          stack.push(idx + width);
        }
      }

      keep.fill(0);
      for (const group of groups) {
        if (group.area < minGroup) continue;
        let near = false;
        for (const idx of group.members) {
          if (dist[idx] >= 0 && dist[idx] <= limit) {
            near = true;
            break;
          }
        }
        if (!near) continue;
        for (const idx of group.members) keep[idx] = 1;
      }
    }
  }

  // Дүрсийн дотор үлдсэн жижиг цоорхойг (биеийн цагаан хэсэг) бөглөнө.
  if (!untouched) {
    const reach = new Uint8Array(total);
    stack.length = 0;
    const pushHole = (idx) => {
      if (keep[idx] || reach[idx]) return;
      reach[idx] = 1;
      stack.push(idx);
    };
    for (let x = 0; x < width; x += 1) {
      pushHole(x);
      pushHole((height - 1) * width + x);
    }
    for (let y = 0; y < height; y += 1) {
      pushHole(y * width);
      pushHole(y * width + width - 1);
    }
    while (stack.length) {
      const idx = stack.pop();
      const x = idx % width;
      const y = (idx / width) | 0;
      if (x > 0) pushHole(idx - 1);
      if (x < width - 1) pushHole(idx + 1);
      if (y > 0) pushHole(idx - width);
      if (y < height - 1) pushHole(idx + width);
    }
    for (let i = 0; i < total; i += 1) {
      if (keep[i] || reach[i]) continue;
      keep[i] = 1;
      fill[i] = 1;
    }
  }

  // Өнгөт будгийн дунд үлдсэн жижиг цагаан цоорхойг эргэн тойрны будгийн
  // өнгөөр бөглөнө — ингэснээр өнгөтэй зурагт цагаан толбо гарахгүй.
  const recolor = new Uint8Array(total);
  const recolors = new Uint8Array(total * 3);
  if (!untouched) {
    const fillSeen = new Uint8Array(total);
    const smallLimit = Math.max(120, Math.round(total * 0.004));
    for (let start = 0; start < total; start += 1) {
      if (!keep[start] || !fill[start] || fillSeen[start]) continue;
      const members = [];
      fillSeen[start] = 1;
      stack.push(start);
      while (stack.length) {
        const idx = stack.pop();
        members.push(idx);
        const x = idx % width;
        const y = (idx / width) | 0;
        if (x > 0 && keep[idx - 1] && fill[idx - 1] && !fillSeen[idx - 1]) {
          fillSeen[idx - 1] = 1;
          stack.push(idx - 1);
        }
        if (x < width - 1 && keep[idx + 1] && fill[idx + 1] && !fillSeen[idx + 1]) {
          fillSeen[idx + 1] = 1;
          stack.push(idx + 1);
        }
        if (y > 0 && keep[idx - width] && fill[idx - width] && !fillSeen[idx - width]) {
          fillSeen[idx - width] = 1;
          stack.push(idx - width);
        }
        if (y < height - 1 && keep[idx + width] && fill[idx + width] && !fillSeen[idx + width]) {
          fillSeen[idx + width] = 1;
          stack.push(idx + width);
        }
      }
      // Зөвхөн жижиг цоорхойг буддаг; том цагаан хэсэг (хэвлий, хөл) цагаан хэвээр.
      if (members.length > smallLimit) continue;
      // Бүх талаараа шугамаар хүрээлэгдсэн цоорхой л будгийн өнгөтэй болно;
      // гадагш нээлттэй «бөглөлтийн бүс»-ийг будахгүй (цагаан хэвээр).
      let inkEdge = 0;
      let openEdge = 0;
      for (const idx of members) {
        const x = idx % width;
        const y = (idx / width) | 0;
        if (x > 0) {
          if (keepInk[idx - 1]) inkEdge += 1;
          else if (!keep[idx - 1]) openEdge += 1;
        }
        if (x < width - 1) {
          if (keepInk[idx + 1]) inkEdge += 1;
          else if (!keep[idx + 1]) openEdge += 1;
        }
        if (y > 0) {
          if (keepInk[idx - width]) inkEdge += 1;
          else if (!keep[idx - width]) openEdge += 1;
        }
        if (y < height - 1) {
          if (keepInk[idx + width]) inkEdge += 1;
          else if (!keep[idx + width]) openEdge += 1;
        }
      }
      if (openEdge > Math.max(2, inkEdge * 0.05)) continue;
      let wr = 0;
      let wg = 0;
      let wb = 0;
      let wsum = 0;
      let samples = 0;
      for (const idx of members) {
        const x = idx % width;
        const y = (idx / width) | 0;
        for (let dy = -2; dy <= 2; dy += 1) {
          const ny = y + dy;
          if (ny < 0 || ny >= height) continue;
          for (let dx = -2; dx <= 2; dx += 1) {
            const nx = x + dx;
            if (nx < 0 || nx >= width) continue;
            const near = ny * width + nx;
            if (!keepInk[near]) continue;
            const c = chroma[near];
            if (c < 35) continue;
            const o = near * 4;
            wr += data[o] * c;
            wg += data[o + 1] * c;
            wb += data[o + 2] * c;
            wsum += c;
            samples += 1;
          }
        }
      }
      if (samples < 8 || wsum === 0) continue;
      const rr = Math.round(wr / wsum);
      const gg = Math.round(wg / wsum);
      const bb = Math.round(wb / wsum);
      for (const idx of members) {
        recolor[idx] = 1;
        recolors[idx * 3] = rr;
        recolors[idx * 3 + 1] = gg;
        recolors[idx * 3 + 2] = bb;
      }
    }
  }

  for (let i = 0; i < total; i += 1) {
    if (!keep[i]) {
      data[i * 4 + 3] = 0;
      continue;
    }
    if (untouched || !fill[i]) continue;
    // Өнгөт будгийн доторх жижиг цоорхойг будгийн өнгөөр, бусад биеийг
    // цэвэр цагаанаар бөглөнө. Ингэснээр өнгөтэй зурагт цагаан толбо гарахгүй.
    if (recolor[i]) {
      data[i * 4] = recolors[i * 3];
      data[i * 4 + 1] = recolors[i * 3 + 1];
      data[i * 4 + 2] = recolors[i * 3 + 2];
    } else {
      data[i * 4] = 255;
      data[i * 4 + 1] = 255;
      data[i * 4 + 2] = 255;
    }
  }

  // Ирмэгийг зөөлрүүлэх: тунгалаг пикселийн хажууд байгаа биет ирмэг.
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const i = (y * width + x) * 4;
      if (data[i + 3] === 0) continue;
      if (
        data[i - 4 + 3] === 0 ||
        data[i + 4 + 3] === 0 ||
        data[i - width * 4 + 3] === 0 ||
        data[i + width * 4 + 3] === 0
      ) {
        data[i + 3] = 190;
      }
    }
  }

  ctx.putImageData(image, 0, 0);
}

function trimTransparent(canvas) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const { width, height } = canvas;
  const data = ctx.getImageData(0, 0, width, height).data;

  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (data[(y * width + x) * 4 + 3] < 12) continue;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }

  if (maxX <= minX || maxY <= minY) return null;

  const pad = Math.round(Math.min(width, height) * 0.04);
  minX = Math.max(0, minX - pad);
  minY = Math.max(0, minY - pad);
  maxX = Math.min(width - 1, maxX + pad);
  maxY = Math.min(height - 1, maxY + pad);

  const out = document.createElement('canvas');
  out.width = maxX - minX + 1;
  out.height = maxY - minY + 1;
  out.getContext('2d').drawImage(canvas, minX, minY, out.width, out.height, 0, 0, out.width, out.height);
  return out;
}

function prepareDrawing(img) {
  const preview = drawScaled(img, 760);
  const original = preview.canvas.toDataURL('image/jpeg', 0.86);

  const cut = drawScaled(img, MAX_SIDE);
  removePaper(cut.ctx, cut.width, cut.height);
  const trimmed = trimTransparent(cut.canvas) || cut.canvas;

  return {
    original,
    cutout: trimmed.toDataURL('image/png'),
    width: trimmed.width,
    height: trimmed.height,
  };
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
      <button class="icon-btn" type="button" data-qr aria-label="QR код">▦</button>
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
        <button class="capture-zone soft" type="button" data-sample ${ui.busy ? 'disabled' : ''}>
          <span class="capture-emoji" aria-hidden="true">🖍</span>
          <strong>Загвараар турших</strong>
          <span>Бэлэн зураг ашиглах</span>
        </button>
      </div>

      <div class="studio-tip">💡 Цаас цайвар, шугам тод байх тусам амьтан илүү цэвэр гарна.</div>

      ${ui.creatures.length ? `<div class="studio-tip">🐾 Та аль хэдийн ${ui.creatures.length} амьтан амилуулсан байна. <button class="link-btn" type="button" data-scene>Үзэх</button></div>` : ''}

      <input type="file" accept="image/*" capture="environment" hidden data-file />
    </div>`;

  const input = app.querySelector('[data-file]');
  const pick = app.querySelector('[data-pick]');
  pick?.addEventListener('click', () => input?.click());
  input?.addEventListener('change', () => {
    const file = input.files?.[0];
    input.value = '';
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
        <p class="lede">Цаасны дэвсгэрийг арилгалаа. Амьтны төрлөө сонгоод нэр өг.</p>
      </div>

      ${steps(1)}

      <div class="review-glance">
        <figure class="glance-card">
          <img src="${ui.original}" alt="Оригинал зураг" />
          <figcaption>Цаасан дээрх зураг</figcaption>
        </figure>
        <span class="glance-arrow" aria-hidden="true">→</span>
        <figure class="glance-card cut">
          <img src="${ui.cutout}" alt="Цэвэрлэсэн амьтан" />
          <figcaption>Цэвэрлэсэн амьтан</figcaption>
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
          <div class="creature" data-kind="${creature.kind || 'other'}"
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
    ui.kind = null;
    ui.name = '';
    ui.gemini = null;
    ui.world = 'meadow';
    ui.busy = '';
    ui.note = 'AI амьтныг таньж байна…';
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
          ui.world = KINDS[data.kind]?.world || 'meadow';
          if (!ui.name.trim()) ui.name = capitalize(data.nameMn) || KINDS[data.kind].label;
        }
        ui.note =
          data.kind && data.kind !== 'other'
            ? `AI таньсан: ${KINDS[data.kind]?.label || data.kind}${data.nameMn ? ` · ${data.nameMn}` : ''}`
            : 'Амьтныг таньж чадсангүй. Доороос өөрөө сонгоно уу.';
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
