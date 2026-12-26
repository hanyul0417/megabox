import { describe, expect, it } from 'vitest';

import { calculateBoxLine, formatBoxes } from './boxLine';

const line = (quantity: string, packSize: string, price: string) =>
  calculateBoxLine({ key: 1, name: '컵', unit: 'EA', quantity, packSize, price });

describe('박스 환산', () => {
  it('1박스를 낱개 수량과 개당 단가로 바꾼다', () => {
    expect(line('1', '1000', '62000')).toMatchObject({
      units: 1000,
      piecePrice: 62,
      amount: 62000,
    });
    expect(line('3', '0.1', '100').units).toBe(0.3);
  });

  it('비어 있는 칸은 계산을 깨뜨리지 않는다', () => {
    expect(line('', '500', '')).toMatchObject({ units: 0, price: null, piecePrice: null });
    expect(line('1', '', '100').piecePrice).toBeNull();
  });

  it('박스 단위가 아니면 단위만 붙인다', () => {
    expect(formatBoxes(2, 500, 'EA')).toBe('2박스 (1,000EA)');
    expect(formatBoxes(2, 1, 'L')).toBe('2L');
  });
});
