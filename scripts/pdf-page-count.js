// PDF-ийн хуудасны тоог объект stream-үүдийг задалж тоолно (гадаад сан хэрэггүй).
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';

export function countPdfPages(file) {
  const buf = readFileSync(file);
  const raw = buf.toString('latin1');

  let pages = 0;
  const re = /stream\r?\n/g;
  let m;
  while ((m = re.exec(raw))) {
    const start = m.index + m[0].length;
    const end = raw.indexOf('endstream', start);
    if (end < 0) continue;
    try {
      const inflated = inflateSync(buf.subarray(start, end)).toString('latin1');
      pages += (inflated.match(/\/Type\s*\/Page[^s]/g) || []).length;
    } catch {
      /* шахалтгүй stream */
    }
  }

  // Шахагдаагүй объектуудыг ч тоолно
  const plain = (raw.match(/\/Type\s*\/Page[^s]/g) || []).length;
  const counts = [...raw.matchAll(/\/Count\s+(\d+)/g)].map((x) => Number(x[1]));
  const maxCount = counts.length ? Math.max(...counts) : 0;

  return {
    bytes: buf.length,
    pages: Math.max(pages + plain, maxCount),
    pagesFromObjects: pages + plain,
    pagesFromCount: maxCount,
  };
}

if (import.meta.main) {
  const file = process.argv[2];
  console.log(JSON.stringify({ file, ...countPdfPages(file) }, null, 2));
}
