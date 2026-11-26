// Тоглоомын бүх үг/тайлбарыг mn-MN-BataaNeural хоолойгоор урьдчилан уншуулж,
// public/audio/<hash>.mp3 болгон хадгална.
//
// Ажиллуулах:  bun scripts/gen-tts.mjs

import fs from 'node:fs';
import path from 'node:path';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

const VOICE = 'mn-MN-BataaNeural';
const OUT = path.resolve(process.cwd(), 'public/audio');
const CONCURRENCY = 3;

function hashText(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

function escapeXml(text) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

async function synth(text) {
  const tts = new MsEdgeTTS({
    connectionTimeoutMs: 15000,
    synthesisTimeoutMs: 30000,
  });
  await tts.setMetadata(VOICE, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
  const result = tts.toStream(escapeXml(text));
  const { audioStream } = result && typeof result.then === 'function' ? await result : result;

  const chunks = [];
  for await (const chunk of audioStream) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks);
}

/* ---------- Үг цуглуулах ---------- */

const files = [
  'src/data.js',
  'src/main.js',
  'src/demos.js',
  ...fs
    .readdirSync('src/games')
    .filter((name) => name.endsWith('.js'))
    .map((name) => `src/games/${name}`),
];

const texts = new Set();

function add(raw) {
  const text = String(raw).replace(/\s+/g, ' ').trim();
  if (text.length < 3 || text.length > 280) return;
  if (!/[А-Яа-яӨөҮүЁё]/.test(text)) return;
  if (text.includes('${')) return;
  texts.add(text);
}

for (const file of files) {
  const src = fs.readFileSync(file, 'utf8');

  // speak('...') шууд дуудлага
  for (const match of src.matchAll(/speak\(\s*(['"])((?:\\.|(?!\1).)*?)\1\s*\)/g)) {
    add(match[2]);
  }

  // "... “...” гэж хэлээрэй." — алдсан үед хэлэх заавар
  for (const match of src.matchAll(
    /prompt:\s*'([^']+)'[^}]{0,600}?teach:\s*'([^']+)'/g,
  )) {
    add(`${match[1]} “${match[2]}” гэж хэлээрэй.`);
  }

  // prompt / success / retry / teach / found / msg талбарууд
  for (const match of src.matchAll(
    /\b(?:prompt|success|retry|teach|found|msg)\s*:\s*(['"])((?:\\.|(?!\1).)*?)\1/g,
  )) {
    add(match[2]);
  }
}

// Үлгэрийн урт текст
const storySource = fs.readFileSync('src/games/story.js', 'utf8');
const storyMatch = storySource.match(/const STORY\s*=\s*'([\s\S]*?)';/);
if (storyMatch) add(storyMatch[1]);

/* ---------- Динамикаар бүрддэг өгүүлбэрүүд ---------- */

const ANIMALS = [
  { name: 'Үхэр', food: 'өвс' },
  { name: 'Тахиа', food: 'үр тариа' },
  { name: 'Туулай', food: 'лууван' },
];
const FOODS = ['өвс', 'үр тариа', 'лууван'];

ANIMALS.forEach((animal) => {
  add(`${animal.name} ${animal.food} идлээ.`);
  FOODS.filter((food) => food !== animal.food).forEach((food) => {
    add(`${animal.name} ${food} иддэггүй. Өөр хоол сонго.`);
  });
});
add(`Тийм ээ! ${ANIMALS.length} амьтан байна.`);

['Хана', 'Унь', 'Бүрээс', 'Тооно', 'Үүд'].forEach((part) => {
  add(`${part} бэлэн боллоо.`);
});

['Дугуй', 'Дөрвөлжин', 'Гурвалжин', 'Од'].forEach((shape) => {
  add(`${shape} зөв нүхэндээ орлоо.`);
});

['Улаан', 'Улбар шар', 'Шар', 'Ногоон', 'Цэнхэр', 'Ягаан'].forEach((color) => {
  add(color);
  add(`${color} өнгө орлоо.`);
});

const HEROES = ['Туулай', 'Бамбарууш', 'Үнэг'];
const PLACES = ['ойд', 'далай дээр', 'талд'];
const EVENTS = [
  'бөмбөгөө олж, баяртайгаар тоглов',
  'шинэ найзтайгаа танилцаж, хамт тоглов',
  'үзэсгэлэнтэй цэцэг олж, гэртээ аваачив',
];

HEROES.forEach((hero) => {
  PLACES.forEach((place) => {
    EVENTS.forEach((event) => {
      add(
        `Нэг удаа ${hero} ${place} амьдардаг байв. Нэг өдөр тэр ${event}. Тэгээд баяртайгаар гэртээ харив.`,
      );
    });
  });
});

/* ---------- Үүсгэх ---------- */

const list = [...texts];
fs.mkdirSync(OUT, { recursive: true });

let index = 0;
let made = 0;
let skipped = 0;
let failed = 0;

async function worker() {
  for (;;) {
    const i = index++;
    if (i >= list.length) return;

    const text = list[i];
    const file = path.join(OUT, `${hashText(text)}.mp3`);

    if (fs.existsSync(file) && fs.statSync(file).size > 1000) {
      skipped += 1;
      continue;
    }

    let buffer = null;
    for (let attempt = 0; attempt < 2 && !buffer; attempt += 1) {
      try {
        const result = await synth(text);
        if (result.length > 1000) buffer = result;
      } catch {
        await new Promise((resolve) => setTimeout(resolve, 600));
      }
    }

    if (buffer) {
      fs.writeFileSync(file, buffer);
      made += 1;
      process.stdout.write('.');
    } else {
      failed += 1;
      process.stdout.write('x');
      console.log('\nFAIL:', text.slice(0, 50));
    }
  }
}

await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));

console.log(`\nБэлэн: ${made} шинэ, ${skipped} хуучин, ${failed} алдаа (нийт ${list.length})`);
