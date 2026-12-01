// GitHub Pages-ийн дэд замд public/ доторх /img, /audio, /guide замуудыг
// зөв болгоно. Vite нь build хийсэн JS/CSS-ийг өөрөө base-аар сольдог ч
// код дотор бичсэн root-relative замуудыг сольдоггүй.
import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const dist = path.resolve('dist');
const rawBase = process.env.PAGES_BASE || '/';
const base = rawBase === '/' ? '/' : `/${rawBase.replace(/^\/+|\/+$/g, '')}/`;
const extensions = new Set(['.html', '.js', '.css']);

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      await walk(file);
      continue;
    }
    if (!extensions.has(path.extname(entry.name))) continue;

    const source = await readFile(file, 'utf8');
    const next = source.replace(/(["'`(])\/(img|audio|guide)\//g, `$1${base}$2/`);
    if (next !== source) await writeFile(file, next);
  }
}

if (base === '/') {
  console.log('Pages base нь "/" тул зам солих шаардлагагүй.');
} else {
  await walk(dist);
  console.log(`Pages asset замуудыг ${base} руу шинэчиллээ.`);
}
