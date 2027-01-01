import { CalculationMethod, Coordinates, PrayerTimes } from 'adhan';

import { DAILY_PRAYERS, Occurrence, Prayer, PrayerAlarm, Settings, Weekday } from './types';

export const prayerTimesFor = (settings: Settings, date: Date): Record<Prayer, Date> | null => {
  if (settings.latitude === null || settings.longitude === null) return null;
  const params = CalculationMethod[settings.method]();
  params.madhab = settings.madhab;
  const times = new PrayerTimes(new Coordinates(settings.latitude, settings.longitude), date, params);
  return {
    [Prayer.Fajr]: times.fajr,
    [Prayer.Sunrise]: times.sunrise,
    [Prayer.Dhuhr]: times.dhuhr,
    [Prayer.Asr]: times.asr,
    [Prayer.Maghrib]: times.maghrib,
    [Prayer.Isha]: times.isha,
  };
};

export const isInWindow = (timestamp: number, from: number, until: number): boolean =>
  Number.isFinite(timestamp) && timestamp >= from && timestamp <= until;

export const isoWeekday = (date: Date): Weekday => (date.getDay() || 7) as Weekday;

export const isTimeSensitive = (alarm: PrayerAlarm): boolean => alarm.timeSensitive ?? alarm.offsetMinutes === 0;

export const alarmPrayers = (alarm: PrayerAlarm): Prayer[] => (alarm.allPrayers ? DAILY_PRAYERS : alarm.prayers?.length ? alarm.prayers : [alarm.prayer]);

export const nextPrayer = (settings: Settings, now: Date): { prayer: Prayer; time: Date; previous: Date } | null => {
  const today = prayerTimesFor(settings, new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12));
  if (!today) return null;
  const index = DAILY_PRAYERS.findIndex((p) => today[p] > now);
  if (index > 0) return { prayer: DAILY_PRAYERS[index], time: today[DAILY_PRAYERS[index]], previous: today[DAILY_PRAYERS[index - 1]] };
  if (index === 0) {
    const yesterday = prayerTimesFor(settings, new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 12))!;
    return { prayer: Prayer.Fajr, time: today[Prayer.Fajr], previous: yesterday[Prayer.Isha] };
  }
  const tomorrow = prayerTimesFor(settings, new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 12))!;
  return { prayer: Prayer.Fajr, time: tomorrow[Prayer.Fajr], previous: today[Prayer.Isha] };
};

export const formatCountdown = (ms: number): string => {
  const totalMinutes = Math.max(0, Math.ceil(ms / 60_000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes} min`;
  return minutes === 0 ? `${hours} h` : `${hours} h ${minutes} min`;
};

export const buildOccurrences = (
  settings: Settings,
  alarms: PrayerAlarm[],
  now: Date,
  days: number,
): Occurrence[] => {
  const occurrences: Occurrence[] = [];
  for (let i = -1; i < days; i++) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, 12);
    const times = prayerTimesFor(settings, day);
    if (!times) return [];
    for (const alarm of alarms) {
      if (!alarm.enabled) continue;
      for (const prayer of alarmPrayers(alarm)) {
        const prayerTime = times[prayer];
        if (!alarm.weekdays.includes(isoWeekday(prayerTime))) continue;
        const fireAt = new Date(prayerTime.getTime() + alarm.offsetMinutes * 60_000);
        if (fireAt.getTime() > now.getTime()) occurrences.push({ alarm, prayer, prayerTime, fireAt });
      }
    }
  }
  return occurrences.sort((a, b) => a.fireAt.getTime() - b.fireAt.getTime());
};

export const SCHEDULE_DAYS = 7;

const duplicateKey = (o: Occurrence) => `${Math.floor(o.fireAt.getTime() / 60_000)}:${o.alarm.kind}`;

export const findDuplicates = (occurrences: Occurrence[]): Set<Occurrence> => {
  const counts = new Map<string, number>();
  for (const o of occurrences) counts.set(duplicateKey(o), (counts.get(duplicateKey(o)) ?? 0) + 1);
  return new Set(occurrences.filter((o) => counts.get(duplicateKey(o))! > 1));
};

export const describeOffset = (minutes: number): string => {
  if (minutes === 0) return 'At adhan';
  const abs = Math.abs(minutes);
  const text = abs % 60 === 0 ? `${abs / 60} h` : abs > 60 ? `${Math.floor(abs / 60)} h ${abs % 60} min` : `${abs} min`;
  return minutes < 0 ? `${text} before` : `${text} after`;
};

export const formatTime = (date: Date): string =>
  Number.isFinite(date.getTime()) ? date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '--:--';
