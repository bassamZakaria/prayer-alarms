import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';
import AlarmScheduler from 'react-native-alarm-scheduler';

import { SCHEDULE_DAYS, alarmPrayers, buildOccurrences, describeOffset, formatTime, isInWindow, isTimeSensitive } from '@/domain/schedule';
import { AlarmKind, KIND_LABEL, Occurrence, PRAYER_LABEL, PrayerAlarm } from '@/domain/types';
import { loadAlarms, loadSettings } from './storage';

const IOS_NOTIFICATION_CAP = 60;
const MINI_RING_SECONDS = 30;
const CHANNEL_ID = 'prayer-reminders';
const RENEW_REMINDER_LEAD_MS = 24 * 60 * 60_000;
const RENEW_REMINDER_HOUR = 12;
// Never cancel alarms ringing now or due within DUE_SOON_MS: cancelling stops an Android ring, and a past timestamp is rolled to tomorrow natively.
const RINGING_WINDOW_MS = 10 * 60_000;
const DUE_SOON_MS = 2 * 60_000;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export const requestPermissions = async () => {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Prayer reminders',
      importance: AndroidImportance.HIGH,
    });
  }
  await Notifications.requestPermissionsAsync();
  return AlarmScheduler.requestPermissionsAsync();
};

export const getPermissions = () => AlarmScheduler.getPermissionsAsync();

const titleFor = ({ alarm, prayer }: Occurrence) =>
  alarm.label || `${PRAYER_LABEL[prayer]} · ${describeOffset(alarm.offsetMinutes)}`;

const scheduleNotification = (occurrence: Occurrence) =>
  Notifications.scheduleNotificationAsync({
    content: {
      title: titleFor(occurrence),
      body: `${PRAYER_LABEL[occurrence.prayer]} adhan at ${formatTime(occurrence.prayerTime)}`,
      sound: true,
      data: { fireAt: occurrence.fireAt.getTime() },
      interruptionLevel: occurrence.alarm.kind === AlarmKind.Full || isTimeSensitive(occurrence.alarm) ? 'timeSensitive' : 'active',
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: occurrence.fireAt, channelId: CHANNEL_ID },
  });

const scheduleNativeAlarm = (occurrence: Occurrence) => {
  const { alarm, prayer, fireAt } = occurrence;
  const isMini = alarm.kind === AlarmKind.Mini;
  return AlarmScheduler.scheduleAlarmAsync({
    hour: fireAt.getHours(),
    minute: fireAt.getMinutes(),
    timestamp: fireAt.getTime(),
    title: titleFor(occurrence),
    soundUri: alarm.soundUri,
    ios: { metadata: { alarmId: alarm.id }, alertTitle: titleFor(occurrence) },
    android: {
      alertBody: `${PRAYER_LABEL[prayer]} prayer`,
      fullScreen: !isMini,
      maxRingDurationSeconds: isMini ? MINI_RING_SECONDS : 300,
    },
  });
};

const usesNativeAlarm = (kind: AlarmKind, nativeAlarmsAllowed: boolean) => {
  if (!nativeAlarmsAllowed || kind === AlarmKind.Notification) return false;
  return kind === AlarmKind.Full || Platform.OS === 'android';
};

export const TEST_DELAY_SECONDS = 10;

export const testAlarm = async (alarm: PrayerAlarm) => {
  const permissions = await AlarmScheduler.getPermissionsAsync();
  const fireAt = new Date(Date.now() + TEST_DELAY_SECONDS * 1000);
  const occurrence: Occurrence = { alarm: { ...alarm, label: `Test · ${alarm.label || KIND_LABEL[alarm.kind]}` }, prayer: alarmPrayers(alarm)[0], prayerTime: new Date(fireAt.getTime() - alarm.offsetMinutes * 60_000), fireAt };
  const native = usesNativeAlarm(alarm.kind, permissions.canScheduleExactAlarms);
  await (native ? scheduleNativeAlarm(occurrence) : scheduleNotification(occurrence));
  return native;
};

const scheduleRenewReminder = (date: Date) =>
  Notifications.scheduleNotificationAsync({
    content: {
      title: 'Keep your prayer alarms on',
      body: 'Open Prayer Alarms to schedule the next few days. Alarms stop after tomorrow if the app stays closed.',
      data: { fireAt: date.getTime() },
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: CHANNEL_ID },
  });

const rescheduleNow = async () => {
  const [settings, alarms, permissions] = await Promise.all([
    loadSettings(),
    loadAlarms(),
    AlarmScheduler.getPermissionsAsync(),
  ]);
  const now = Date.now();
  const keepFrom = now - RINGING_WINDOW_MS;
  const keepUntil = now + DUE_SOON_MS;
  const isProtected = (timestamp: number) => isInWindow(timestamp, keepFrom, keepUntil);

  const [pendingNotifications, existingAlarms] = await Promise.all([
    Notifications.getAllScheduledNotificationsAsync().catch(() => []),
    AlarmScheduler.getScheduledAlarmsAsync().catch(() => []),
  ]);
  await Promise.allSettled([
    ...pendingNotifications
      .filter((n) => !isProtected(Number(n.content.data?.fireAt)))
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
    ...existingAlarms.filter((a) => !isProtected(a.timestamp)).map((a) => AlarmScheduler.cancelAlarmAsync(a.id)),
  ]);

  const occurrences = buildOccurrences(settings, alarms, new Date(keepUntil), SCHEDULE_DAYS);

  const native = occurrences.filter((o) => usesNativeAlarm(o.alarm.kind, permissions.canScheduleExactAlarms));
  const notificationCandidates = occurrences.filter((o) => !native.includes(o));
  const notifications = notificationCandidates.slice(0, Platform.OS === 'ios' ? IOS_NOTIFICATION_CAP : undefined);

  const truncated = notifications.length < notificationCandidates.length;
  const lastCovered = (truncated ? notifications : occurrences).at(-1);
  const results = await Promise.allSettled([
    ...native.map(scheduleNativeAlarm),
    ...notifications.map(scheduleNotification),
  ]);
  const renewAt = lastCovered && new Date(lastCovered.fireAt.getTime() - RENEW_REMINDER_LEAD_MS);
  renewAt?.setHours(RENEW_REMINDER_HOUR, 0, 0, 0);
  if (renewAt && renewAt.getTime() > keepUntil) await scheduleRenewReminder(renewAt).catch((error) => console.warn('Renew reminder failed', error));
  const failed = results.filter((r) => r.status === 'rejected');
  if (failed.length) console.warn(`${failed.length} prayer alarms failed to schedule`, failed[0]);
  return { scheduled: results.length - failed.length, failed: failed.length, truncated };
};

let queue: Promise<unknown> = Promise.resolve();

export const rescheduleAll = (): Promise<{ scheduled: number; failed: number; truncated: boolean }> => {
  const run = queue.then(rescheduleNow, rescheduleNow);
  queue = run.catch(() => undefined);
  return run;
};
