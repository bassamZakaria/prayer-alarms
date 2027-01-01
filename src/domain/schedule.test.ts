import { describe, expect, it } from '@jest/globals';

import { buildOccurrences, describeOffset, findDuplicates, formatCountdown, isInWindow, isTimeSensitive, nextPrayer, prayerTimesFor } from './schedule';
import { ALL_WEEKDAYS, AlarmKind, DAILY_PRAYERS, DEFAULT_SETTINGS, Prayer, PrayerAlarm, Settings } from './types';

const cairo: Settings = { ...DEFAULT_SETTINGS, latitude: 30.0444, longitude: 31.2357 };

const alarm = (overrides: Partial<PrayerAlarm>): PrayerAlarm => ({
  id: 'a',
  prayer: Prayer.Fajr,
  offsetMinutes: 0,
  kind: AlarmKind.Notification,
  enabled: true,
  weekdays: ALL_WEEKDAYS,
  label: '',
  ...overrides,
});

describe('buildOccurrences', () => {
  const now = new Date(2027, 0, 1, 0, 0);

  it('fires each alarm at prayer time plus offset', () => {
    const [first] = buildOccurrences(cairo, [alarm({ offsetMinutes: -30 })], now, 1);
    expect(first.fireAt.getTime()).toBe(first.prayerTime.getTime() - 30 * 60_000);
    expect(first.prayerTime.getTime()).toBe(prayerTimesFor(cairo, now)![Prayer.Fajr].getTime());
  });

  it('supports several alarms for the same prayer, sorted by time', () => {
    const result = buildOccurrences(
      cairo,
      [alarm({ id: 'at', offsetMinutes: 0 }), alarm({ id: 'before', offsetMinutes: -20 }), alarm({ id: 'early', offsetMinutes: -45 })],
      now,
      1,
    );
    expect(result.map((o) => o.alarm.id)).toEqual(['early', 'before', 'at']);
  });

  it('skips disabled alarms, past times and unselected weekdays', () => {
    const friday = 5;
    const afterFajr = new Date(2027, 0, 1, 9, 0);
    expect(buildOccurrences(cairo, [alarm({ enabled: false })], now, 1)).toHaveLength(0);
    expect(buildOccurrences(cairo, [alarm({})], afterFajr, 1)).toHaveLength(0);
    expect(buildOccurrences(cairo, [alarm({ weekdays: [friday] })], now, 7)).toHaveLength(1);
  });

  it('keeps an after-Isha alarm that crosses midnight', () => {
    const justAfterMidnight = new Date(2027, 5, 21, 0, 0);
    const [first] = buildOccurrences(cairo, [alarm({ prayer: Prayer.Isha, offsetMinutes: 180 })], justAfterMidnight, 1);
    expect(first.fireAt.getDate()).toBe(21);
    expect(first.prayerTime.getDate()).toBe(20);
  });

  it('returns nothing without a location', () => {
    expect(buildOccurrences(DEFAULT_SETTINGS, [alarm({})], now, 3)).toEqual([]);
  });
});

describe('isInWindow', () => {
  it('protects only timestamps inside the window, inclusive', () => {
    expect(isInWindow(100, 100, 200)).toBe(true);
    expect(isInWindow(200, 100, 200)).toBe(true);
    expect(isInWindow(99, 100, 200)).toBe(false);
    expect(isInWindow(201, 100, 200)).toBe(false);
    expect(isInWindow(Number(undefined), 100, 200)).toBe(false);
  });

  it('never overlaps occurrences built from the window end', () => {
    const now = new Date(2027, 0, 1, 0, 0);
    const until = now.getTime() + 2 * 60_000;
    const occurrences = buildOccurrences(cairo, [alarm({})], new Date(until), 7);
    expect(occurrences.every((o) => !isInWindow(o.fireAt.getTime(), now.getTime() - 600_000, until))).toBe(true);
  });
});

describe('describeOffset', () => {
  it('reads naturally', () => {
    expect(describeOffset(0)).toBe('At adhan');
    expect(describeOffset(-15)).toBe('15 min before');
    expect(describeOffset(90)).toBe('1 h 30 min after');
    expect(describeOffset(-60)).toBe('1 h before');
  });
});

describe('all-prayers alarms', () => {
  it('fires once for each of the five daily prayers, not sunrise', () => {
    const result = buildOccurrences(cairo, [alarm({ allPrayers: true, offsetMinutes: -10 })], new Date(2027, 0, 1, 0, 0), 1);
    expect(result.map((o) => o.prayer)).toEqual(DAILY_PRAYERS);
    const times = prayerTimesFor(cairo, new Date(2027, 0, 1, 12))!;
    result.forEach((o) => expect(o.fireAt.getTime()).toBe(times[o.prayer].getTime() - 10 * 60_000));
  });
});

describe('nextPrayer', () => {
  const times = prayerTimesFor(cairo, new Date(2027, 0, 1, 12))!;

  it('returns the upcoming prayer today and the one before it', () => {
    const next = nextPrayer(cairo, new Date(times[Prayer.Dhuhr].getTime() + 60_000))!;
    expect(next.prayer).toBe(Prayer.Asr);
    expect(next.previous.getTime()).toBe(times[Prayer.Dhuhr].getTime());
  });

  it("rolls to tomorrow's Fajr after Isha", () => {
    const next = nextPrayer(cairo, new Date(times[Prayer.Isha].getTime() + 60_000))!;
    expect(next.prayer).toBe(Prayer.Fajr);
    expect(next.time.getDate()).toBe(2);
    expect(next.previous.getTime()).toBe(times[Prayer.Isha].getTime());
  });

  it("uses yesterday's Isha as the start before Fajr", () => {
    const next = nextPrayer(cairo, new Date(2027, 0, 1, 1, 0))!;
    expect(next.prayer).toBe(Prayer.Fajr);
    expect(next.previous.getDate()).toBe(31);
  });
});

it('formatCountdown rounds up to whole minutes', () => {
  expect(formatCountdown(30_000)).toBe('1 min');
  expect(formatCountdown(60 * 60_000)).toBe('1 h');
  expect(formatCountdown(72 * 60_000 + 1)).toBe('1 h 13 min');
});

it('isTimeSensitive defaults to on only for at-adhan alarms and honours the user choice', () => {
  expect(isTimeSensitive(alarm({ offsetMinutes: 0 }))).toBe(true);
  expect(isTimeSensitive(alarm({ offsetMinutes: -10 }))).toBe(false);
  expect(isTimeSensitive(alarm({ offsetMinutes: -10, timeSensitive: true }))).toBe(true);
  expect(isTimeSensitive(alarm({ offsetMinutes: 0, timeSensitive: false }))).toBe(false);
});

describe('findDuplicates', () => {
  const now = new Date(2027, 0, 1, 0, 0);

  it('flags an every-prayer alarm that rings with a same-type prayer alarm', () => {
    const occurrences = buildOccurrences(cairo, [alarm({ id: 'fajr' }), alarm({ id: 'all', allPrayers: true })], now, 1);
    const dupes = findDuplicates(occurrences);
    expect([...dupes].map((o) => o.alarm.id).sort()).toEqual(['all', 'fajr']);
    expect([...dupes].every((o) => o.prayer === Prayer.Fajr)).toBe(true);
  });

  it('ignores same-minute alarms of different types and different minutes', () => {
    const occurrences = buildOccurrences(
      cairo,
      [alarm({ id: 'note' }), alarm({ id: 'full', kind: AlarmKind.Full }), alarm({ id: 'early', offsetMinutes: -5 })],
      now,
      1,
    );
    expect(findDuplicates(occurrences).size).toBe(0);
  });
});

describe('alarms for several prayers', () => {
  it('rings at each selected prayer with the same offset', () => {
    const now = new Date(2027, 0, 1, 0, 0);
    const result = buildOccurrences(cairo, [alarm({ prayer: Prayer.Fajr, prayers: [Prayer.Fajr, Prayer.Isha], offsetMinutes: -10 })], now, 1).filter(
      (o) => o.fireAt.getDate() === 1,
    );
    expect(result.map((o) => o.prayer)).toEqual([Prayer.Fajr, Prayer.Isha]);
    expect(result.every((o) => o.fireAt.getTime() === o.prayerTime.getTime() - 10 * 60_000)).toBe(true);
  });
});
