import { Platform } from 'react-native';
import AlarmScheduler from 'react-native-alarm-scheduler';

import { Banner, ButtonTone, IconName } from '@/components/ui';
import { useAppData } from '@/services/app-state';

const useWarningFlags = () => {
  const { permissions, lastSchedule } = useAppData();
  return {
    permissions,
    nativeBlocked: !!permissions && !permissions.canScheduleExactAlarms,
    fullScreenBlocked: Platform.OS === 'android' && permissions?.canUseFullScreenIntent === false,
    scheduleFailed: !!lastSchedule && (lastSchedule.failed > 0 || !!lastSchedule.error),
    truncated: !!lastSchedule?.truncated,
  };
};

export const useHasWarnings = () => {
  const { nativeBlocked, fullScreenBlocked, scheduleFailed, truncated } = useWarningFlags();
  return nativeBlocked || fullScreenBlocked || scheduleFailed || truncated;
};

export const Warnings = () => {
  const { permissions, nativeBlocked, fullScreenBlocked, scheduleFailed, truncated } = useWarningFlags();
  return (
    <>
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
