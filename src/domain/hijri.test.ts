import { describe, expect, it, jest } from '@jest/globals';

import { formatHijri, hijriDate, tabularHijri } from './hijri';

const at = (iso: string) => new Date(`${iso}T12:00:00`);

describe('tabularHijri', () => {
  it.each([
    ['2027-01-01', { day: 22, month: 7, year: 1448 }],
    ['2024-03-11', { day: 1, month: 9, year: 1445 }],
    ['2025-06-26', { day: 29, month: 12, year: 1446 }],
    ['2000-01-01', { day: 24, month: 9, year: 1420 }],
    ['2030-12-31', { day: 6, month: 9, year: 1452 }],
  ])('matches the islamic-civil calendar on %s', (iso, expected) => {
    expect(tabularHijri(at(iso))).toEqual(expected);
  });
});

describe('hijriDate', () => {
  it('uses Umm al-Qura when the engine supports it', () => {
    expect(hijriDate(at('2025-06-26'))).toEqual({ day: 1, month: 1, year: 1447 });
    expect(formatHijri(at('2027-01-01'))).toBe('23 Rajab 1448');
  });
});

describe('hijriDate without Umm al-Qura support', () => {
  it('falls back to the tabular calendar', () => {
    const original = Intl.DateTimeFormat;
    const gregorianOnly = function (...args: ConstructorParameters<typeof Intl.DateTimeFormat>) {
      const format = new original(...args);
      return Object.assign(format, { resolvedOptions: () => ({ ...format.resolvedOptions(), calendar: 'gregory' }) });
    } as unknown as typeof Intl.DateTimeFormat;
    Intl.DateTimeFormat = gregorianOnly;
    try {
      jest.isolateModules(() => {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const { hijriDate: fallbackHijri } = require('./hijri') as typeof import('./hijri');
        expect(fallbackHijri(at('2025-06-26'))).toEqual(tabularHijri(at('2025-06-26')));
      });
    } finally {
      Intl.DateTimeFormat = original;
    }
  });
});
