import { sfx, speak } from '../audio.js';
import { burst } from '../effects.js';
import { pic } from '../illustrations.js';

const PARTS = [
  { id: 'walls', step: 1, emoji: '🧱', name: 'Хана', msg: 'Эхлээд ханаа босгоё.' },
  { id: 'uni', step: 2, emoji: '🪵', name: 'Унь', msg: 'Одоо уньгаа тавья.' },
  { id: 'cover', step: 3, emoji: '☁️', name: 'Бүрээс', msg: 'Дараа нь бүрээсээ татъя.' },
  { id: 'tonoo', step: 4, emoji: '⭕', name: 'Тооно', msg: 'Тооноо орой дээр тавья.' },
  { id: 'door', step: 5, emoji: '🚪', name: 'Үүд', msg: 'Эцэст нь үүдээ хийе.' },
];

function shuffled(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function startGer(api) {
  let step = 1;
  let locked = false;

  api.progress(0, PARTS.length);

  api.content(`
    <div class="prompt-row">
      <div class="prompt-copy">
        <p class="round-tag">Монгол ахуй</p>
        <p class="prompt">Гэрээ зөв дарааллаар босгоё.</p>
      </div>
      <button class="icon-btn speak" type="button" data-say aria-label="Дахин сонсох">🔊</button>
    </div>

    <div class="ger-stage">
      <svg viewBox="0 0 320 280" role="img" aria-label="Гэр">
        <defs>
          <linearGradient id="ger-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#d7efff" />
            <stop offset="0.62" stop-color="#f2fbff" />
            <stop offset="1" stop-color="#eafaf0" />
          </linearGradient>
          <linearGradient id="ger-ground" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#cdeeb4" />
            <stop offset="1" stop-color="#b6e29b" />
          </linearGradient>
        </defs>

        <rect x="0" y="0" width="320" height="280" fill="url(#ger-sky)" />
        <circle cx="268" cy="46" r="21" fill="#ffe08a" />
        <circle cx="268" cy="46" r="30" fill="#ffe08a" opacity="0.25" />
        <ellipse cx="74" cy="52" rx="26" ry="10" fill="#ffffff" opacity="0.9" />
        <ellipse cx="96" cy="58" rx="20" ry="8" fill="#ffffff" opacity="0.9" />
        <ellipse cx="204" cy="34" rx="18" ry="7" fill="#ffffff" opacity="0.75" />

        <path d="M0 196 Q60 160 122 192 T320 184 V280 H0 Z" fill="#dff4e8" />
        <path d="M0 206 Q70 180 150 208 T320 198 V280 H0 Z" fill="url(#ger-ground)" />
        <path d="M22 250 l4 -12 M26 250 l6 -9 M262 244 l4 -12 M266 244 l6 -9 M292 252 l4 -10" stroke="#93cf7e" stroke-width="3" stroke-linecap="round" fill="none" opacity="0.85" />
        <ellipse cx="160" cy="243" rx="120" ry="14" fill="#8fc97c" opacity="0.35" />

        <g id="p-walls" class="ger-part">
          <path d="M72 220 L72 152 Q160 128 248 152 L248 220 Z" fill="#fdf7ea" stroke="#3a3546" stroke-width="6" stroke-linejoin="round" />
          <path d="M78 214 L78 158 M100 214 V150 M122 214 V144 M144 214 V140 M176 214 V140 M198 214 V144 M220 214 V150 M242 214 V158" stroke="#e6d7bd" stroke-width="3" stroke-linecap="round" />
          <path d="M74 176 Q160 156 246 176 M74 196 Q160 176 246 196" stroke="#efe3cd" stroke-width="3" fill="none" />
        </g>

        <g id="p-uni" class="ger-part" fill="none" stroke="#3a3546" stroke-width="5" stroke-linecap="round">
          <path d="M66 152 L160 86 L254 152" />
          <path d="M96 146 L160 86" />
          <path d="M122 140 L160 86" />
          <path d="M198 140 L160 86" />
          <path d="M224 146 L160 86" />
        </g>

        <g id="p-cover" class="ger-part">
          <path d="M52 156 Q160 38 268 156 Q160 128 52 156 Z" fill="#fff6dd" fill-opacity="0.92" stroke="#3a3546" stroke-width="6" stroke-linejoin="round" />
          <path d="M70 148 Q160 96 250 148" fill="none" stroke="#e3c98f" stroke-width="4" />
          <path d="M84 140 Q160 104 236 140" fill="none" stroke="#f0dcae" stroke-width="3" />
        </g>

        <g id="p-tonoo" class="ger-part">
          <circle cx="160" cy="86" r="23" fill="#ffe9a8" stroke="#3a3546" stroke-width="6" />
          <path d="M160 66 V106 M140 86 H180 M146 72 L174 100 M174 72 L146 100" stroke="#3a3546" stroke-width="4" stroke-linecap="round" />
        </g>

        <g id="p-door" class="ger-part">
          <path d="M134 220 L134 180 Q160 164 186 180 L186 220 Z" fill="#f2a65a" stroke="#3a3546" stroke-width="6" stroke-linejoin="round" />
          <path d="M152 220 V180 M168 220 V180" stroke="#d9843a" stroke-width="3" />
          <circle cx="176" cy="200" r="4" fill="#3a3546" />
        </g>
      </svg>
    </div>

    <div class="ger-tray" id="tray">
      ${shuffled(PARTS)
        .map(
          (p) => `
        <button class="part-btn" type="button" data-part="${p.id}">
          <span class="part-emoji">${pic(p.emoji)}</span>
          <span>${p.name}</span>
        </button>`,
        )
        .join('')}
    </div>

    <div class="feedback" id="feedback" role="status" aria-live="polite"></div>
  `);

  const feedback = (text, kind) => {
    const el = api.root.querySelector('#feedback');
    el.className = `feedback show ${kind}`;
    el.innerHTML = `<p>${text}</p>`;
  };

  const reveal = (id) => api.root.querySelector(`#p-${id}`)?.classList.add('on');

  api.root.querySelector('[data-say]').addEventListener('click', () => {
    speak('Гэрээ зөв дарааллаар босгоё. Эхлээд хана, дараа нь унь, бүрээс, тооно, үүд.');
  });

  api.root.querySelectorAll('[data-part]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (locked) return;
      const part = PARTS.find((p) => p.id === btn.dataset.part);
      if (part.step === step) {
        reveal(part.id);
        burst(btn);
        btn.classList.add('used');
        btn.disabled = true;
        step += 1;
        api.star();
        sfx('ok');
        feedback(`${part.name} бэлэн боллоо.`, 'good');
        speak(`${part.name} бэлэн боллоо.`);

        if (step > PARTS.length) {
          locked = true;
          sfx('win');
          feedback('Гэр бэлэн боллоо! Сайн байна.', 'good');
          speak('Гэр бэлэн боллоо! Сайн байна.');
          setTimeout(() => api.finish({ correct: PARTS.length, total: PARTS.length }), 1800);
        }
      } else {
        sfx('nope');
        btn.classList.add('shake');
        setTimeout(() => btn.classList.remove('shake'), 500);
        const need = PARTS.find((p) => p.step === step);
        feedback(need.msg, 'bad');
        speak(need.msg);
      }
    });
  });

  speak('Гэрээ зөв дарааллаар босгоё.');
}
