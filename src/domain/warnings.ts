export enum WarningKind {
  Duplicates = 'duplicates',
  NativeBlocked = 'nativeBlocked',
  FullScreenBlocked = 'fullScreenBlocked',
  ScheduleFailed = 'scheduleFailed',
  Truncated = 'truncated',
}

const KINDS = new Set<string>(Object.values(WarningKind));

export const isWarningKind = (value: unknown): value is WarningKind => typeof value === 'string' && KINDS.has(value);

export const pruneSeen = (seen: WarningKind[], active: WarningKind[]): WarningKind[] => seen.filter((kind) => active.includes(kind));

export const hasUnseen = (seen: WarningKind[], active: WarningKind[]): boolean => active.some((kind) => !seen.includes(kind));
