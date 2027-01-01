import { Link, router, Stack } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Alert, AppState, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import AlarmScheduler from 'react-native-alarm-scheduler';

import { Banner, Body, ButtonTone, Card, Icon, IconName, KIND_ICON, Label, Tap, useColors } from '@/components/ui';
import { buildOccurrences, describeOffset, formatCountdown, formatTime, nextPrayer, prayerTimesFor } from '@/domain/schedule';
import {
  ALL_PRAYERS_LABEL,
  ALL_PRAYERS_PARAM,
  AlarmKind,
  KIND_LABEL,
  NEW_ALARM_ID,
  Prayer,
  PRAYER_ARABIC,
  PRAYER_LABEL,
  PRAYERS,
  PrayerAlarm,
  Settings,
} from '@/domain/types';
import { useAppData } from '@/services/app-state';

const useMinuteClock = () => {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      const current = new Date();
      setNow(current);
      timer = setTimeout(schedule, 60_000 - (current.getTime() % 60_000) + 50);
    };
    schedule();
    const sub = AppState.addEventListener('change', (state) => state === 'active' && setNow(new Date()));
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, []);
  return now;
};

const openEditor = (id: string, prayer?: string) => router.push({ pathname: '/alarm/[id]', params: prayer ? { id, prayer } : { id } });

const sortByOffset = (list: PrayerAlarm[]) => [...list].sort((a, b) => a.offsetMinutes - b.offsetMinutes);

const Hero = ({ settings, now, nextAlarm }: { settings: Settings; now: Date; nextAlarm?: { title: string; time: Date; kind: AlarmKind } }) => {
  const next = useMemo(() => nextPrayer(settings, now), [settings, now]);

  const span = next ? next.time.getTime() - next.previous.getTime() : 1;
  const ratio = next ? (now.getTime() - next.previous.getTime()) / span : 0;
  const elapsed = Number.isFinite(ratio) ? Math.min(1, Math.max(0, ratio)) : 0;

  if (!next) return null;
  const countdown = formatCountdown(next.time.getTime() - now.getTime());

  return (
    <View
      style={styles.hero}
      accessible
      accessibilityLabel={`Next prayer ${PRAYER_LABEL[next.prayer]} at ${formatTime(next.time)}, in ${countdown}${nextAlarm ? `. Next alarm ${formatTime(nextAlarm.time)}, ${nextAlarm.title}` : ''}`}
    >
      <View style={styles.heroMoon} pointerEvents="none">
        <Icon name={IconName.Moon} color="rgba(255,255,255,0.12)" size={120} />
      </View>
      <View style={styles.heroTop}>
        <View style={styles.liveDot} />
        <Text style={styles.heroLabel}>NEXT PRAYER</Text>
      </View>
      <View style={styles.heroNameRow}>
        <Text maxFontSizeMultiplier={1.5} style={styles.heroName}>
          {PRAYER_LABEL[next.prayer]}
        </Text>
        <Text style={styles.heroArabic}>{PRAYER_ARABIC[next.prayer]}</Text>
      </View>
      <View style={styles.heroTimeRow}>
        <Text style={styles.heroTime}>{formatTime(next.time)}</Text>
        <Text style={styles.heroCountdown}>
          in {countdown}
        </Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.trackFill, { width: `${elapsed * 100}%` }]} />
      </View>
      {nextAlarm && (
        <View style={styles.heroAlarm}>
          <Icon name={KIND_ICON[nextAlarm.kind]} color="#F3D38A" size={16} />
          <Text style={styles.heroAlarmText} numberOfLines={1}>
            Next alarm {formatTime(nextAlarm.time)} · {nextAlarm.title}
          </Text>
        </View>
      )}
    </View>
  );
};

type PillProps = { alarm: PrayerAlarm; fireTime: Date | null; compact: boolean; onToggle: (id: string) => void };

const shortOffset = (minutes: number) => (minutes === 0 ? 'Adhan' : `${minutes < 0 ? '−' : '+'}${Math.abs(minutes)}m`);

const AlarmPill = ({ alarm, fireTime, compact, onToggle }: PillProps) => {
  const c = useColors();
  const tint = alarm.kind === AlarmKind.Full ? c.gold : c.accent;
  const title = fireTime ? formatTime(fireTime) : describeOffset(alarm.offsetMinutes);
  const someDays = alarm.weekdays.length < 7;
  const subtitle = [alarm.label || (fireTime ? describeOffset(alarm.offsetMinutes) : KIND_LABEL[alarm.kind]), someDays ? 'some days' : '']
    .filter(Boolean)
    .join(' · ');
  const textColor = alarm.enabled ? c.text : c.muted;
  return (
    <Tap
      accessibilityRole="button"
      accessibilityLabel={`${KIND_LABEL[alarm.kind]}, ${title}, ${subtitle}, ${alarm.enabled ? 'on' : 'off'}`}
      accessibilityHint="Opens the alarm. Long press to turn it on or off."
      accessibilityActions={[{ name: 'activate' }, { name: 'toggle', label: alarm.enabled ? 'Turn off' : 'Turn on' }]}
      onAccessibilityAction={(e) => (e.nativeEvent.actionName === 'toggle' ? onToggle(alarm.id) : openEditor(alarm.id))}
      onPress={() => openEditor(alarm.id)}
      onLongPress={() => onToggle(alarm.id)}
      style={[compact ? styles.chip : styles.pill, { backgroundColor: alarm.enabled ? c.accentSoft : c.card, borderColor: alarm.enabled ? c.accent : compact ? c.muted : c.border }]}
    >
      <Icon name={!alarm.enabled && compact ? IconName.BellOff : KIND_ICON[alarm.kind]} color={alarm.enabled ? tint : c.muted} size={compact ? 14 : 16} />
      {compact ? (
        <>
          <Text style={[styles.chipText, { color: textColor }]}>{fireTime ? formatTime(fireTime) : shortOffset(alarm.offsetMinutes)}</Text>
          {someDays && <Icon name={IconName.Calendar} color={c.muted} size={12} />}
        </>
      ) : (
        <View>
          <Text style={[styles.pillTitle, { color: textColor, textDecorationLine: alarm.enabled ? 'none' : 'line-through' }]}>{title}</Text>
          <Text style={[styles.pillSubtitle, { color: c.muted }]} numberOfLines={1}>
            {alarm.enabled ? subtitle : `Off · ${subtitle}`}
          </Text>
        </View>
      )}
    </Tap>
  );
};

const AddButton = ({ onPress, label }: { onPress: () => void; label: string }) => {
  const c = useColors();
  return (
    <Tap accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={8} style={[styles.addButton, { backgroundColor: c.accentSoft }]}>
      <Icon name={IconName.Plus} color={c.accent} size={13} />
    </Tap>
  );
};

export default function TodayScreen() {
  const { alarms, settings, permissions, lastSchedule, loadFailed, toggleAlarm } = useAppData();
  const c = useColors();
  const now = useMinuteClock();
  const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const times = useMemo(() => prayerTimesFor(settings, new Date(dayStart + 12 * 3_600_000)), [settings, dayStart]);
  const upcoming = useMemo(() => buildOccurrences(settings, alarms, now, 7)[0], [settings, alarms, now]);
  const next = useMemo(() => nextPrayer(settings, now), [settings, now]);

  const nativeBlocked = permissions && !permissions.canScheduleExactAlarms;
  const everyPrayer = sortByOffset(alarms.filter((a) => a.allPrayers));

  const toggle = (id: string) => toggleAlarm(id).catch((e) => Alert.alert('Could not save', String(e?.message ?? e)));

  return (
    <ScrollView style={{ backgroundColor: c.background }} contentContainerStyle={styles.container} contentInsetAdjustmentBehavior="automatic">
      <Stack.Screen
        options={{
          headerRight: () => (
            <Link href="/settings" asChild>
              <Pressable accessibilityRole="button" accessibilityLabel="Settings" hitSlop={12}>
                <Icon name={IconName.Settings} color={c.accent} size={22} />
              </Pressable>
            </Link>
          ),
        }}
      />

      {loadFailed && (
        <Banner icon={IconName.Warning} tone={ButtonTone.Danger} text="Your saved alarms could not be read. Editing is blocked so nothing gets overwritten. Restart the app." />
      )}

      {!times && (
        <Banner
          icon={IconName.Location}
          text="Set your location to calculate prayer times."
          action={{ title: 'Set location', onPress: () => router.push('/settings') }}
        />
      )}

      {times && <Hero settings={settings} now={now} nextAlarm={upcoming && { title: upcoming.alarm.label || `${PRAYER_LABEL[upcoming.prayer]} · ${describeOffset(upcoming.alarm.offsetMinutes)}`, time: upcoming.fireAt, kind: upcoming.alarm.kind }} />}

      {nativeBlocked && (
        <Banner
          icon={IconName.Warning}
          text={
            Platform.OS === 'ios'
              ? 'Full alarms need iOS 26 and alarm permission. Until then they are sent as notifications.'
              : 'Allow "Alarms & reminders" so mini and full alarms can ring. Until then they are sent as notifications.'
          }
          action={permissions.canOpenSettings ? { title: 'Open alarm settings', onPress: () => AlarmScheduler.openAlarmSettingsAsync() } : undefined}
        />
      )}

      {Platform.OS === 'android' && permissions?.canUseFullScreenIntent === false && (
        <Banner
          icon={IconName.Warning}
          text="Full alarms will show as a banner on the lock screen until you allow full-screen alerts."
          action={{ title: 'Allow full-screen alerts', onPress: () => AlarmScheduler.openFullScreenIntentSettingsAsync() }}
        />
      )}

      {lastSchedule && (lastSchedule.failed > 0 || lastSchedule.error) && (
        <Banner icon={IconName.Warning} tone={ButtonTone.Danger} text="Some alarms could not be scheduled. Reopen the app to retry." />
      )}

      {lastSchedule?.truncated && (
        <Banner
          icon={IconName.Warning}
          text="You have more notifications than iOS can hold for a whole week. Open the app every day, or set up a daily refresh, so the later ones get scheduled."
          action={{ title: 'Set up daily refresh', onPress: () => router.push('/settings') }}
        />
      )}

      <Label style={styles.timelineLabel}>Today</Label>

      <Card style={styles.timelineCard}>
        {PRAYERS.map((prayer) => {
          const time = times?.[prayer];
          const isSunrise = prayer === Prayer.Sunrise;
          const passed = !!time && time <= now;
          const isNext = next?.prayer === prayer && next.time.getTime() === time?.getTime();
          const prayerAlarms = sortByOffset(alarms.filter((a) => !a.allPrayers && a.prayer === prayer));
          const dim = passed && !isNext && { color: c.muted };
          return (
            <View key={prayer} style={[styles.prayerRow, isNext && { backgroundColor: c.accentSoft, borderColor: c.accent }]}>
              <View style={styles.prayerHeader}>
                <View style={styles.prayerInfo} accessible accessibilityLabel={`${isNext ? 'Next prayer, ' : ''}${PRAYER_LABEL[prayer]}, ${PRAYER_ARABIC[prayer]}, ${time ? formatTime(time) : 'unknown time'}`}>
                  <View style={styles.prayerNames}>
                    {isSunrise && <Icon name={IconName.Sun} color={c.gold} size={14} />}
                    <Body style={[styles.prayerName, isSunrise && styles.sunrise, isNext && { color: c.accent }, dim]}>{PRAYER_LABEL[prayer]}</Body>
                    <Text style={[styles.prayerArabic, { color: c.muted }]}>{PRAYER_ARABIC[prayer]}</Text>
                  </View>
                  <Body style={[styles.prayerTime, isNext && { color: c.accent }, dim]}>{time ? formatTime(time) : '--:--'}</Body>
                </View>
                <AddButton label={`Add alarm for ${PRAYER_LABEL[prayer]}`} onPress={() => openEditor(NEW_ALARM_ID, prayer)} />
              </View>
              {prayerAlarms.length > 0 && (
                <View style={styles.pills}>
                  {prayerAlarms.map((alarm) => (
                    <AlarmPill
                      key={alarm.id}
                      alarm={alarm}
                      fireTime={time ? new Date(time.getTime() + alarm.offsetMinutes * 60_000) : null}
                      compact={settings.compactAlarms}
                      onToggle={toggle}
                    />
                  ))}
                </View>
              )}
            </View>
          );
        })}
      </Card>

      <Card>
        <View style={styles.sectionHeader}>
          <Icon name={IconName.Repeat} color={c.accent} size={18} />
          <View style={{ flex: 1 }}>
            <Body style={styles.sectionTitle}>{ALL_PRAYERS_LABEL}</Body>
            <Text style={{ color: c.muted, fontSize: 13 }}>Rings for Fajr, Dhuhr, Asr, Maghrib and Isha</Text>
          </View>
          <AddButton label={`Add alarm for ${ALL_PRAYERS_LABEL.toLowerCase()}`} onPress={() => openEditor(NEW_ALARM_ID, ALL_PRAYERS_PARAM)} />
        </View>
        {everyPrayer.length > 0 && (
          <View style={styles.pills}>
            {everyPrayer.map((alarm) => (
              <AlarmPill key={alarm.id} alarm={alarm} fireTime={null} compact={settings.compactAlarms} onToggle={toggle} />
            ))}
          </View>
        )}
      </Card>

      <Text style={[styles.hint, { color: c.muted }]}>
        Tap an alarm to edit it. Hold it to turn it on or off.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 14, paddingBottom: 56 },
  hero: {
    borderRadius: 28,
    borderCurve: 'continuous',
    padding: 22,
    gap: 6,
    overflow: 'hidden',
    backgroundColor: '#0F6B4A',
    experimental_backgroundImage: 'linear-gradient(140deg, #0F6B4A 0%, #093D2B 100%)',
    boxShadow: '0 10px 30px rgba(11, 74, 52, 0.35)',
  },
  heroMoon: { position: 'absolute', end: -18, top: -14 },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#F3D38A' },
  heroLabel: { color: '#FFFFFF', fontSize: 12, fontWeight: '800', letterSpacing: 1.2 },
  heroNameRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 12, marginTop: 4 },
  heroName: { color: '#FFFFFF', fontSize: 40, fontWeight: '800', letterSpacing: -0.5 },
  heroArabic: { color: 'rgba(255,255,255,0.85)', fontSize: 24, fontWeight: '600' },
  heroTimeRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 10 },
  heroTime: { color: '#FFFFFF', fontSize: 22, fontWeight: '600', fontVariant: ['tabular-nums'] },
  heroCountdown: { color: '#F3D38A', fontSize: 17, fontWeight: '700' },
  track: { height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.18)', overflow: 'hidden', marginTop: 12 },
  trackFill: { height: 6, borderRadius: 3, backgroundColor: '#F3D38A' },
  heroAlarm: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10, backgroundColor: 'rgba(0,0,0,0.18)', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9 },
  heroAlarmText: { color: '#FFFFFF', fontSize: 14, fontWeight: '600', flex: 1 },
  sectionHeader: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  sectionTitle: { fontSize: 18, fontWeight: '700' },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 14, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 8, minHeight: 48, borderCurve: 'continuous' },
  pillTitle: { fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
  pillSubtitle: { fontSize: 12, maxWidth: 170 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 22, borderWidth: 1, paddingHorizontal: 10, minHeight: 44, borderCurve: 'continuous' },
  chipText: { fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] },
  addButton: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  timelineLabel: { marginTop: 6, marginStart: 4 },
  timelineCard: { padding: 6, gap: 2 },
  prayerRow: { gap: 8, borderWidth: 1.5, borderColor: 'transparent', paddingHorizontal: 12, paddingVertical: 10, borderRadius: 14, borderCurve: 'continuous' },
  prayerHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  prayerInfo: { flex: 1, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  prayerNames: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, flexShrink: 1 },
  prayerName: { fontSize: 18, fontWeight: '700' },
  sunrise: { fontSize: 16, fontWeight: '600' },
  prayerArabic: { fontSize: 15 },
  prayerTime: { fontSize: 18, fontWeight: '600', fontVariant: ['tabular-nums'], flexShrink: 0 },
  hint: { textAlign: 'center', fontSize: 13 },
});
