import { describe, expect, it } from '@jest/globals';

import { hasUnseen, pruneSeen, WarningKind } from './warnings';

describe('warning badge', () => {
  it('hides once every active warning was seen and returns for a new one', () => {
    const seen = [WarningKind.NativeBlocked];
    expect(hasUnseen(seen, [WarningKind.NativeBlocked])).toBe(false);
    expect(hasUnseen(seen, [WarningKind.NativeBlocked, WarningKind.Duplicates])).toBe(true);
  });

  it('forgets warnings that cleared so they show again when they come back', () => {
    const seen = pruneSeen([WarningKind.NativeBlocked, WarningKind.Truncated], [WarningKind.Truncated]);
    expect(seen).toEqual([WarningKind.Truncated]);
    expect(hasUnseen(seen, [WarningKind.Truncated, WarningKind.NativeBlocked])).toBe(true);
  });
});
