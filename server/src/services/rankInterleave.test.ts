import { describe, it, expect } from 'vitest';
import { interleaveDecorations } from './rankInterleave.js';

describe('interleaveDecorations', () => {
  it('interleaves rent_rank and trend_rank without duplicating items', () => {
    const items = [
      { id: 1, name: 'Homem-Aranha', rent_rank: 1, trend_rank: 3 },
      { id: 2, name: 'Princesas Disney', rent_rank: 2, trend_rank: 2 },
      { id: 3, name: 'Chá de Bebê Ursinho', rent_rank: 3, trend_rank: 1 },
      { id: 4, name: 'Vingadores Épico', rent_rank: 4, trend_rank: 5 },
      { id: 5, name: 'Frozen Reino de Gelo', rent_rank: 5, trend_rank: 4 },
    ];

    const ordered = interleaveDecorations(items);

    // 1º: rent_rank=1 (Homem-Aranha, id 1)
    // 2º: trend_rank=1 (Chá de Bebê Ursinho, id 3)
    // 3º: rent_rank=2 (Princesas Disney, id 2)
    // 4º: trend_rank=2 já visto (id 2), avança p/ trend_rank=3 já visto (id 1), pega trend_rank=4 (Frozen, id 5)
    // 5º: rent_rank=3 já visto (id 3), pega rent_rank=4 (Vingadores, id 4)
    expect(ordered.map((i) => i.id)).toEqual([1, 3, 2, 5, 4]);
    expect(new Set(ordered.map((i) => i.id)).size).toBe(items.length);
  });

  it('handles items where rent_rank=1 and trend_rank=1 are the same item', () => {
    const items = [
      { id: 10, name: 'Tema A', rent_rank: 1, trend_rank: 1 },
      { id: 20, name: 'Tema B', rent_rank: 2, trend_rank: 3 },
      { id: 30, name: 'Tema C', rent_rank: 3, trend_rank: 2 },
    ];

    const ordered = interleaveDecorations(items);
    // 1º: id 10 (rent=1)
    // 2º: trend=1 já visto, pega trend=2 (id 30)
    // 3º: rent=2 (id 20)
    expect(ordered.map((i) => i.id)).toEqual([10, 30, 20]);
  });

  it('appends unranked items alphabetically at the end', () => {
    const items = [
      { id: 1, name: 'Zebra', rent_rank: null, trend_rank: null },
      { id: 2, name: 'Abelha', rent_rank: null, trend_rank: null },
      { id: 3, name: 'Heroi', rent_rank: 1, trend_rank: null },
      { id: 4, name: 'Trend', rent_rank: null, trend_rank: 1 },
    ];

    const ordered = interleaveDecorations(items);
    expect(ordered.map((i) => i.name)).toEqual(['Heroi', 'Trend', 'Abelha', 'Zebra']);
  });

  it('returns empty array when input is empty', () => {
    expect(interleaveDecorations([])).toEqual([]);
  });
});
