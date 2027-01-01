import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import AlarmScheduler from 'react-native-alarm-scheduler';

import { Banner, ButtonTone, IconName } from '@/components/ui';
import { SCHEDULE_DAYS, buildOccurrences, findDuplicates } from '@/domain/schedule';
import { useAppData } from '@/services/app-state';
import { useMinuteClock } from '@/services/clock';
import { hasUnseen, pruneSeen, WarningKind } from '@/domain/warnings';
import { loadSeenWarnings, saveSeenWarnings } from '@/services/storage';


const useWarningFlags = () => {
  const { permissions, lastSchedule, alarms, settings } = useAppData();
  const now = useMinuteClock();
  const duplicates = useMemo(() => findDuplicates(buildOccurrences(settings, alarms, now, SCHEDULE_DAYS)).size > 0, [settings, alarms, now]);
  return {
    duplicates,
    permissions,
    lastSchedule,
    nativeBlocked: !!permissions && !permissions.canScheduleExactAlarms,
    fullScreenBlocked: Platform.OS === 'android' && permissions?.canUseFullScreenIntent === false,
    scheduleFailed: !!lastSchedule && (lastSchedule.failed > 0 || !!lastSchedule.error),
    truncated: !!lastSchedule?.truncated,
  };
};

export const useWarningBadge = () => {
  const { nativeBlocked, fullScreenBlocked, scheduleFailed, truncated, duplicates, permissions, lastSchedule } = useWarningFlags();
  const flags: Record<WarningKind, boolean> = {
    [WarningKind.Duplicates]: duplicates,
    [WarningKind.NativeBlocked]: nativeBlocked,
    [WarningKind.FullScreenBlocked]: fullScreenBlocked,
    [WarningKind.ScheduleFailed]: scheduleFailed,
    [WarningKind.Truncated]: truncated,
  };
  const active = Object.values(WarningKind).filter((kind) => flags[kind]);
  const activeKey = active.join(',');
  const settled = permissions !== null && lastSchedule !== null;
  const [seen, setSeen] = useState<WarningKind[] | null>(null);
  const [prunedFor, setPrunedFor] = useState<string | null>(null);

  useEffect(() => {
    loadSeenWarnings()
      .then(setSeen)
      .catch(() => setSeen([]));
  }, []);

  useEffect(() => {
    if (seen) saveSeenWarnings(seen).catch(() => {});
  }, [seen]);

  if (seen && settled && prunedFor !== activeKey) {
    setPrunedFor(activeKey);
    const stillActive = pruneSeen(seen, active);
    if (stillActive.length !== seen.length) setSeen(stillActive);
  }

  const visible = !!seen && settled && hasUnseen(seen, active);
  const acknowledge = () => setSeen(active);
  return { visible, acknowledge };
};

export const Warnings = () => {
  const { permissions, nativeBlocked, fullScreenBlocked, scheduleFailed, truncated, duplicates } = useWarningFlags();
  return (
    <>
      {duplicates && (
        <Banner
          icon={IconName.Warning}
          text="Some alarms ring at the same minute as another alarm of the same type."
          action={{ title: 'View schedule', onPress: () => router.push('/schedule') }}
        />
      )}
      {nativeBlocked && (
        <Banner
          icon={IconName.Warning}
          text={
            Platform.OS === 'ios'
              ? 'Full alarms need iOS 26 and alarm permission. Until then they are sent as notifications.'
              : 'Allow "Alarms & reminders" so mini and full alarms can ring. Until then they are sent as notifications.'
          }
          action={permissions?.canOpenSettings ? { title: 'Open alarm settings', onPress: () => AlarmScheduler.openAlarmSettingsAsync() } : undefined}
        />
      )}
      {fullScreenBlocked && (
        <Banner
          icon={IconName.Warning}
          text="Full alarms will show as a banner on the lock screen until you allow full-screen alerts."
          action={{ title: 'Allow full-screen alerts', onPress: () => AlarmScheduler.openFullScreenIntentSettingsAsync() }}
        />
      )}
      {scheduleFailed && <Banner icon={IconName.Warning} tone={ButtonTone.Danger} text="Some alarms could not be scheduled. Reopen the app to retry." />}
      {truncated && (
        <Banner
          icon={IconName.Warning}
          text="You have more notifications than iOS can hold for a whole week. Open the app every day, or set up the daily refresh below, so the later ones get scheduled."
        />
      )}
    </>
  );
};
