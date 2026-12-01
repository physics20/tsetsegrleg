// Дуу: монгол neural хоолой (mn-MN-BataaNeural) + төхөөрөмжийн хоолойн нөөц.

import { speakMongolian, stopTts } from './tts.js';

const SOUND_KEY = 'misheel-sound';
let enabled = localStorage.getItem(SOUND_KEY) !== 'off';
let ctx = null;
let speakToken = 0;
let remoteFails = 0;

export function soundOn() {
  return enabled;
}

export function toggleSound() {
  enabled = !enabled;
  try {
    localStorage.setItem(SOUND_KEY, enabled ? 'on' : 'off');
  } catch {
    /* storage хаалттай */
  }
  if (!enabled) {
    stopAnimal();
    try {
      window.speechSynthesis.cancel();
    } catch {
      /* яриа дэмжигдэхгүй */
    }
  } else {
    sfx('tap');
  }
  return enabled;
}

function ensureCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
}

function tone(freq, at, dur, gain = 0.07, type = 'sine') {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  amp.gain.setValueAtTime(0.0001, at);
  amp.gain.exponentialRampToValueAtTime(gain, at + 0.02);
  amp.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(at);
  osc.stop(at + dur + 0.05);
}

export function sfx(kind) {
  if (!enabled) return;
  ensureCtx();
  if (!ctx) return;
  const t = ctx.currentTime;
  if (kind === 'tap') tone(540, t, 0.09, 0.05, 'triangle');
  if (kind === 'ok') {
    tone(659, t, 0.12);
    tone(880, t + 0.09, 0.16);
  }
  if (kind === 'nope') {
    tone(330, t, 0.16, 0.05);
    tone(262, t + 0.12, 0.2, 0.045);
  }
  if (kind === 'win') {
    tone(523, t, 0.12);
    tone(659, t + 0.1, 0.12);
    tone(784, t + 0.2, 0.12);
    tone(1047, t + 0.3, 0.32);
  }
}

function voiceList() {
  try {
    return window.speechSynthesis?.getVoices?.() || [];
  } catch {
    return [];
  }
}

const CYRILLIC = {
  а: 'a',
  б: 'b',
  в: 'v',
  г: 'g',
  д: 'd',
  е: 'ye',
  ё: 'yo',
  ж: 'j',
  з: 'z',
  и: 'i',
  й: 'i',
  к: 'k',
  л: 'l',
  м: 'm',
  н: 'n',
  о: 'o',
  ө: 'u',
  п: 'p',
  р: 'r',
  с: 's',
  т: 't',
  у: 'u',
  ү: 'u',
  ф: 'f',
  х: 'kh',
  ц: 'ts',
  ч: 'ch',
  ш: 'sh',
  щ: 'shch',
  ъ: '',
  ы: 'y',
  ь: '',
  э: 'e',
  ю: 'yu',
  я: 'ya',
};

// Монгол хоолойгүй төхөөрөмжид ч үг сонсогдохын тулд кириллийг латин галиг руу шилжүүлнэ.
export function toLatin(text) {
  return String(text).replace(/[А-Яа-яӨөҮүЁё]/g, (ch) => {
    const lower = ch.toLowerCase();
    const latin = CYRILLIC[lower];
    if (latin === undefined) return ch;
    return ch === lower ? latin : latin.charAt(0).toUpperCase() + latin.slice(1);
  });
}

// Монгол хоолойг lang (mn, mn-MN) эсвэл нэрээр (Mongolian) хайна.
export function matchMongolianVoice(voices) {
  const list = Array.isArray(voices) ? voices : voiceList();
  return (
    list.find((v) => /^mn([-_]|$)/i.test(v.lang || '')) ||
    list.find((v) => /mongol/i.test(`${v.name || ''} ${v.voiceURI || ''}`)) ||
    null
  );
}

export function hasMongolianVoice() {
  return Boolean(matchMongolianVoice());
}

// Монгол хоолой байхгүй үед хэрэглэх дуу хоолой.
export function fallbackVoice(voices) {
  const list = Array.isArray(voices) ? voices : voiceList();
  return (
    list.find((v) => /^en[-_]US/i.test(v.lang || '')) ||
    list.find((v) => /^en([-_]|$)/i.test(v.lang || '')) ||
    list.find((v) => v.localService) ||
    list[0] ||
    null
  );
}

export function stopSpeech() {
  speakToken += 1;
  stopAnimal();
  stopTts();
  try {
    window.speechSynthesis?.cancel();
  } catch {
    /* яриа дэмжигдэхгүй */
  }
}

// Эхлээд монгол neural хоолойгоор уншина; болохгүй бол төхөөрөмжийн хоолой.
export function speak(text) {
  if (!enabled || !text) return;
  stopSpeech();
  const token = speakToken;

  if (remoteFails < 3) {
    speakMongolian(text)
      .then(() => {
        remoteFails = 0;
      })
      .catch(() => {
        remoteFails += 1;
        if (token === speakToken && enabled) speakFallback(text);
      });
    return;
  }

  speakFallback(text);
}

function speakFallback(text) {
  if (!enabled || !text) return;
  const synth = window.speechSynthesis;
  if (!synth) return;

  const token = ++speakToken;

  const say = (voices) => {
    if (token !== speakToken || !enabled) return;

    const mnVoice = matchMongolianVoice(voices);
    const voice = mnVoice || fallbackVoice(voices);
    // Монгол хоолойгүй бол англи хоолойд латин галигаар уншуулна.
    const body = mnVoice ? String(text) : toLatin(text);

    try {
      synth.cancel();
      synth.resume?.();
    } catch {
      /* яриа дэмжигдэхгүй */
    }

    const utter = () => {
      if (token !== speakToken || !enabled) return;
      try {
        const u = new SpeechSynthesisUtterance(body);
        u.lang = mnVoice ? 'mn-MN' : voice?.lang || 'en-US';
        u.rate = mnVoice ? 0.92 : 0.86;
        u.pitch = 1.08;
        u.volume = 1;
        if (voice) u.voice = voice;

        let started = false;
        u.onstart = () => {
          started = true;
        };
        synth.speak(u);

        // Chrome заримдаа чимээгүй өнгөрдөг — эхлээгүй бол дахин оролдоно.
        setTimeout(() => {
          if (started || token !== speakToken || !enabled) return;
          if (synth.speaking || synth.pending) return;
          try {
            const retry = new SpeechSynthesisUtterance(body);
            retry.lang = u.lang;
            retry.rate = u.rate;
            retry.pitch = u.pitch;
            if (voice) retry.voice = voice;
            synth.speak(retry);
          } catch {
            /* яриа дэмжигдэхгүй */
          }
        }, 450);
      } catch {
        /* яриа дэмжигдэхгүй бол зүгээр */
      }
    };

    // cancel()-ийн дараа шууд speak() хийвэл Chrome алгасдаг.
    setTimeout(utter, 60);
  };

  const voices = voiceList();
  if (voices.length) {
    say(voices);
    return;
  }

  // Chrome хоолойн жагсаалтыг хоцроод өгдөг — жагсаалт ирмэгц уншина.
  let done = false;
  const run = () => {
    if (done) return;
    done = true;
    try {
      synth.removeEventListener?.('voiceschanged', run);
    } catch {
      /* яриа дэмжигдэхгүй */
    }
    say(voiceList());
  };
  try {
    synth.addEventListener?.('voiceschanged', run);
  } catch {
    /* яриа дэмжигдэхгүй */
  }
  setTimeout(run, 600);
}

// Эхний хүрэлтээр яриаг нээж өгнө (Chrome-ийн autoplay дүрэм).
if (typeof document !== 'undefined') {
  const unlock = () => {
    try {
      const synth = window.speechSynthesis;
      if (!synth) return;
      synth.resume?.();
      const u = new SpeechSynthesisUtterance(' ');
      u.volume = 0;
      synth.speak(u);
    } catch {
      /* яриа дэмжигдэхгүй */
    }
  };
  document.addEventListener('pointerdown', unlock, { once: true });
  document.addEventListener('keydown', unlock, { once: true });
}

// Амьтны дуу: эхлээд бодит бичлэг, тоглож чадахгүй бол доорх синтез.
const ANIMAL_CLIPS = {
  cow: '/audio/animals/cow.ogg',
  cat: '/audio/animals/cat.ogg',
  dog: '/audio/animals/dog.ogg',
  bird: '/audio/animals/bird.mp3',
};
const clips = new Map();
let clipNow = null;

function clip(kind) {
  const src = ANIMAL_CLIPS[kind];
  if (!src || typeof Audio === 'undefined') return null;
  let el = clips.get(kind);
  if (!el) {
    el = new Audio(src);
    el.preload = 'auto';
    el.volume = 0.9;
    clips.set(kind, el);
  }
  return el;
}

Object.keys(ANIMAL_CLIPS).forEach((kind) => clip(kind));

export function stopAnimal() {
  if (!clipNow) return;
  clipNow.pause();
  clipNow = null;
}

function playClip(kind) {
  const el = clip(kind);
  if (!el) return false;
  if (clipNow && clipNow !== el) clipNow.pause();
  clipNow = el;
  try {
    el.currentTime = 0;
  } catch {
    /* мета ачаалагдаагүй */
  }
  const playing = el.play();
  if (playing && typeof playing.catch === 'function') {
    playing.catch(() => {
      if (clipNow === el) clipNow = null;
      synthAnimal(kind);
    });
  }
  return true;
}

export function playAnimal(kind) {
  if (!enabled) return;
  if (playClip(kind)) return;
  synthAnimal(kind);
}

// Бичлэг ачаалагдахгүй (офлайн гэх мэт) үед хэрэглэх ойролцоо синтез.
function synthAnimal(kind) {
  ensureCtx();
  if (!ctx) return;
  const t = ctx.currentTime;

  const voice = (type, from, to, dur, gain) => {
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t);
    if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.exponentialRampToValueAtTime(gain, t + 0.05);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  };

  if (kind === 'cow') voice('sawtooth', 155, 96, 0.85, 0.07);
  if (kind === 'cat') voice('sine', 480, 720, 0.5, 0.08);
  if (kind === 'dog') {
    voice('square', 240, 180, 0.14, 0.05);
    setTimeout(() => {
      if (!ctx) return;
      const t2 = ctx.currentTime;
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(240, t2);
      osc.frequency.exponentialRampToValueAtTime(170, t2 + 0.16);
      amp.gain.setValueAtTime(0.0001, t2);
      amp.gain.exponentialRampToValueAtTime(0.05, t2 + 0.03);
      amp.gain.exponentialRampToValueAtTime(0.0001, t2 + 0.18);
      osc.connect(amp).connect(ctx.destination);
      osc.start(t2);
      osc.stop(t2 + 0.22);
    }, 220);
  }
  if (kind === 'bird') {
    voice('sine', 1200, 1700, 0.12, 0.05);
    setTimeout(() => {
      if (!ctx) return;
      const t3 = ctx.currentTime;
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1400, t3);
      osc.frequency.exponentialRampToValueAtTime(1900, t3 + 0.1);
      amp.gain.setValueAtTime(0.0001, t3);
      amp.gain.exponentialRampToValueAtTime(0.05, t3 + 0.02);
      amp.gain.exponentialRampToValueAtTime(0.0001, t3 + 0.14);
      osc.connect(amp).connect(ctx.destination);
      osc.start(t3);
      osc.stop(t3 + 0.18);
    }, 180);
  }
}
