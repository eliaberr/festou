export interface RankableDecoration {
  id: number;
  name: string;
  rent_rank: number | null;
  trend_rank: number | null;
}

/**
 * Ordenação intercalada por popularidade (rent_rank) e tendência (trend_rank):
 * 1º: rent_rank = 1
 * 2º: trend_rank = 1
 * 3º: rent_rank = 2
 * 4º: trend_rank = 2
 * (sem duplicar itens na tela)
 */
export function interleaveDecorations<T extends RankableDecoration>(items: T[]): T[] {
  const rentQueue = items
    .filter((item) => item.rent_rank !== null && item.rent_rank !== undefined)
    .slice()
    .sort((a, b) => (a.rent_rank as number) - (b.rent_rank as number) || a.id - b.id);

  const trendQueue = items
    .filter((item) => item.trend_rank !== null && item.trend_rank !== undefined)
    .slice()
    .sort((a, b) => (a.trend_rank as number) - (b.trend_rank as number) || a.id - b.id);

  const seen = new Set<number>();
  const result: T[] = [];

  let r = 0;
  let t = 0;

  while (r < rentQueue.length || t < trendQueue.length) {
    while (r < rentQueue.length && seen.has(rentQueue[r].id)) {
      r += 1;
    }
    if (r < rentQueue.length) {
      const item = rentQueue[r];
      seen.add(item.id);
      result.push(item);
      r += 1;
    }

    while (t < trendQueue.length && seen.has(trendQueue[t].id)) {
      t += 1;
    }
    if (t < trendQueue.length) {
      const item = trendQueue[t];
      seen.add(item.id);
      result.push(item);
      t += 1;
    }
  }

  const remaining = items
    .filter((item) => !seen.has(item.id))
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR') || a.id - b.id);

  return result.concat(remaining);
}
