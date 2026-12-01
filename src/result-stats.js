// Хүүхдийн үр дүнгээс «аль хэсэгт хэдэн удаа алдсан» статистик гаргана.
// Шинэ дүн `mistakes` ба `missed` талбартай; хуучин дүнд `total - correct`
// байвал түүгээр нэгдсэн алдааны тоог бодно.

const MAX_ITEMS = 30;
const MAX_LABEL = 120;

function text(value) {
  return String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_LABEL);
}

function num(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

export function missedSummary(list) {
  const byGame = new Map();

  (Array.isArray(list) ? list : []).forEach((row) => {
    if (!row || typeof row !== 'object') return;

    const total = Math.max(0, num(row.total));
    const correct = Math.max(0, num(row.correct));
    const hasMistakes =
      row.mistakes !== undefined && row.mistakes !== null && Number.isFinite(Number(row.mistakes));
    const explicit = hasMistakes ? Math.max(0, Math.floor(Number(row.mistakes))) : 0;
    const missed = Array.isArray(row.missed) ? row.missed : [];
    const detailCount = missed.reduce(
      (sum, item) => sum + Math.max(1, Math.floor(num(item?.count) || 1)),
      0,
    );
    const fallback = Math.max(0, total - correct);
    const mistakes = Math.max(explicit, detailCount, hasMistakes ? 0 : fallback);

    if (!mistakes) return;

    const game = text(row.game) || text(row.title) || 'unknown';
    const title = text(row.title) || 'Тоглоом';
    const current = byGame.get(game) || {
      game,
      title,
      mistakes: 0,
      items: new Map(),
    };

    current.mistakes += mistakes;
    current.title = title || current.title;

    missed.forEach((entry) => {
      const round = Math.max(0, Math.floor(num(entry?.round)));
      const label = text(entry?.label);
      const count = Math.max(1, Math.floor(num(entry?.count) || 1));
      const key = `${round}|${label}`;
      const item = current.items.get(key) || { round, label, count: 0 };
      item.count += count;
      current.items.set(key, item);
    });

    byGame.set(game, current);
  });

  return [...byGame.values()]
    .map((game) => ({
      ...game,
      items: [...game.items.values()]
        .sort((a, b) => (a.round || Number.MAX_SAFE_INTEGER) - (b.round || Number.MAX_SAFE_INTEGER))
        .slice(0, MAX_ITEMS),
    }))
    .sort((a, b) => b.mistakes - a.mistakes || a.title.localeCompare(b.title, 'mn'));
}

export function totalMistakes(list) {
  return missedSummary(list).reduce((sum, game) => sum + game.mistakes, 0);
}
