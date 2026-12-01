// guide.html-ийн 9-р хэсгийг scripts/guide-section9.html-ээр солино.
import { readFileSync, writeFileSync } from 'node:fs';

const guide = 'public/guide.html';
const html = readFileSync(guide, 'utf8');
const section = readFileSync('scripts/guide-section9.html', 'utf8').trimEnd();

const start = html.indexOf('  <!-- 9 -->');
const end = html.indexOf('  <!-- 10 -->');

if (start < 0 || end < 0 || end <= start) {
  throw new Error('9/10-р хэсгийн маркер олдсонгүй');
}

const next = `${html.slice(0, start)}${section}\n\n${html.slice(end)}`;
writeFileSync(guide, next);
console.log(`9-р хэсэг солигдлоо: ${start}..${end} → ${next.length} тэмдэгт`);
