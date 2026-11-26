const SPARKS = ['⭐', '✨', '💛', '🌟', '🎉'];
const CONFETTI = ['⭐', '✨', '🎈', '💛', '🌟', '🎊', '🎉'];

function reduceMotion() {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export function burst(target, count = 10) {
  if (reduceMotion()) return;

  const rect = target?.getBoundingClientRect?.();
  const x = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
  const y = rect ? rect.top + rect.height / 2 : window.innerHeight / 2;

  for (let i = 0; i < count; i += 1) {
    const spark = document.createElement('span');
    spark.className = 'spark';
    spark.textContent = SPARKS[i % SPARKS.length];
    spark.setAttribute('aria-hidden', 'true');

    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const distance = 46 + Math.random() * 86;

    spark.style.left = `${x}px`;
    spark.style.top = `${y}px`;
    spark.style.setProperty('--dx', `${Math.cos(angle) * distance}px`);
    spark.style.setProperty('--dy', `${Math.sin(angle) * distance}px`);
    spark.style.animationDelay = `${Math.random() * 90}ms`;

    document.body.appendChild(spark);
    setTimeout(() => spark.remove(), 1300);
  }
}

export function confetti(count = 34) {
  if (reduceMotion()) return;

  for (let i = 0; i < count; i += 1) {
    const piece = document.createElement('span');
    piece.className = 'confetti';
    piece.textContent = CONFETTI[i % CONFETTI.length];
    piece.setAttribute('aria-hidden', 'true');
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.fontSize = `${0.9 + Math.random() * 0.9}rem`;
    piece.style.setProperty('--dur', `${2.6 + Math.random() * 2.2}s`);
    piece.style.animationDelay = `${Math.random() * 1.2}s`;
    document.body.appendChild(piece);
    setTimeout(() => piece.remove(), 6200);
  }
}
