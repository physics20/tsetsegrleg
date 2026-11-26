import { sfx, speak } from '../audio.js';
import { burst } from '../effects.js';

const COLORS = [
  { id: 'red', hex: '#ff8a7a', name: 'Улаан' },
  { id: 'orange', hex: '#ffb35c', name: 'Улбар шар' },
  { id: 'yellow', hex: '#ffd166', name: 'Шар' },
  { id: 'green', hex: '#74c69d', name: 'Ногоон' },
  { id: 'blue', hex: '#7eb8f7', name: 'Цэнхэр' },
  { id: 'purple', hex: '#b39ddb', name: 'Ягаан' },
];

const PARTS = ['stem', 'leaf1', 'leaf2', 'pot', 'petal1', 'petal2', 'petal3', 'petal4', 'petal5', 'center'];

export function startColoring(api) {
  let active = COLORS[0];
  const painted = new Set();

  api.progress(0, PARTS.length);

  api.content(`
    <div class="prompt-row">
      <div class="prompt-copy">
        <p class="round-tag">Бүтээлч</p>
        <p class="prompt">Өнгөө сонгоод цэцгийг буд.</p>
      </div>
      <button class="icon-btn speak" type="button" data-say aria-label="Дахин сонсох">🔊</button>
    </div>

    <div class="coloring">
      <svg viewBox="0 0 320 330" role="img" aria-label="Будах цэцэг">
        <defs>
          <linearGradient id="color-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#e8f7ff" />
            <stop offset="1" stop-color="#fffdf6" />
          </linearGradient>
        </defs>
        <rect x="0" y="0" width="320" height="330" fill="url(#color-sky)" />
        <circle cx="268" cy="52" r="20" fill="#ffe08a" />
        <circle cx="268" cy="52" r="29" fill="#ffe08a" opacity="0.25" />
        <ellipse cx="66" cy="60" rx="26" ry="10" fill="#ffffff" opacity="0.9" />
        <ellipse cx="88" cy="66" rx="19" ry="8" fill="#ffffff" opacity="0.85" />
        <path d="M0 292 Q70 276 150 292 T320 288 V330 H0 Z" fill="#d9f0c4" />
        <path d="M24 308 l4 -11 M28 308 l6 -8 M292 302 l4 -11 M296 302 l6 -8" stroke="#9ed486" stroke-width="3" stroke-linecap="round" fill="none" />

        <rect class="paint" data-part="stem" x="155" y="150" width="10" height="120" rx="5" fill="#ffffff" stroke="#3a3546" stroke-width="5" />
        <ellipse class="paint" data-part="leaf1" cx="132" cy="212" rx="30" ry="15" transform="rotate(-24 132 212)" fill="#ffffff" stroke="#3a3546" stroke-width="5" />
        <ellipse class="paint" data-part="leaf2" cx="190" cy="232" rx="30" ry="15" transform="rotate(24 190 232)" fill="#ffffff" stroke="#3a3546" stroke-width="5" />
        <path class="paint" data-part="pot" d="M108 266 L212 266 L198 314 L122 314 Z" fill="#ffffff" stroke="#3a3546" stroke-width="5" stroke-linejoin="round" />

        <circle class="paint" data-part="petal1" cx="160" cy="74" r="28" fill="#ffffff" stroke="#3a3546" stroke-width="5" />
        <circle class="paint" data-part="petal2" cx="207" cy="106" r="28" fill="#ffffff" stroke="#3a3546" stroke-width="5" />
        <circle class="paint" data-part="petal3" cx="190" cy="158" r="28" fill="#ffffff" stroke="#3a3546" stroke-width="5" />
        <circle class="paint" data-part="petal4" cx="130" cy="158" r="28" fill="#ffffff" stroke="#3a3546" stroke-width="5" />
        <circle class="paint" data-part="petal5" cx="113" cy="106" r="28" fill="#ffffff" stroke="#3a3546" stroke-width="5" />
        <circle class="paint" data-part="center" cx="160" cy="118" r="31" fill="#ffffff" stroke="#3a3546" stroke-width="5" />

        <circle cx="160" cy="118" r="9" fill="#3a3546" opacity="0.15" />
      </svg>

      <div class="palette" id="palette">
        ${COLORS.map(
          (c, i) => `
          <button class="swatch${i === 0 ? ' active' : ''}" type="button" data-color="${c.id}"
            style="background:${c.hex}" aria-label="${c.name}"></button>`,
        ).join('')}
      </div>
    </div>

    <div class="feedback" id="feedback" role="status" aria-live="polite"></div>
  `);

  const feedback = (text, kind) => {
    const el = api.root.querySelector('#feedback');
    el.className = `feedback show ${kind}`;
    el.innerHTML = `<p>${text}</p>`;
  };

  api.root.querySelector('[data-say]').addEventListener('click', () => {
    speak('Өнгөө сонгоод цэцгийг буд.');
  });

  api.root.querySelectorAll('[data-color]').forEach((btn) => {
    btn.addEventListener('click', () => {
      active = COLORS.find((c) => c.id === btn.dataset.color);
      api.root.querySelectorAll('[data-color]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      sfx('tap');
      speak(active.name);
    });
  });

  api.root.querySelectorAll('[data-part]').forEach((region) => {
    region.addEventListener('click', () => {
      region.setAttribute('fill', active.hex);
      sfx('tap');
      api.progress(painted.size, PARTS.length);

      if (!painted.has(region.dataset.part)) {
        painted.add(region.dataset.part);
        api.star();
        api.progress(painted.size, PARTS.length);
        feedback(`${active.name} өнгө орлоо.`, 'good');
      }

      if (painted.size === PARTS.length) {
        sfx('win');
        burst(api.root.querySelector('.coloring svg'));
        feedback('Цэцэг бэлэн боллоо! Сайн байна.', 'good');
        speak('Цэцэг бэлэн боллоо. Сайн байна.');
        setTimeout(() => api.finish({ correct: PARTS.length, total: PARTS.length }), 2000);
      }
    });
  });

  speak('Өнгөө сонгоод цэцгийг буд.');
}
