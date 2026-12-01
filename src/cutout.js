// Цаасан зураг → цэвэр cutout (ил тод PNG).
//
// Гол зарчим: ЗӨВХӨН цаасны дэвсгэрийг хасна. Дүрсийн дотор тал (нүд, хамар,
// ам, сахал, сорви, цэцэглэлт, цайвар шар гэдэс, ягаан хацар) хэзээ ч дахин
// будагдахгүй — пикселийн RGB нь эх хувь хэвээр, зөвхөн alpha өөрчлөгдөнө.
//
// Дамжуулалт:
//   1. Цаасны өнгийг зургийн ирмэгийн цагиргаас медианаар тооцно.
//   2. «Бэх» (харанхуй шугам + өнгөт будаг) маск гаргана.
//   3. Бэхийг бага зэрэг зузаатгаж (2px хүртэл) шугамын цоорхойг хаана.
//   4. Ирмэгээс холбогдсон (reachable) бүс = дэвсгэр. Үлдсэн бүхэн = дүрс.
//      Ингэснээр хаалттай доторх цайвар өнгө автоматаар хамгаалагдана.
//   5. Ирмэгийн alpha-г зөөлрүүлж, цаасны цагаан хүрээ (halo)-г хасна.
//   6. Чанарын шалгалт: хоосон / хэт жижиг / зөвхөн шугам / цайвар болсон
//      бол cutout-ыг хаяж, зургийг зөөлөн хүрээтэй «framed» хувилбар болгоно.

export const MAX_SIDE = 512;
const PREVIEW_SIDE = 760;

/* ---------------- Унших, хуулах ---------------- */

export function loadImageFromFile(file) {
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

export function drawScaled(img, maxSide) {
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

/* ---------------- Маск ---------------- */

// Гэрлийн жигд бус байдлыг тэгшитгэхэд зориулсан орон нутгийн дундаж гэрэлтэл.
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

function median(values) {
  if (!values.length) return 0;
  const sorted = values.slice().sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

// Цаасны өнгө: ирмэгийн цагираг дахь пикселийн медиан (сүүдэр, өнцгийг үл харгалзана).
function paperColor(data, width, height) {
  const ring = Math.max(2, Math.round(Math.min(width, height) * 0.02));
  const reds = [];
  const greens = [];
  const blues = [];
  const lums = [];
  const take = (x, y) => {
    const o = (y * width + x) * 4;
    reds.push(data[o]);
    greens.push(data[o + 1]);
    blues.push(data[o + 2]);
    lums.push(0.299 * data[o] + 0.587 * data[o + 1] + 0.114 * data[o + 2]);
  };
  for (let x = 0; x < width; x += 1) {
    for (let d = 0; d < ring; d += 1) {
      take(x, d);
      take(x, height - 1 - d);
    }
  }
  for (let y = 0; y < height; y += 1) {
    for (let d = 0; d < ring; d += 1) {
      take(d, y);
      take(width - 1 - d, y);
    }
  }
  return {
    r: median(reds),
    g: median(greens),
    b: median(blues),
    lum: median(lums),
  };
}

// Бэх: орон нутгийн дундажаас мэдэгдэхүйц харанхуй эсвэл өнгөт будаг.
function inkMask(lum, mean, chroma, chromaCut, total) {
  const ink = new Uint8Array(total);
  for (let i = 0; i < total; i += 1) {
    const darker = lum[i] < mean[i] - 9;
    const colored = chroma[i] >= chromaCut;
    ink[i] = darker || colored ? 1 : 0;
  }
  return ink;
}

// Маскийг radius хүртэл тэлнэ (BFS зай) — шугамын жижиг цоорхойг хаана.
function dilateMask(mask, width, height, radius) {
  const total = width * height;
  if (radius <= 0) return mask.slice();
  const dist = new Int16Array(total).fill(-1);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;
  for (let i = 0; i < total; i += 1) {
    if (!mask[i]) continue;
    dist[i] = 0;
    queue[tail] = i;
    tail += 1;
  }
  while (head < tail) {
    const idx = queue[head];
    head += 1;
    const d = dist[idx];
    if (d >= radius) continue;
    const x = idx % width;
    const y = (idx / width) | 0;
    const next = d + 1;
    if (x > 0 && dist[idx - 1] === -1) {
      dist[idx - 1] = next;
      queue[tail] = idx - 1;
      tail += 1;
    }
    if (x < width - 1 && dist[idx + 1] === -1) {
      dist[idx + 1] = next;
      queue[tail] = idx + 1;
      tail += 1;
    }
    if (y > 0 && dist[idx - width] === -1) {
      dist[idx - width] = next;
      queue[tail] = idx - width;
      tail += 1;
    }
    if (y < height - 1 && dist[idx + width] === -1) {
      dist[idx + width] = next;
      queue[tail] = idx + width;
      tail += 1;
    }
  }
  const out = new Uint8Array(total);
  for (let i = 0; i < total; i += 1) out[i] = dist[i] >= 0 ? 1 : 0;
  return out;
}

// Ирмэгээс саадгүйгээр хүрэх бүс = цаасан дэвсгэр.
function reachableFromBorder(barrier, width, height) {
  const total = width * height;
  const seen = new Uint8Array(total);
  const stack = new Int32Array(total);
  let top = 0;
  const push = (idx) => {
    if (barrier[idx] || seen[idx]) return;
    seen[idx] = 1;
    stack[top] = idx;
    top += 1;
  };
  for (let x = 0; x < width; x += 1) {
    push(x);
    push((height - 1) * width + x);
  }
  for (let y = 0; y < height; y += 1) {
    push(y * width);
    push(y * width + width - 1);
  }
  while (top > 0) {
    top -= 1;
    const idx = stack[top];
    const x = idx % width;
    const y = (idx / width) | 0;
    if (x > 0) push(idx - 1);
    if (x < width - 1) push(idx + 1);
    if (y > 0) push(idx - width);
    if (y < height - 1) push(idx + width);
  }
  return seen;
}

// Гол дүрсээс хол, жижиг толбо (цаасны атираа, толбо) хасна.
function keepMainObjects(mask, width, height) {
  const total = width * height;
  const seen = new Uint8Array(total);
  const stack = new Int32Array(total);
  const groups = [];
  for (let start = 0; start < total; start += 1) {
    if (!mask[start] || seen[start]) continue;
    const members = [];
    let minX = width;
    let maxX = 0;
    let minY = height;
    let maxY = 0;
    let top = 0;
    seen[start] = 1;
    stack[top] = start;
    top += 1;
    while (top > 0) {
      top -= 1;
      const idx = stack[top];
      members.push(idx);
      const x = idx % width;
      const y = (idx / width) | 0;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      const add = (n) => {
        if (mask[n] && !seen[n]) {
          seen[n] = 1;
          stack[top] = n;
          top += 1;
        }
      };
      if (x > 0) add(idx - 1);
      if (x < width - 1) add(idx + 1);
      if (y > 0) add(idx - width);
      if (y < height - 1) add(idx + width);
    }
    groups.push({ members, area: members.length, minX, maxX, minY, maxY });
  }

  const out = new Uint8Array(total);
  if (!groups.length) return out;
  let main = groups[0];
  for (const group of groups) if (group.area > main.area) main = group;

  // Үндсэн дүрсийн ойролцоо, хангалттай том хэсгүүдийг л үлдээнэ.
  const reach = Math.max(6, Math.round(Math.min(width, height) * 0.06));
  const minArea = Math.max(24, Math.round(main.area * 0.02));
  for (const group of groups) {
    if (group === main) {
      for (const idx of group.members) out[idx] = 1;
      continue;
    }
    if (group.area < minArea) continue;
    const near =
      group.minX <= main.maxX + reach &&
      group.maxX >= main.minX - reach &&
      group.minY <= main.maxY + reach &&
      group.maxY >= main.minY - reach;
    if (!near) continue;
    for (const idx of group.members) out[idx] = 1;
  }
  return out;
}

function colorDistance(data, offset, paper) {
  const dr = data[offset] - paper.r;
  const dg = data[offset + 1] - paper.g;
  const db = data[offset + 2] - paper.b;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

// Маск дээрх статистик — чанарын шалгалт ба UI-д.
function maskStats(mask, width, height, data, chroma) {
  const total = width * height;
  let count = 0;
  let boundary = 0;
  let minX = width;
  let maxX = -1;
  let minY = height;
  let maxY = -1;
  let chromaSum = 0;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const idx = y * width + x;
      if (!mask[idx]) continue;
      count += 1;
      chromaSum += chroma[idx];
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      const open =
        x === 0 ||
        y === 0 ||
        x === width - 1 ||
        y === height - 1 ||
        !mask[idx - 1] ||
        !mask[idx + 1] ||
        !mask[idx - width] ||
        !mask[idx + width];
      if (open) boundary += 1;
    }
  }

  if (!count) {
    return { ratio: 0, bbox: null, boundaryShare: 1, chromaMean: 0, touching: 4, count: 0 };
  }

  const touchesTop = minY <= 0;
  const touchesBottom = maxY >= height - 1;
  const touchesLeft = minX <= 0;
  const touchesRight = maxX >= width - 1;

  return {
    count,
    ratio: count / total,
    bbox: { minX, maxX, minY, maxY, width: maxX - minX + 1, height: maxY - minY + 1 },
    boundaryShare: boundary / count,
    chromaMean: chromaSum / count,
    touching: [touchesTop, touchesBottom, touchesLeft, touchesRight].filter(Boolean).length,
  };
}

/* ---------------- Alpha буулгах ---------------- */

function paintAlpha(ctx, mask, width, height, data, paper) {
  const total = width * height;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const idx = y * width + x;
      const o = idx * 4;
      const left = x > 0 ? mask[idx - 1] : 0;
      const right = x < width - 1 ? mask[idx + 1] : 0;
      const up = y > 0 ? mask[idx - width] : 0;
      const down = y < height - 1 ? mask[idx + width] : 0;
      const neighbourCount = left + right + up + down;

      if (mask[idx]) {
        if (neighbourCount === 4) {
          data[o + 3] = 255;
          continue;
        }
        // Ирмэг дээр цаасны өнгөтэй бараг ижил пиксел = цаасны хүрээ (halo).
        if (colorDistance(data, o, paper) < 30) {
          data[o + 3] = 0;
        } else {
          data[o + 3] = 236;
        }
        continue;
      }

      // Гадна талд үлдсэн, цаас биш (өнгөт/харанхуй) пиксел бол шугамын
      // антиалиас — бага зэрэг тунгалагаар үлдээвэл ирмэг цэвэрхэн болно.
      if (neighbourCount && colorDistance(data, o, paper) > 42) {
        data[o + 3] = 120;
      } else {
        data[o + 3] = 0;
      }
    }
  }
  ctx.putImageData(new ImageData(data, width, height), 0, 0);
}

/* ---------------- Fallback: зөөлөн хүрээтэй зураг ---------------- */

function framedFallback(sourceCanvas, stats) {
  const box = stats.bbox;
  const pad = Math.round(Math.max(sourceCanvas.width, sourceCanvas.height) * 0.05);
  const content =
    box && box.width > 4 && box.height > 4
      ? {
          x: Math.max(0, box.minX - pad),
          y: Math.max(0, box.minY - pad),
          width: Math.min(sourceCanvas.width, box.width + pad * 2),
          height: Math.min(sourceCanvas.height, box.height + pad * 2),
        }
      : { x: 0, y: 0, width: sourceCanvas.width, height: sourceCanvas.height };

  const margin = Math.round(Math.max(content.width, content.height) * 0.07);
  const canvas = document.createElement('canvas');
  canvas.width = content.width + margin * 2;
  canvas.height = content.height + margin * 2;
  const ctx = canvas.getContext('2d');

  const radius = Math.round(Math.min(canvas.width, canvas.height) * 0.14);
  ctx.save();
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(margin * 0.55, margin * 0.55, canvas.width - margin * 1.1, canvas.height - margin * 1.1, radius);
  } else {
    ctx.rect(margin * 0.55, margin * 0.55, canvas.width - margin * 1.1, canvas.height - margin * 1.1);
  }
  ctx.clip();
  ctx.drawImage(
    sourceCanvas,
    content.x,
    content.y,
    content.width,
    content.height,
    margin,
    margin,
    content.width,
    content.height,
  );
  ctx.restore();

  // Зөөлөн цагаан хүрээ — «цаасан карт» мэт харагдана.
  ctx.strokeStyle = 'rgba(255, 253, 247, 0.96)';
  ctx.lineWidth = Math.max(4, Math.round(margin * 0.5));
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(margin * 0.55, margin * 0.55, canvas.width - margin * 1.1, canvas.height - margin * 1.1, radius);
  } else {
    ctx.rect(margin * 0.55, margin * 0.55, canvas.width - margin * 1.1, canvas.height - margin * 1.1);
  }
  ctx.stroke();

  return canvas;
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

/* ---------------- Шалгалт ---------------- */

// Cutout итгэлтэй эсэх. Алдаа гарвал framed fallback ашиглана.
export function validateCutout(stats, sourceChromaMean) {
  if (!stats.bbox || stats.count === 0) return 'empty';
  if (stats.ratio < 0.012) return 'empty';
  if (stats.ratio > 0.94) return 'full';
  if (stats.bbox.width < stats.bbox.height * 0.16 || stats.bbox.height < stats.bbox.width * 0.16) {
    return 'distorted';
  }
  if (stats.touching >= 3) return 'clippedEdges';
  // Зөвхөн шугам үлдсэн (дотор нь хоосон болсон) бол.
  if (stats.boundaryShare > 0.92) return 'linesOnly';
  // Өнгөтэй зураг цайвар болсон бол (white silhouette).
  if (sourceChromaMean > 18 && stats.chromaMean < sourceChromaMean * 0.45) return 'washedOut';
  return null;
}

/* ---------------- Гол API ---------------- */

export function prepareArtwork(img) {
  const preview = drawScaled(img, PREVIEW_SIDE);
  const original = preview.canvas.toDataURL('image/jpeg', 0.86);

  const cut = drawScaled(img, MAX_SIDE);
  const { ctx, width, height } = cut;
  const total = width * height;
  const image = ctx.getImageData(0, 0, width, height);
  const data = image.data;

  const lum = new Float32Array(total);
  const chroma = new Uint8Array(total);
  let sourceChromaSum = 0;
  for (let i = 0; i < total; i += 1) {
    const o = i * 4;
    const r = data[o];
    const g = data[o + 1];
    const b = data[o + 2];
    lum[i] = 0.299 * r + 0.587 * g + 0.114 * b;
    chroma[i] = Math.max(r, g, b) - Math.min(r, g, b);
    sourceChromaSum += chroma[i];
  }
  const sourceChromaMean = sourceChromaSum / total;

  const mean = localMeanLum(lum, width, height, Math.max(4, Math.round(Math.min(width, height) * 0.012)));

  const chromaSorted = Array.from(chroma).sort((a, b) => a - b);
  const chromaP75 = chromaSorted[Math.floor(chromaSorted.length * 0.75)] || 40;
  const chromaCut = Math.min(100, Math.max(40, chromaP75 + 10));

  const paper = paperColor(data, width, height);
  const ink = inkMask(lum, mean, chroma, chromaCut, total);
  const sealed = dilateMask(ink, width, height, Math.max(1, Math.round(Math.min(width, height) * 0.004)));

  // Ирмэгээс хүрэх бүс = цаас. Үлдсэн нь дүрс — доторх өнгө бүгд хэвээр.
  const background = reachableFromBorder(sealed, width, height);
  const foreground = new Uint8Array(total);
  for (let i = 0; i < total; i += 1) foreground[i] = background[i] ? 0 : 1;

  const kept = keepMainObjects(foreground, width, height);
  const stats = maskStats(kept, width, height, data, chroma);
  const failure = validateCutout(stats, sourceChromaMean);

  if (failure) {
    console.warn('Cutout итгэлтэй бус:', failure, stats);
    const framed = framedFallback(cut.canvas, stats);
    return {
      original,
      cutout: framed.toDataURL('image/png'),
      mode: 'framed',
      reason: failure,
      stats,
      width: framed.width,
      height: framed.height,
    };
  }

  paintAlpha(ctx, kept, width, height, data, paper);
  const trimmed = trimTransparent(cut.canvas) || cut.canvas;

  return {
    original,
    cutout: trimmed.toDataURL('image/png'),
    mode: 'cutout',
    reason: '',
    stats,
    width: trimmed.width,
    height: trimmed.height,
  };
}
