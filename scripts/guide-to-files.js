// guide.html-ээс татах боломжтой хоёр файл үүсгэнэ:
//   public/guide.md           — AI болон хүн уншихад тохиромжтой Markdown
//   public/guide-offline.html — бүх зураг дотор нь шингэсэн ганц HTML файл
import { readFileSync, writeFileSync, statSync } from 'node:fs';

const SOURCE = 'public/guide.html';
const html = readFileSync(SOURCE, 'utf8');

/* ---------------- Туслах ---------------- */

const strip = (s) => String(s).replace(/<[^>]+>/g, '');

function inline(value) {
  return String(value)
    .replace(/<span class="kbd">([\s\S]*?)<\/span>/g, '`$1`')
    .replace(/<span class="tag[^"]*">([\s\S]*?)<\/span>/g, '`$1`')
    .replace(/<span class="gnum">([\s\S]*?)<\/span>/g, '')
    .replace(/<code>([\s\S]*?)<\/code>/g, '`$1`')
    .replace(/<a href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g, '[$2]($1)')
    .replace(/<(strong|b)>([\s\S]*?)<\/\1>/g, '**$2**')
    .replace(/<em>([\s\S]*?)<\/em>/g, '*$1*')
    .replace(/<br\s*\/?>/g, '  \n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/[ \t]+/g, ' ')
    .replace(/\s*\n\s*/g, ' ')
    .trim();
}

function figureToMd(block) {
  const src = /src="([^"]+)"/.exec(block);
  const alt = /alt="([^"]*)"/.exec(block);
  const cap = /<figcaption>([\s\S]*?)<\/figcaption>/.exec(block);
  const lines = [`![${alt ? inline(alt[1]) : ''}](${src ? src[1] : ''})`];
  if (cap) lines.push(`*${inline(cap[1])}*`);
  return `\n\n${lines.join('\n')}\n\n`;
}

function tableToMd(block) {
  const hasRowspan = /rowspan=/.test(block);
  const rows = [...block.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map((row) =>
    [...row[1].matchAll(/<t([hd])([^>]*)>([\s\S]*?)<\/t\1>/g)].map((cell) => ({
      text: inline(cell[3]).replace(/\|/g, '\\|'),
      span: Number((/rowspan="(\d+)"/.exec(cell[2]) || [0, '1'])[1]) || 1,
    })),
  );
  if (!rows.length) return '';

  // rowspan-тай хүснэгтийг бүлэглэсэн жагсаалт болгоно
  if (hasRowspan) {
    let group = '';
    const parts = [];
    rows.forEach((row) => {
      const cells = row.map((c) => c.text);
      if (cells.length >= 3) {
        group = cells[0];
        parts.push(`\n\n**${group}**\n\n- ${cells[1]} — ${cells[2]}`);
      } else if (cells.length === 2) {
        parts.push(`\n- ${cells[0]} — ${cells[1]}`);
      }
    });
    return `${parts.join('')}\n\n`;
  }
  const text = rows.map((row) => row.map((c) => c.text));
  const head = text[0];
  const body = text.slice(1);
  const width = Math.max(...text.map((r) => r.length));
  const pad = (r) => [...r, ...Array(width - r.length).fill('')];
  const out = [
    `| ${pad(head).join(' | ')} |`,
    `| ${Array(width).fill('---').join(' | ')} |`,
    ...body.map((r) => `| ${pad(r).join(' | ')} |`),
  ];
  return `\n\n${out.join('\n')}\n\n`;
}

/* ---------------- HTML → Markdown ---------------- */

let md = html.slice(html.indexOf('<div class="page">'), html.lastIndexOf('</div>'));

// Татах хэсэг Markdown-д орохгүй
md = md.replace(/<div class="downloads">[\s\S]*?<\/div>\s*(?=<header)/, '');

// Зургийн блок
md = md.replace(/<figure class="shot">[\s\S]*?<\/figure>/g, figureToMd);

// Хүснэгт
md = md.replace(/<table>[\s\S]*?<\/table>/g, tableToMd);

// Анхааруулгын хайрцаг
md = md.replace(/<div class="callout[^"]*">([\s\S]*?)<\/div>/g, (m, inner) => {
  const blocks = inner
    .replace(/<strong>([\s\S]*?)<\/strong>/g, (x, t) => `\n\n**${inline(t)}**\n\n`)
    .replace(/<\/(p|li|ul|div)>/g, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .split(/\n{2,}/)
    .map((b) => b.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  return `\n\n${blocks.map((b) => `> ${b}`).join('\n>\n')}\n\n`;
});

// Тоглоомын блок
md = md.replace(/<section class="game" id="([^"]+)">([\s\S]*?)<\/section>/g, (m, id, inner) => {
  const title = /<h3><span class="gnum">(\d+)<\/span>([\s\S]*?)<\/h3>/.exec(inner);
  const body = inner.replace(/<h3>[\s\S]*?<\/h3>/, '');
  return `\n\n[[S:${id}]]\n\n### ${title ? `${title[1]}. ${inline(title[2])}` : id}\n${convertBlocks(body)}\n`;
});

function convertBlocks(chunk) {
  let s = chunk;
  s = s.replace(/<figure class="shot">[\s\S]*?<\/figure>/g, figureToMd);
  s = s.replace(/<ol[^>]*>([\s\S]*?)<\/ol>/g, (m, inner) => {
    const items = [...inner.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((x) => inline(x[1]));
    return `\n\n${items.map((t, i) => `${i + 1}. ${t}`).join('\n')}\n\n`;
  });
  s = s.replace(/<ul[^>]*>([\s\S]*?)<\/ul>/g, (m, inner) => {
    const items = [...inner.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((x) => inline(x[1]));
    return `\n\n${items.map((t) => `- ${t}`).join('\n')}\n\n`;
  });
  s = s.replace(/<p[^>]*>([\s\S]*?)<\/p>/g, (m, inner) => {
    const t = inline(inner);
    return t ? `${t}\n\n` : '';
  });
  s = s.replace(/<h2[^>]*>([\s\S]*?)<\/h2>/g, (m, inner) => {
    const id = /id="([^"]+)"/.exec(m);
    const num = /<span class="num">\s*(\d+)\s*<\/span>/.exec(inner);
    const title = inline(inner.replace(/<span class="num">[\s\S]*?<\/span>/, ''));
    const anchor = id ? `[[S:${id[1]}]]\n\n` : '';
    return `\n\n${anchor}## ${num ? `${num[1]}. ${title}` : title}\n\n`;
  });
  s = s.replace(/<h3[^>]*>([\s\S]*?)<\/h3>/g, (m, inner) => `\n\n### ${inline(inner)}\n\n`);
  s = s.replace(/<[^>]+>/g, '');
  return s;
}

md = convertBlocks(md);

md = md
  .replace(/\u0000/g, '')
  .replace(/[ \t]+\n/g, '\n')
  .replace(/^[ \t]+/gm, '')
  .replace(/\n{3,}/g, '\n\n')
  .replace(/\[\[S:([^\]]+)\]\]/g, '<a id="$1"></a>')
  .trim();

const header = `<!--
  «Мишээлтэй тоглоё» — гарын авлагын Markdown хувилбар.
  Эх сурвалж: public/guide.html · Дахин үүсгэх: bun scripts/guide-to-files.js
  Зургууд нь энэ файлын хажууд байх guide/ хавтаснаас ачаалагдана.
-->

`;

writeFileSync('public/guide.md', `${header}${md}\n`);

/* ---------------- Ганц файлт HTML ---------------- */

let offline = html;

// Татах хэсгийг offline хувилбарт үлдээхгүй
offline = offline.replace(/<div class="downloads">[\s\S]*?<\/div>\s*(?=<header)/, '');

// Зургийг base64 болгож шингээнэ
const inlined = new Map();
offline = offline.replace(/(src)="(guide\/[^"]+\.(?:png|jpg|jpeg|webp|svg))"/g, (m, attr, path) => {
  if (!inlined.has(path)) {
    const file = `public/${path}`;
    statSync(file);
    const mime = path.endsWith('.svg') ? 'image/svg+xml' : 'image/png';
    inlined.set(path, `data:${mime};base64,${readFileSync(file).toString('base64')}`);
  }
  return `${attr}="${inlined.get(path)}"`;
});

// Зургийн линкийг (offline-д 404 болох тул) энгийн элемент болгоно
offline = offline.replace(/<a href="guide\/[^"]+">([\s\S]*?)<\/a>/g, '$1');

offline = offline.replace(
  '<title>',
  '<!-- Ганц файл: бүх зураг дотор нь шингэсэн. Интернетгүйгээр нээж болно. -->\n<title>',
);

writeFileSync('public/guide-offline.html', offline);

const kb = (f) => `${Math.round(statSync(f).size / 1024)} KB`;
console.log(`guide.md — ${kb('public/guide.md')} (${inlined.size} зураг offline файлд)`);
console.log(`guide-offline.html — ${kb('public/guide-offline.html')}`);
