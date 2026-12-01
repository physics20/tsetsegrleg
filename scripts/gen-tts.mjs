// Дэлгэцэнд гарч, чанга хэлэгдэх БҮХ текстийг mn-MN-BataaNeural хоолойгоор
// урьдчилан уншуулж, public/audio/<hash>.mp3 болгон хадгална.
//
// Жагсаалтыг scripts/lib/speech.mjs цуглуулна — validate-content.mjs мөн
// ЯГ энэ жагсаалтаар mp3 байгаа эсэхийг шалгадаг (дуу = дэлгэц).
//
// Ажиллуулах: bun run tts:generate

import fs from 'node:fs';
import path from 'node:path';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

import { VOICE, collectSpeech, hashText } from './lib/speech.mjs';

const OUT = path.resolve(process.cwd(), 'public/audio');
const CONCURRENCY = 3;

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

const list = collectSpeech();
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
if (failed) process.exit(1);
