import { Adhan } from './adhan';

export enum Prayer {
  Fajr = 'fajr',
  Sunrise = 'sunrise',
  Dhuhr = 'dhuhr',
  Asr = 'asr',
  Maghrib = 'maghrib',
  Isha = 'isha',
}

export enum AlarmKind {
  Notification = 'notification',
  Mini = 'mini',
  Full = 'full',
}

export enum CalcMethod {
  MuslimWorldLeague = 'MuslimWorldLeague',
  Egyptian = 'Egyptian',
  Karachi = 'Karachi',
  UmmAlQura = 'UmmAlQura',
  Dubai = 'Dubai',
  MoonsightingCommittee = 'MoonsightingCommittee',
  NorthAmerica = 'NorthAmerica',
  Kuwait = 'Kuwait',
  Qatar = 'Qatar',
  Singapore = 'Singapore',
  Tehran = 'Tehran',
  Turkey = 'Turkey',
}

export enum AsrMadhab {
  Shafi = 'shafi',
  Hanafi = 'hanafi',
}

export const NEW_ALARM_ID = 'new';

export const ALL_PRAYERS_PARAM = 'all';

export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export const ALL_WEEKDAYS: Weekday[] = [1, 2, 3, 4, 5, 6, 7];

export const PRAYERS: Prayer[] = [
  Prayer.Fajr,
  Prayer.Sunrise,
  Prayer.Dhuhr,
  Prayer.Asr,
  Prayer.Maghrib,
  Prayer.Isha,
];

export const DAILY_PRAYERS: Prayer[] = PRAYERS.filter((p) => p !== Prayer.Sunrise);

export const ALL_PRAYERS_LABEL = 'Every prayer';

export const PRAYER_ARABIC: Record<Prayer, string> = {
  [Prayer.Fajr]: 'الفجر',
  [Prayer.Sunrise]: 'الشروق',
  [Prayer.Dhuhr]: 'الظهر',
  [Prayer.Asr]: 'العصر',
  [Prayer.Maghrib]: 'المغرب',
  [Prayer.Isha]: 'العشاء',
};

export const PRAYER_LABEL: Record<Prayer, string> = {
  [Prayer.Fajr]: 'Fajr',
  [Prayer.Sunrise]: 'Sunrise',
  [Prayer.Dhuhr]: 'Dhuhr',
  [Prayer.Asr]: 'Asr',
  [Prayer.Maghrib]: 'Maghrib',
  [Prayer.Isha]: 'Isha',
};

export const KIND_LABEL: Record<AlarmKind, string> = {
  [AlarmKind.Notification]: 'Notification',
  [AlarmKind.Mini]: 'Mini alarm',
  [AlarmKind.Full]: 'Full alarm',
};

export type PrayerAlarm = {
  id: string;
  prayer: Prayer;
  offsetMinutes: number;
  kind: AlarmKind;
  enabled: boolean;
  weekdays: Weekday[];
  label: string;
  allPrayers?: boolean;
  prayers?: Prayer[];
  timeSensitive?: boolean;
  soundUri?: string;
  soundName?: string;
  adhan?: Adhan;
};

export type Settings = {
  latitude: number | null;
  longitude: number | null;
  method: CalcMethod;
  madhab: AsrMadhab;
  compactAlarms: boolean;
};

export const DEFAULT_SETTINGS: Settings = {
  latitude: null,
  longitude: null,
  method: CalcMethod.MuslimWorldLeague,
  madhab: AsrMadhab.Shafi,
  compactAlarms: true,
};

export type Occurrence = {
  alarm: PrayerAlarm;
  prayer: Prayer;
  prayerTime: Date;
  fireAt: Date;
};
