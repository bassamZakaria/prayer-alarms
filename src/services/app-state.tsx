import * as AppIntents from 'expo-app-intents';
import { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { AlarmPermissionResponse } from 'react-native-alarm-scheduler';

import { DEFAULT_SETTINGS, PrayerAlarm, Settings } from '@/domain/types';
import { registerBackgroundTopUp } from './background';
import { getPermissions, requestPermissions, rescheduleAll } from './scheduler';
import { loadAlarms, loadSettings, saveAlarms, saveSettings } from './storage';

enum IntentName {
  RefreshAlarms = 'refreshAlarms',
}

type AppData = {
  ready: boolean;
  loadFailed: boolean;
  alarms: PrayerAlarm[];
  settings: Settings;
  permissions: AlarmPermissionResponse | null;
  lastSchedule: { scheduled: number; failed: number; truncated?: boolean; error?: boolean } | null;
  upsertAlarm: (alarm: PrayerAlarm) => Promise<void>;
  removeAlarm: (id: string) => Promise<void>;
  toggleAlarm: (id: string) => Promise<void>;
  updateSettings: (patch: Partial<Settings>) => Promise<void>;
  refreshPermissions: (prompt?: boolean) => Promise<void>;
};

const AppDataContext = createContext<AppData | null>(null);

export const AppDataProvider = ({ children }: { children: ReactNode }) => {
  const [ready, setReady] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const loadFailedRef = useRef(false);
  const [alarms, setAlarms] = useState<PrayerAlarm[]>([]);
  const alarmsRef = useRef<PrayerAlarm[]>([]);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const settingsRef = useRef<Settings>(DEFAULT_SETTINGS);
  const [permissions, setPermissions] = useState<AlarmPermissionResponse | null>(null);
  const [lastSchedule, setLastSchedule] = useState<AppData['lastSchedule']>(null);

  const reschedule = useCallback(async () => {
    try {
      setLastSchedule(await rescheduleAll());
    } catch (error) {
      console.error('Rescheduling failed', error);
      setLastSchedule({ scheduled: 0, failed: 0, error: true });
    }
  }, []);

  AppIntents.useAppIntents(async (pending) => {
    const refreshes = pending.filter((invocation) => invocation.name === IntentName.RefreshAlarms);
    if (refreshes.length === 0) return;
    await reschedule();
    await Promise.allSettled(refreshes.map((invocation) => AppIntents.removePendingInvocationAsync(invocation.id)));
  });

  const refreshPermissions = useCallback(async (prompt = false) => {
    setPermissions(await (prompt ? requestPermissions() : getPermissions()));
    await reschedule();
  }, [reschedule]);

  useEffect(() => {
    (async () => {
      try {
        const [storedAlarms, storedSettings] = await Promise.all([loadAlarms(), loadSettings()]);
        alarmsRef.current = storedAlarms;
        settingsRef.current = storedSettings;
        setAlarms(storedAlarms);
        setSettings(storedSettings);
      } catch (error) {
        console.error('Could not load saved alarms', error);
        loadFailedRef.current = true;
        setLoadFailed(true);
      } finally {
        setReady(true);
      }
      await refreshPermissions(true);
      await registerBackgroundTopUp().catch((error) => console.warn('Background task unavailable', error));
    })();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refreshPermissions();
    });
    return () => sub.remove();
  }, [refreshPermissions]);

  const guardWrites = () => {
    if (loadFailedRef.current) throw new Error('Saved data could not be read, so changes are blocked to avoid overwriting it. Restart the app.');
  };

  const writeQueue = useRef<Promise<unknown>>(Promise.resolve());

  const enqueueWrite = (write: () => Promise<void>): Promise<void> => {
    const run = writeQueue.current.then(write, write);
    writeQueue.current = run.catch(() => undefined);
    return run;
  };

  const persistAlarms = (update: (prev: PrayerAlarm[]) => PrayerAlarm[]) =>
    enqueueWrite(async () => {
      guardWrites();
      const next = update(alarmsRef.current);
      await saveAlarms(next);
      alarmsRef.current = next;
      setAlarms(next);
    }).then(reschedule);

  const value: AppData = {
    ready,
    loadFailed,
    alarms,
    settings,
    permissions,
    lastSchedule,
    refreshPermissions,
    upsertAlarm: (alarm) =>
      persistAlarms((prev) =>
        prev.some((a) => a.id === alarm.id) ? prev.map((a) => (a.id === alarm.id ? alarm : a)) : [...prev, alarm],
      ),
    removeAlarm: (id) => persistAlarms((prev) => prev.filter((a) => a.id !== id)),
    toggleAlarm: (id) => persistAlarms((prev) => prev.map((a) => (a.id === id ? { ...a, enabled: !a.enabled } : a))),
    updateSettings: (patch) =>
      enqueueWrite(async () => {
        guardWrites();
        const next = { ...settingsRef.current, ...patch };
        await saveSettings(next);
        settingsRef.current = next;
        setSettings(next);
      }).then(reschedule),
  };

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
};

export const useAppData = (): AppData => {
  const ctx = useContext(AppDataContext);
  if (!ctx) throw new Error('useAppData must be used inside AppDataProvider');
  return ctx;
};
