import { describe, it, expect } from 'vitest';

function calcCartSubtotal(items) {
  return items.reduce((sum, item) => sum + item.price * item.qty, 0);
}

function summarizeTables(tables) {
  const occupied = tables.filter((t) => t.status === 'occupied').length;
  return { occupied, free: tables.length - occupied };
}

describe('Mantesalva unit logic', () => {
  it('calculates variant pricing subtotals accurately', () => {
    expect(calcCartSubtotal([{ name: 'Watermelon Mojito', price: 130, qty: 2 }])).toBe(260);
  });

  it('counts occupied and free tables', () => {
    expect(
      summarizeTables([
        { id: 'T01', status: 'occupied' },
        { id: 'T02', status: 'free' },
        { id: 'T03', status: 'occupied' },
      ])
    ).toEqual({ occupied: 2, free: 1 });
  });
});
