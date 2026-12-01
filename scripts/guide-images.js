#!/usr/bin/env bun
// Гарын авлагын бүх screenshot-ыг тайлбартай нь нэг файлд цуглуулна.
// Эх сурвалж: public/guide.html  →  Гаралт: public/guide-images.md
//
// Ажиллуулах: bun run guide:images

import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const ROOT = resolve(import.meta.dir, '..');
const SRC = resolve(ROOT, 'public', 'guide.html');
const OUT = resolve(ROOT, 'public', 'guide-images.md');

const html = readFileSync(SRC, 'utf8');
const body = html.slice(html.indexOf('<body>') + 6, html.lastIndexOf('</body>'));

const clean = (s) =>
  s
    .replace(/<b>|<\/b>|<strong>|<\/strong>/g, '**')
    .replace(/<code>|<\/code>/g, '`')
    .replace(/<span class="tag">([\s\S]*?)<\/span>/g, ' · $1')
    .replace(/<span class="gnum">([\s\S]*?)<\/span>/g, '$1. ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();

const imgOf = (block) => {
  const img = /<img\s+src="(guide\/[^"]+)"[^>]*alt="([^"]*)"/.exec(block) ||
    /<img\s+alt="([^"]*)"[^>]*src="(guide\/[^"]+)"/.exec(block);
  if (!img) return null;
  return img[1].startsWith('guide/')
    ? { src: img[1], alt: clean(img[2]) }
    : { src: img[2], alt: clean(img[1]) };
};

const capOf = (block) => {
  const c = /<figcaption>([\s\S]*?)<\/figcaption>/.exec(block);
  return c ? clean(c[1]) : '';
};

/* ---------- 1. Хэсгүүдэд хуваана ---------- */
const heads = [...body.matchAll(/<h2 id="(s\d+)"[^>]*>([\s\S]*?)<\/h2>/g)].map((m) => ({
  id: m[1],
  title: clean(m[2]).replace(/^\d+\s*/, ''),
  num: clean(m[2]).match(/^\d+/)?.[0] ?? '',
  start: m.index,
  end: m.index + m[0].length,
}));

const sections = heads.map((h, i) => ({
  ...h,
  chunk: body.slice(h.end, i + 1 < heads.length ? heads[i + 1].start : body.length),
}));

/* ---------- 2. Тоглоомын блокууд (хэсэг 9) ---------- */
const games = new Map(); // "guide/g01-feelings.png" → мэдээлэл
for (const m of body.matchAll(/<section class="game" id="([^"]+)">([\s\S]*?)<\/section>/g)) {
  const [, anchor, block] = m;
  const img = imgOf(block);
  if (!img) continue;
  const h3 = /<h3>([\s\S]*?)<\/h3>/.exec(block);
  const title = h3 ? clean(h3[1].replace(/<span class="tag">[\s\S]*?<\/span>/, '')) : anchor;
  const tag = /<span class="tag">([\s\S]*?)<\/span>/.exec(block)?.[1];
  const ps = [...block.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/g)].map((x) => clean(x[1]));
  const taps = [...(/<ol class="taps">([\s\S]*?)<\/ol>/.exec(block)?.[1] ?? '').matchAll(/<li>([\s\S]*?)<\/li>/g)].map(
    (x) => clean(x[1]),
  );
  const buttons = ps.find((p) => p.startsWith('**Товчнууд:**')) ?? '';
  games.set(img.src, {
    anchor,
    title,
    tag: tag ? clean(tag) : '',
    first: ps.find((p) => p.startsWith('**Анх нээхэд:**')) ?? '',
    screen: ps.find((p) => p.startsWith('**Дэлгэц дээр:**')) ?? '',
    taps,
    buttons: buttons.replace(/^\*\*Товчнууд:\*\*\s*/, ''),
    alt: img.alt,
    caption: capOf(block),
  });
}

/* ---------- 3. Хэсэг тус бүрийн тайлбар текст ---------- */
function sectionText(chunk) {
  const withoutFigures = chunk
    .replace(/<section class="game"[\s\S]*?<\/section>/g, '')
    .replace(/<figure class="shot">[\s\S]*?<\/figure>/g, '');
  const lines = [];
  for (const m of withoutFigures.matchAll(/<(h3|p|li)[^>]*>([\s\S]*?)<\/\1>/g)) {
    const text = clean(m[2]);
    if (!text) continue;
    if (m[1] === 'h3') lines.push(`**${text}**`);
    else if (m[1] === 'li') lines.push(`- ${text}`);
    else lines.push(text);
  }
  return lines;
}

/* ---------- 4. Бүх зураг (дарааллаар) ---------- */
const entries = [];
const sectionContext = new Map();
for (const sec of sections) {
  const chunk = sec.chunk;
  const figures = [...chunk.matchAll(/<figure class="shot">([\s\S]*?)<\/figure>/g)]
    .map((m) => {
      const pre = chunk.slice(0, m.index);
      const h3 = [...pre.matchAll(/<h3[^>]*>([\s\S]*?)<\/h3>/g)].pop();
      return {
        ...imgOf(m[1]),
        caption: capOf(m[1]),
        where: h3 ? clean(h3[1]) : '',
      };
    })
    .filter((f) => f.src);

  if (!figures.length) continue;

  const isGames = sec.id === 's9';
  if (!isGames) sectionContext.set(sec.id, sectionText(chunk));

  for (const fig of figures) {
    const game = games.get(fig.src);
    entries.push({
      src: fig.src,
      file: fig.src.replace(/^guide\//, ''),
      alt: fig.alt,
      caption: fig.caption,
      where: fig.where,
      sectionNum: sec.num,
      section: sec.title,
      anchor: sec.id,
      game: game ?? null,
    });
  }
}

/* ---------- 5. Markdown ---------- */
const rel = (p) => `guide/${p}`;
const lines = [];

lines.push('# Гарын авлагын зургууд — бүрэн тайлбар');
lines.push('');
lines.push(
  'Энэ файл нь «Мишээлтэй тоглоё» вэб тоглоомын гарын авлагын **бүх screenshot-ыг тайлбартай нь** нэг дор цуглуулсан AI-д өгөх хувилбар юм. Зургийн файлууд `guide/` хавтаст байна (`public/guide/`), нэр нь доорхтой яг ижил.',
);
lines.push('');
lines.push('**Хэрхэн ашиглах**');
lines.push('');
lines.push('- AI-д энэ файлыг бүтнээр нь өгөөд, хэрэгтэй зургийг `guide/<нэр>.png` замаар хавсаргана.');
lines.push('- Хэсэг бүр `## <дугаар>. <нэр>`-ээр эхэлнэ; зураг бүр `### \\`<файл>\\`` гарчигтай.');
lines.push('- Хэсэг 9-ийн 17 тоглоом бүр `g01`…`g17` нэртэй, тоглоомын дараалалтай ижил.');
lines.push('- Зургийн хэмжээ: ихэнх нь утасны дэлгэц (390×844), `01-home.png` нь desktop (1280px).');
lines.push('');
lines.push(`**Нийт: ${entries.length} зураг, ${sections.filter((s) => entries.some((e) => e.anchor === s.id)).length} хэсэг**`);
lines.push('');
lines.push('## Товч жагсаалт');
lines.push('');
lines.push('| # | Файл | Хэсэг | Юу байна |');
lines.push('| --- | --- | --- | --- |');
entries.forEach((e, i) => {
  lines.push(`| ${i + 1} | \`${rel(e.file)}\` | ${e.sectionNum || '—'} | ${e.alt || e.caption} |`);
});
lines.push('');

let currentSection = null;
for (const e of entries) {
  if (currentSection !== e.anchor) {
    currentSection = e.anchor;
    lines.push(`## ${e.sectionNum ? `${e.sectionNum}. ` : ''}${e.section}`);
    lines.push('');
    const ctx = sectionContext.get(e.anchor) ?? [];
    if (ctx.length) {
      lines.push('**Хэсгийн тайлбар:**');
      lines.push('');
      ctx.forEach((t) => {
        if (/^\*\*.+\*\*$/.test(t)) {
          if (lines[lines.length - 1] !== '') lines.push('');
          lines.push(t);
          lines.push('');
        } else {
          lines.push(t);
        }
      });
      lines.push('');
    }
  }

  lines.push(`### \`${rel(e.file)}\``);
  lines.push('');
  if (e.game) {
    lines.push(`- **Тоглоом:** ${e.game.title}${e.game.tag ? ` (${e.game.tag})` : ''}`);
    lines.push(`- **Дэлгэцэнд:** ${e.game.alt}`);
    if (e.game.caption) lines.push(`- **Тайлбар:** ${e.game.caption}`);
    if (e.game.first) lines.push(`- ${e.game.first}`);
    if (e.game.screen) lines.push(`- ${e.game.screen}`);
    if (e.game.buttons) lines.push(`- **Товчнууд:** ${e.game.buttons}`);
    if (e.game.taps.length) {
      lines.push('');
      lines.push('**Дарах алхам:**');
      lines.push('');
      e.game.taps.forEach((t, i) => lines.push(`${i + 1}. ${t}`));
    }
  } else {
    if (e.where) lines.push(`- **Хаана:** ${e.where}`);
    lines.push(`- **Дэлгэцэнд:** ${e.alt || '—'}`);
    if (e.caption) lines.push(`- **Тайлбар:** ${e.caption}`);
  }
  lines.push('');
}

writeFileSync(OUT, `${lines.join('\n').trim()}\n`, 'utf8');
const withGame = entries.filter((e) => e.game).length;
console.log(`✓ public/guide-images.md — ${entries.length} зураг (${withGame} тоглоомын), ${Math.round(lines.join('\n').length / 1024)} KB`);
