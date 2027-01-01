import AsyncStorage from '@react-native-async-storage/async-storage';

import { DEFAULT_SETTINGS, PrayerAlarm, Settings } from '@/domain/types';
import { isWarningKind, WarningKind } from '@/domain/warnings';

enum StorageKey {
  Alarms = 'prayer-alarms/alarms',
  Settings = 'prayer-alarms/settings',
  SeenWarnings = 'prayer-alarms/seen-warnings',
}

const read = async <T>(key: StorageKey, fallback: T): Promise<T> => {
  const raw = await AsyncStorage.getItem(key);
  return raw ? (JSON.parse(raw) as T) : fallback;
};

export const loadAlarms = () => read<PrayerAlarm[]>(StorageKey.Alarms, []);

export const saveAlarms = (alarms: PrayerAlarm[]) =>
  AsyncStorage.setItem(StorageKey.Alarms, JSON.stringify(alarms));

export const loadSettings = async (): Promise<Settings> => ({
  ...DEFAULT_SETTINGS,
  ...(await read<Partial<Settings>>(StorageKey.Settings, {})),
});

export const saveSettings = (settings: Settings) =>
  AsyncStorage.setItem(StorageKey.Settings, JSON.stringify(settings));

export const loadSeenWarnings = async (): Promise<WarningKind[]> => {
  const stored = await read<unknown>(StorageKey.SeenWarnings, []);
  return Array.isArray(stored) ? stored.filter(isWarningKind) : [];
};

export const saveSeenWarnings = (kinds: WarningKind[]) => AsyncStorage.setItem(StorageKey.SeenWarnings, JSON.stringify(kinds));

export const newId = (): string =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
