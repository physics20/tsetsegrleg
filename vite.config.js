import { defineConfig, loadEnv } from 'vite';
import fs from 'node:fs';
import path from 'node:path';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

// Монгол хэлний neural хоолой (Azure-ийн mn-MN-BataaNeural, Edge-ийн Read Aloud API-аар).
const VOICE = 'mn-MN-BataaNeural';
const AUDIO_DIR = path.resolve(process.cwd(), 'public/audio');
const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta';

export function hashText(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export function escapeXml(text) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export async function synthesize(text) {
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

/* ---------------- Gemini ---------------- */

const ANIMAL_PROMPT = `You classify a young child's paper drawing for a Mongolian kindergarten animation app.
Look at the photo of the paper. Identify the ONE main animal the child drew.
Ignore the paper, table, hands, shadows and any decorative scribbles; judge only the animal.
Treat interior details as part of the animal even when they are pale: eyes, nose, mouth, whiskers, stripes, spots, blush, light belly colours — a light-coloured fill is NOT background.
Choose exactly one kind from: fish, bird, dog, cat, rabbit, horse, cow, sheep, duck, butterfly, bear, fox, frog, turtle, other.
Also give the animal's name in Mongolian (Cyrillic, one or two words) in nameMn.
Also pick the animal's natural habitat in habitat: one of "water", "meadow", "forest".
If you cannot see an animal drawing, use kind "other", an empty nameMn and habitat "meadow".
Reply with JSON only, no markdown: {"kind":"...","nameMn":"...","habitat":"meadow","confidence":0.0,"note":"short reason in Mongolian"}`;

function readJsonBody(req, limit = 8 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(new Error('too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'));
      } catch {
        reject(new Error('bad json'));
      }
    });
    req.on('error', reject);
  });
}

function parseDataUrl(value) {
  const match = /^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=\s]+)$/.exec(String(value || ''));
  if (!match) return null;
  return { mimeType: match[1] === 'image/jpg' ? 'image/jpeg' : match[1], data: match[2].replace(/\s/g, '') };
}

// Gemini заримдаа JSON-ийн хойно нэмэлт текст бичдэг тул эхний бүтэн объектыг авна.
function extractJson(text) {
  const clean = String(text || '').replace(/```json/gi, '').replace(/```/g, '');
  const start = clean.indexOf('{');
  if (start < 0) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = start; i < clean.length; i += 1) {
    const ch = clean[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === '{') depth += 1;
    else if (ch === '}') {
      depth -= 1;
      if (depth === 0) {
        try {
          return JSON.parse(clean.slice(start, i + 1));
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

function geminiApi(env) {
  const key = env.GEMINI_API_KEY || env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY || '';
  const visionModels = [
    env.GEMINI_VISION_MODEL,
    'gemini-2.5-flash-lite',
    'gemini-3.5-flash',
  ].filter(Boolean);
  const videoModel = env.GEMINI_VIDEO_MODEL || '';

  const call = async (model, body) => {
    const res = await fetch(`${GEMINI_BASE}/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const error = new Error(data?.error?.message || `Gemini ${res.status}`);
      error.status = res.status;
      throw error;
    }
    return data;
  };

  return { key, visionModels, videoModel, call };
}

function geminiPlugin(env) {
  const api = geminiApi(env);

  const classify = async ({ image }) => {
    if (!api.key) {
      const error = new Error('GEMINI_API_KEY тохируулаагүй байна.');
      error.status = 503;
      throw error;
    }
    const data = parseDataUrl(image);
    if (!data) {
      const error = new Error('Зургийг уншиж чадсангүй.');
      error.status = 400;
      throw error;
    }
    if (data.data.length > 7 * 1024 * 1024) {
      const error = new Error('Зураг хэт том байна.');
      error.status = 413;
      throw error;
    }

    const body = {
      contents: [
        {
          parts: [
            { inlineData: { mimeType: data.mimeType, data: data.data } },
            { text: ANIMAL_PROMPT },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.1,
        maxOutputTokens: 220,
        responseMimeType: 'application/json',
      },
    };

    let lastError = null;
    for (const model of [...new Set(api.visionModels)]) {
      for (let attempt = 0; attempt < 2; attempt += 1) {
        try {
          const data2 = await api.call(model, body);
          const text = (data2.candidates?.[0]?.content?.parts || [])
            .map((part) => part.text || '')
            .join('');
          const parsed = extractJson(text) || {};
          const kinds = ['fish', 'bird', 'dog', 'cat', 'rabbit', 'horse', 'cow', 'sheep', 'duck', 'butterfly', 'bear', 'fox', 'frog', 'turtle', 'other'];
          const kind = kinds.includes(parsed.kind) ? parsed.kind : 'other';
          const habitats = ['water', 'meadow', 'forest'];
          return {
            kind,
            habitat: habitats.includes(parsed.habitat) ? parsed.habitat : '',
            nameMn: String(parsed.nameMn || '').slice(0, 40),
            confidence: Number(parsed.confidence) || 0,
            note: String(parsed.note || '').slice(0, 160),
            model,
          };
        } catch (err) {
          lastError = err;
          if (err.status !== 429 && err.status !== 503) break;
          await new Promise((resolve) => setTimeout(resolve, 700));
        }
      }
    }
    const error = new Error(lastError?.message || 'Gemini хариу өгсөнгүй.');
    error.status = lastError?.status || 502;
    throw error;
  };

  return {
    name: 'misheel-gemini',
    configureServer(server) {
      server.middlewares.use('/api/animal', async (req, res) => {
        const pathName = (req.url || '/').split('?')[0] || '/';
        const send = (code, payload) => {
          res.statusCode = code;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify(payload));
        };

        if (req.method !== 'POST') {
          send(405, { error: 'POST л зөвшөөрнө.' });
          return;
        }

        try {
          const body = await readJsonBody(req);

          if (pathName === '/clip' || pathName === '/clip/status') {
            if (!api.videoModel) {
              send(200, {
                available: false,
                reason: 'AI видео модель тохируулаагүй байна. GEMINI_VIDEO_MODEL орчны хувьсагчид Veo моделийн нэр өгвөл ажиллана.',
              });
              return;
            }

            if (pathName === '/clip/status') {
              const operation = String(body.operation || '');
              if (!/^[A-Za-z0-9/_.-]+$/.test(operation)) {
                send(400, { error: 'Үйлдлийн нэр буруу.' });
                return;
              }
              const result = await fetch(`${GEMINI_BASE}/${operation}`, {
                headers: { 'x-goog-api-key': api.key },
              });
              send(result.status, await result.json());
              return;
            }

            const image = parseDataUrl(body.image);
            if (!image) {
              send(400, { error: 'Зураг буруу байна.' });
              return;
            }
            const started = await fetch(`${GEMINI_BASE}/models/${api.videoModel}:predictLongRunning`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', 'x-goog-api-key': api.key },
              body: JSON.stringify({
                instances: [
                  {
                    prompt: `Animate this child's paper drawing of a ${body.kind || 'animal'} with a simple, gentle, looping motion. Keep the drawing's own colors and lines, plain background.`,
                    image: { bytesBase64Encoded: image.data, mimeType: image.mimeType },
                  },
                ],
              }),
            });
            send(started.status, await started.json());
            return;
          }

          send(200, await classify(body));
        } catch (err) {
          send(err.status || 500, { error: err.message || 'Алдаа гарлаа.' });
        }
      });
    },
  };
}

/* ---------------- Монгол хоолой ---------------- */

/**
 * /api/tts?text=... — монгол хоолойгоор уншиж, MP3 буцаана.
 * Үүссэн дууг public/audio/<hash>.mp3 болгон хадгалж, дараа нь шууд өгнө.
 */
function mongolianTts() {
  const pending = new Map();

  return {
    name: 'misheel-mongolian-tts',
    configureServer(server) {
      server.middlewares.use('/api/tts', async (req, res) => {
        const url = new URL(req.url, 'http://localhost');
        const text = (url.searchParams.get('text') || '').replace(/\s+/g, ' ').trim().slice(0, 300);

        if (!text) {
          res.statusCode = 400;
          res.end('missing text');
          return;
        }

        const hash = hashText(text);
        const file = path.join(AUDIO_DIR, `${hash}.mp3`);

        const send = (buffer) => {
          res.setHeader('Content-Type', 'audio/mpeg');
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          res.end(buffer);
        };

        try {
          if (fs.existsSync(file)) {
            send(fs.readFileSync(file));
            return;
          }

          let job = pending.get(hash);
          if (!job) {
            job = (async () => {
              fs.mkdirSync(AUDIO_DIR, { recursive: true });
              const buffer = await synthesize(text);
              if (buffer.length > 1000) fs.writeFileSync(file, buffer);
              return buffer;
            })().finally(() => pending.delete(hash));
            pending.set(hash, job);
          }

          send(await job);
        } catch {
          res.statusCode = 502;
          res.end('tts error');
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const rawBase = process.env.PAGES_BASE || '/';
  const base = rawBase === '/' ? '/' : `/${rawBase.replace(/^\/+|\/+$/g, '')}/`;

  return {
    // GitHub Pages нь төслийг /tsetsegrleg/ дэд замд үйлчилдэг.
    // Локал dev/build дээр үндсэн "/" хэвээр байна.
    base,
    plugins: [mongolianTts(), geminiPlugin(env)],
    server: { host: '127.0.0.1' },
  };
});
