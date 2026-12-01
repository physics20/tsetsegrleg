// Агуулгын автомат шалгалт. Алдаа байвал exit 1 — `bun run build` ЭВДЭРНЭ.
//
// Хамрах шалгалтууд:
//  1. assets   — зураг/дуу бүр бүртгэлтэй, файл нь байгаа, эх сурвалж + лицензтэй
//  2. quiz     — яг нэг зөв, түвшинд тохирсон сонголт, хариулт бүр ЗУРАГТАЙ, ижил зураггүй
//  3. text     — өгүүлбэр 8 үгээс богино, ✓/✗ хариулт дээр байхгүй, цэвэр бичвэр
//  4. hidden   — асуултын байрлалын үг координат/давхаргаас гарсан, «ард» 40–60% халхалт
//  5. story    — үлгэрийн 27 хослол: ≤3 өгүүлбэр, өгүүлбэр бүр ≤8 үг, нэг л байрлалын өөрчлөлт
//  6. speech   — чанга хэлэгдэх текст бүрийн mp3 файл байгаа (дуу = дэлгэц)
//  7. guide    — гарын авлага агуулгаас хазайхгүй (товчны нэр, сонголтын тоо)

import fs from 'node:fs';
import path from 'node:path';

import { ASSETS, SOUNDS } from '../src/content/assets.js';
import { QUIZ } from '../src/content/quiz.js';
import { HIDDEN_SCENE, hiddenRounds, relation } from '../src/content/hidden.js';
import { STORY, storyText } from '../src/content/story.js';
import { PLACES, STORY_EVENTS, STORY_HEROES, allStories } from '../src/content/build.js';
import { collectSpeech, hashText, normalize, splitText } from './lib/speech.mjs';

const errors = [];
const fail = (check, detail) => errors.push(`[${check}] ${detail}`);

const words = (text) => normalize(text).split(' ').filter(Boolean);
const sentences = (text) => normalize(text).split(/(?<=[.!?…])\s+/).filter(Boolean);
const publicFile = (src) => path.join('public', String(src).replace(/^\//, ''));
const speechFile = (part) => path.join('public/audio', `${hashText(part)}.mp3`);

/* ---------- 1. Assets бүртгэл ---------- */

const registry = { ...ASSETS, ...SOUNDS };
for (const [id, entry] of Object.entries(ASSETS)) {
  if (!entry.src) fail('assets', `${id}: src байхгүй`);
  if (!entry.alt) fail('assets', `${id}: alt байхгүй`);
  if (!entry.source) fail('assets', `${id}: эх сурвалж байхгүй`);
  if (!entry.license) fail('assets', `${id}: лиценз байхгүй`);
  if (entry.src && !fs.existsSync(publicFile(entry.src))) fail('assets', `${id}: файл олдсонгүй (${entry.src})`);
}
for (const [id, entry] of Object.entries(SOUNDS)) {
  if (!entry.src) fail('assets', `sound ${id}: src байхгүй`);
  if (!entry.license) fail('assets', `sound ${id}: лиценз байхгүй`);
  if (entry.src && !fs.existsSync(publicFile(entry.src))) fail('assets', `sound ${id}: файл олдсонгүй`);
}

function needAsset(id, where) {
  if (!id) return fail('assets', `${where}: asset id байхгүй`);
  if (!registry[id]) fail('assets', `${where}: «${id}» бүртгэлд байхгүй`);
}

/* ---------- 2–3. Quiz тоглоомууд ---------- */

function checkText(value, where, { maxSentences = 2, maxWords = 8 } = {}) {
  const text = normalize(value);
  if (!text) return fail('text', `${where}: хоосон текст`);
  if (text !== value) fail('text', `${where}: илүү зай/шинэ мөр («${value}»)`);
  const list = sentences(text);
  if (list.length > maxSentences) fail('text', `${where}: ${list.length} өгүүлбэр (${maxSentences}-аас их)`);
  list.forEach((sentence) => {
    const count = words(sentence).length;
    if (count > maxWords) fail('text', `${where}: өгүүлбэр ${count} үгтэй — «${sentence}»`);
  });
  if (/[A-Za-z]/.test(text.replace(/«|»/g, ''))) fail('text', `${where}: латин үсэг орсон — «${text}»`);
  if (/[✓✗]/.test(text)) fail('text', `${where}: ✓/✗ тэмдэг текстэд орсон`);
  if (text.includes('  ')) fail('text', `${where}: давхар зай`);
}

const gameNames = {
  feelings: 'Миний сэтгэл',
  manners: 'Ёс зүй',
  market: 'Зах дээр ярилцъя',
  firstletter: 'Эхний үсэг',
  pattern: 'Хэв маяг',
  soundmatch: 'Дуу таних',
};

const artSignature = (a) => `${a.asset ?? ''}|${a.count ?? ''}|${a.letter ?? ''}|${a.swatch ?? ''}`;

for (const [slug, game] of Object.entries(QUIZ)) {
  if (!gameNames[slug]) fail('quiz', `${slug}: тоглоомын нэр бүртгэгдээгүй`);
  if (!Array.isArray(game.rounds) || game.rounds.length === 0) fail('quiz', `${slug}: үе байхгүй`);

  const ids = new Set();
  const correctIndexes = [];

  game.rounds.forEach((round, i) => {
    const where = `${slug}/${round.id ?? i}`;
    if (!round.id) fail('quiz', `${where}: id байхгүй`);
    if (ids.has(round.id)) fail('quiz', `${where}: id давхардсан`);
    ids.add(round.id);

    checkText(round.prompt, `${where}.prompt`, { maxSentences: 2, maxWords: 8 });
    checkText(round.success, `${where}.success`);
    checkText(round.retry, `${where}.retry`);
    if (round.success === round.retry) fail('quiz', `${where}: success ба retry ижил`);
    if (round.teach) checkText(round.teach, `${where}.teach`, { maxSentences: 1, maxWords: 3 });

    if (round.scene) {
      if (round.scene.asset) needAsset(round.scene.asset, `${where}.scene`);
      if (round.scene.count) {
        needAsset(round.scene.asset, `${where}.scene.count`);
        if (!Number.isInteger(round.scene.count) || round.scene.count < 1) {
          fail('quiz', `${where}.scene: count буруу`);
        }
      }
      const hasSceneArt = Boolean(round.scene.asset || round.scene.html);
      if (!hasSceneArt) fail('quiz', `${where}.scene: зураг эсвэл html байхгүй`);
    }

    const answers = round.answers ?? [];
    const expected = (round.level ?? 2) === 1 ? 2 : 3;
    if (answers.length !== expected) {
      fail('quiz', `${where}: ${answers.length} сонголт (түвшин ${round.level}: ${expected} байх ёстой)`);
    }

    const correct = answers.filter((a) => a.correct);
    if (correct.length !== 1) fail('quiz', `${where}: зөв хариулт ${correct.length} (яг 1 байх ёстой)`);
    correctIndexes.push(answers.findIndex((a) => a.correct));

    const answerIds = new Set();
    const labels = new Set();
    const signatures = new Set();

    answers.forEach((a, ai) => {
      const at = `${where}.answers[${ai}]`;
      if (!a.id) fail('quiz', `${at}: id байхгүй`);
      if (answerIds.has(a.id)) fail('quiz', `${at}: id давхардсан`);
      answerIds.add(a.id);

      const hasArt = Boolean(a.asset || a.letter || a.swatch || a.count);
      if (!hasArt) fail('quiz', `${at}: хариулт ЗУРАГГҮЙ (asset/count/letter/swatch байхгүй)`);
      if (a.asset) needAsset(a.asset, at);
      if (a.count && (!Number.isInteger(a.count) || a.count < 1)) fail('quiz', `${at}: count буруу`);
      if (a.count && !a.asset) fail('quiz', `${at}: count-д asset хэрэгтэй`);

      if (a.label) {
        if (!a.correct && /[✓✗]/.test(a.label)) fail('text', `${at}: хариултын нэрэнд ✓/✗`);
        if (labels.has(a.label)) fail('quiz', `${at}: хариултын нэр давхардсан («${a.label}»)`);
        labels.add(a.label);
      }

      const signature = artSignature(a);
      if (signatures.has(signature)) fail('quiz', `${at}: ижил хариултын зураг давхардсан`);
      signatures.add(signature);
    });

    // Зурган хариулт бүр жижиг нэртэй байна (уншихгүй хүүхдэд ч дуугаар хэлэгдэнэ).
    answers.forEach((a, ai) => {
      if ((a.asset || a.count) && !a.label) fail('quiz', `${where}.answers[${ai}]: нэр байхгүй`);
    });
  });

  // Зөв хариултын байрлалыг рендер дээр холино (эх өгөгдлийн дараалал хэрэглэгчид харагдахгүй).
  const engine = fs.readFileSync('src/games/quiz.js', 'utf8');
  if (!/function shuffle\(/.test(engine) || !/shuffle\(round\.answers\)/.test(engine)) {
    fail('quiz', 'src/games/quiz.js: хариултыг холихгүй байна (зөв хариултын байрлал тогтмол)');
  }
  void correctIndexes;
}

// Үлгэрийн тоглоом (сонсож ойлгох)
[STORY.ask, STORY.ending].forEach((question, qi) => {
  const where = `story/q${qi + 1}`;
  checkText(question.prompt, `${where}.prompt`, { maxSentences: 1, maxWords: 8 });
  checkText(question.success, `${where}.success`);
  checkText(question.retry, `${where}.retry`);
  const correct = question.answers.filter((a) => a.correct);
  if (correct.length !== 1) fail('quiz', `${where}: зөв хариулт ${correct.length}`);
  if (question.answers.length < 2 || question.answers.length > 3) {
    fail('quiz', `${where}: ${question.answers.length} сонголт`);
  }
  question.answers.forEach((a, ai) => {
    needAsset(a.asset, `${where}.answers[${ai}]`);
    if (!a.label) fail('quiz', `${where}.answers[${ai}]: нэр байхгүй`);
  });
});

STORY.sentences.forEach((line, i) => {
  const count = words(line).length;
  if (count > 8) fail('text', `story.sentences[${i}]: ${count} үг — «${line}»`);
  if (!/[.!?…]$/.test(normalize(line))) fail('text', `story.sentences[${i}]: цэг байхгүй`);
});
STORY.art.forEach((id, i) => needAsset(id, `story.art[${i}]`));
if (words(storyText()).length > 40) fail('text', `story: нийт ${words(storyText()).length} үг — хэт урт`);

/* ---------- 4. Нуугдсан эрдэнэ ---------- */

const hiddenObjectIds = new Set(HIDDEN_SCENE.objects.map((o) => o.id));
needAsset(HIDDEN_SCENE.background, 'hidden.background');
HIDDEN_SCENE.objects.forEach((o) => {
  needAsset(o.asset, `hidden.${o.id}`);
  if (!o.label) fail('hidden', `hidden.${o.id}: нэр байхгүй`);
  if (o.x < 0 || o.x > 100 || o.y < 0 || o.y > 100) fail('hidden', `hidden.${o.id}: координат 0–100 гадна`);
  ['x', 'y', 'w', 'z'].forEach((key) => {
    if (typeof o[key] !== 'number') fail('hidden', `hidden.${o.id}: ${key} тоо биш`);
  });
});

const rounds = hiddenRounds();
rounds.forEach((round) => {
  const where = `hidden/${round.id}`;
  if (!hiddenObjectIds.has(round.objectId)) fail('hidden', `${where}: objectId олдсонгүй`);
  checkText(round.prompt, `${where}.prompt`, { maxSentences: 1, maxWords: 9 });
  checkText(round.found, `${where}.found`);
  checkText(round.retry, `${where}.retry`);

  const target = HIDDEN_SCENE.objects.find((o) => o.id === round.objectId);
  const rel = target ? relation(target) : null;
  const prompt = normalize(round.prompt).toLowerCase();

  if (!rel) {
    if (!/зүлгэн дээр|газар дээр/.test(prompt)) {
      fail('hidden', `${where}: байрлал тодорхойгүй тул «зүлгэн дээр» байх ёстой — «${round.prompt}»`);
    }
    return;
  }

  if (!prompt.includes(rel.word)) {
    fail('hidden', `${where}: асуултад «${rel.word}» байхгүй — «${round.prompt}»`);
  }

  if (rel.word === 'ард') {
    if (rel.ratio < 0.4 || rel.ratio > 0.6) {
      fail('hidden', `${where}: «ард» халхалт ${rel.ratio.toFixed(2)} (0.40–0.60 байх ёстой)`);
    }
    if (!(target.z < rel.ref.z)) fail('hidden', `${where}: «ард» гэтэл давхарга буруу (z)`);
  }
  if (rel.word === 'дээр' && !(target.z > rel.ref.z)) {
    fail('hidden', `${where}: «дээр» гэтэл давхарга буруу (z)`);
  }
});

/* ---------- 5. Үлгэрийн 27 хослол ---------- */

const stories = allStories();
if (stories.length !== STORY_HEROES.length * PLACES.length * STORY_EVENTS.length) {
  fail('story', `хослолын тоо ${stories.length}`);
} else if (stories.length !== 27) {
  fail('story', `хослол ${stories.length} (27 байх ёстой)`);
}

PLACES.forEach((place) => {
  needAsset(place.asset, `place.${place.id}`);
  if (!place.loc) fail('story', `place.${place.id}: байрлалын хэлбэр байхгүй`);
  if (place.id === 'steppe' && /mountain|уул/i.test(place.asset)) {
    fail('story', 'place.steppe: талд уулын зураг хэрэглэж болохгүй');
  }
});
STORY_HEROES.forEach((h) => needAsset(h.asset, `hero.${h.id}`));
STORY_EVENTS.forEach((e) => {
  needAsset(e.asset, `event.${e.id}`);
  if (!['outside', 'home'].includes(e.end)) fail('story', `event.${e.id}: end талбар буруу`);
});

stories.forEach(({ hero, place, event, lines }) => {
  const where = `story/${hero.id}×${place.id}×${event.id}`;
  const text = normalize(lines.join(' '));

  if (lines.length > 3) fail('story', `${where}: ${lines.length} өгүүлбэр`);
  lines.forEach((line, i) => {
    const count = words(line).length;
    if (count > 8) fail('story', `${where}[${i}]: ${count} үг — «${line}»`);
    if (sentences(line).length > 1) fail('story', `${where}[${i}]: нэг мөрөнд олон өгүүлбэр`);
    if (!/[.!?…]$/.test(line)) fail('story', `${where}[${i}]: цэг байхгүй`);
    if (!/^[А-ЯӨҮЁ]/.test(line)) fail('story', `${where}[${i}]: том үсгээр эхлээгүй`);
    if (line.includes('  ')) fail('story', `${where}[${i}]: давхар зай`);
  });

  const moves = (text.match(/гэртээ/g) ?? []).length;
  if (moves > 1) fail('story', `${where}: «гэртээ» ${moves} удаа — нэг л байрлалын өөрчлөлт байх ёстой`);
  if (text.includes('далай дээр')) fail('story', `${where}: «далай дээр» — «далай дэргэд» байх ёстой`);

  // Дүр, газар, үйл явдал гурвуулаа текстид тусгалаа олсон байх ёстой.
  if (!text.includes(hero.subject)) fail('story', `${where}: дүр (${hero.subject}) текстэд байхгүй`);
  if (!text.includes(place.loc)) fail('story', `${where}: газар (${place.loc}) текстэд байхгүй`);
});

/* ---------- 6. Дуу = дэлгэц (mp3 бүр байгаа) ---------- */

const speech = collectSpeech();
let missingAudio = 0;
for (const text of speech) {
  splitText(text).forEach((part) => {
    const file = speechFile(part);
    if (!fs.existsSync(file) || fs.statSync(file).size < 1000) {
      missingAudio += 1;
      if (missingAudio <= 12) fail('speech', `mp3 байхгүй: «${part.slice(0, 60)}» → ${file}`);
    }
  });
}
if (missingAudio > 12) fail('speech', `нийт ${missingAudio} дуу дутуу — bun run tts:generate`);

/* ---------- 7. Гарын авлага ---------- */

const guidePath = 'public/guide.md';
if (fs.existsSync(guidePath)) {
  const guide = fs.readFileSync(guidePath, 'utf8');
  // Хариултын нэр + ✓ гэсэн хэв маяг = гарын авлага хуучин төлөвийг дүрсэлж байна.
  ['Баяртай ✓', 'Гунигтай ✓', 'Уучлаарай ✓', 'Баярлалаа ✓', 'Талх ✓', 'Алх ✓', 'Эмчийн хэрэгсэл ✓'].forEach(
    (stale) => {
      if (guide.includes(stale)) fail('guide', `гарын авлагад хариултын товч дээр «${stale}» гэж бичсэн`);
    },
  );
  ['2 сонголт', '3 сонголт'].forEach((needle) => {
    if (!guide.includes(needle)) fail('guide', `гарын авлагад «${needle}» дүрэм байхгүй`);
  });
  PLACES.forEach((place) => {
    if (!guide.includes(place.name)) fail('guide', `гарын авлагад «${place.name}» газар байхгүй`);
  });
}

/* ---------- Дүгнэлт ---------- */

if (errors.length) {
  console.error(`\n✗ Агуулгын шалгалт: ${errors.length} алдаа\n`);
  errors.forEach((error) => console.error('  ' + error));
  console.error('\nBuild зогслоо. Дээрх алдааг зассаны дараа дахин ажиллуулна уу.\n');
  process.exit(1);
}

console.log(`✓ Агуулгын шалгалт OK — ${speech.length} дуу, ${stories.length} үлгэр, ${rounds.length} хайлт`);
