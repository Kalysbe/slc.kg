import { describe, expect, it } from 'vitest';
import { change, dayLabel, niceTicks, num } from './format';

describe('statistics formatting', () => {
  it('makes round axis marks that cover the largest value', () => {
    expect(niceTicks(0)).toEqual([0, 1]);
    expect(niceTicks(3)).toEqual([0, 1, 2, 3]);
    expect(niceTicks(7)).toEqual([0, 2, 4, 6, 8]);
    for (const max of [1, 4, 9, 10, 11, 37, 99, 101, 640, 12345]) {
      const ticks = niceTicks(max);
      expect(ticks.at(-1)).toBeGreaterThanOrEqual(max);
      expect(ticks.length).toBeLessThanOrEqual(6);
      expect(ticks.every(Number.isInteger)).toBe(true);
    }
  });

  it('compares with the period before', () => {
    expect(change(120, 100, 'ru')).toEqual({ text: '+20 %', trend: 'up' });
    expect(change(50, 100, 'ru')).toEqual({ text: '−50 %', trend: 'down' });
    expect(change(5, 0, 'ru')).toEqual({ text: '+5', trend: 'up' });
    expect(change(5, 5, 'ru')).toEqual({ text: '0 %', trend: 'same' });
    expect(change(1001, 1000, 'ru')?.text).toBe('+1 %'); // never "+0 %"
    expect(change(5, undefined, 'ru')).toBeNull();
  });

  it('writes days and numbers in the panel language', () => {
    expect(dayLabel('2026-12-23', 'ru')).toMatch(/^23 дек/);
    expect(dayLabel('2026-12-23', 'en', true)).toBe('23 December 2026');
    expect(num(12345, 'en')).toBe('12,345');
  });
});
