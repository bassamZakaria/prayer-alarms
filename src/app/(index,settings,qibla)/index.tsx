import { router, Stack } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Alert, I18nManager, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

import { Banner, Body, ButtonTone, Card, Icon, IconName, KIND_ICON, Tap, useColors } from '@/components/ui';
import { SCHEDULE_DAYS, alarmPrayers, buildOccurrences, isoWeekday, describeOffset, formatCountdown, formatTime, nextPrayer, prayerTimesFor } from '@/domain/schedule';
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
import { MonthCalendar } from '@/components/month-calendar';
import { useWarningBadge } from '@/components/warnings';
import { formatHijri } from '@/domain/hijri';
import { useAppData } from '@/services/app-state';
import { useMinuteClock } from '@/services/clock';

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
        <Icon name={IconName.Moon} color="rgba(255,255,255,0.12)" size={72} />
      </View>
      <View style={styles.heroRow}>
        <View style={styles.heroNameRow}>
          <Text maxFontSizeMultiplier={1.4} style={styles.heroName}>
            {PRAYER_LABEL[next.prayer]}
          </Text>
          <Text maxFontSizeMultiplier={1.4} style={styles.heroArabic}>{PRAYER_ARABIC[next.prayer]}</Text>
        </View>
        <View style={styles.heroTimes}>
          <Text maxFontSizeMultiplier={1.4} style={styles.heroTime}>{formatTime(next.time)}</Text>
          <Text maxFontSizeMultiplier={1.4} style={styles.heroCountdown}>in {countdown}</Text>
        </View>
      </View>
      <View style={styles.track}>
        <View style={[styles.trackFill, { width: `${elapsed * 100}%` }]} />
      </View>
      {nextAlarm && (
        <View style={styles.heroAlarm}>
          <Icon name={KIND_ICON[nextAlarm.kind]} color="#F3D38A" size={14} />
          <Text style={styles.heroAlarmText} numberOfLines={1}>
            Next alarm {formatTime(nextAlarm.time)} · {nextAlarm.title}
          </Text>
        </View>
      )}
    </View>
  );
};

type PillProps = { alarm: PrayerAlarm; fireTime: Date | null; compact: boolean; dimmed?: boolean; onToggle: (id: string) => void };

const shortOffset = (minutes: number) => (minutes === 0 ? 'Adhan' : `${minutes < 0 ? '−' : '+'}${Math.abs(minutes)}m`);

const AlarmPill = ({ alarm, fireTime, compact, dimmed = false, onToggle }: PillProps) => {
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
      accessibilityLabel={`${KIND_LABEL[alarm.kind]}, ${title}, ${subtitle}, ${alarm.enabled ? 'on' : 'off'}${dimmed ? ', does not ring on this day' : ''}`}
      accessibilityHint="Opens the alarm. Long press to turn it on or off."
      accessibilityActions={[{ name: 'activate' }, { name: 'toggle', label: alarm.enabled ? 'Turn off' : 'Turn on' }]}
      onAccessibilityAction={(e) => (e.nativeEvent.actionName === 'toggle' ? onToggle(alarm.id) : openEditor(alarm.id))}
      onPress={() => openEditor(alarm.id)}
      onLongPress={() => onToggle(alarm.id)}
      style={[dimmed && styles.dimmed, compact ? styles.chip : styles.pill, { backgroundColor: alarm.enabled ? c.accentSoft : c.card, borderColor: alarm.enabled ? c.accent : compact ? c.muted : c.border }]}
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
  const { alarms, settings, loadFailed, toggleAlarm } = useAppData();
  const c = useColors();
  const now = useMinuteClock();
  const [picked, setPicked] = useState<number | null>(null);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
  const day = picked === null ? today : new Date(picked);
  const dayOffset = Math.round((day.getTime() - today.getTime()) / 86_400_000);
  const isToday = dayOffset === 0;
  const times = prayerTimesFor(settings, day);
  const pickDay = (date: Date) => setPicked(Math.round((date.getTime() - today.getTime()) / 86_400_000) === 0 ? null : date.getTime());
  const shiftDay = (by: number) => pickDay(new Date(day.getFullYear(), day.getMonth(), day.getDate() + by, 12));
  const chooseDay = (date: Date) => {
    pickDay(date);
    setCalendarOpen(false);
  };
  const swipe = Gesture.Pan()
    .runOnJS(true)
    .activeOffsetX([-25, 25])
    .failOffsetY([-15, 15])
    .onEnd(({ translationX }) => {
      if (Math.abs(translationX) < 60) return;
      const towardsStart = translationX > 0 !== I18nManager.isRTL;
      shiftDay(towardsStart ? -1 : 1);
    });
  const dayTitle = isToday ? 'Today' : dayOffset === 1 ? 'Tomorrow' : dayOffset === -1 ? 'Yesterday' : day.toLocaleDateString([], { weekday: 'long' });
  const dayDate = `${day.toLocaleDateString([], { day: 'numeric', month: 'short', year: day.getFullYear() === now.getFullYear() ? undefined : 'numeric' })} · ${formatHijri(day)}`;
  const announcedDay = useRef(day.getTime());
  useEffect(() => {
    if (announcedDay.current === day.getTime()) return;
    announcedDay.current = day.getTime();
    AccessibilityInfo.announceForAccessibility(`${dayTitle}, ${dayDate}`);
  });
  const upcoming = useMemo(() => buildOccurrences(settings, alarms, now, SCHEDULE_DAYS)[0], [settings, alarms, now]);
  const next = useMemo(() => nextPrayer(settings, now), [settings, now]);

  const warningBadge = useWarningBadge();
  const everyPrayer = sortByOffset(alarms.filter((a) => a.allPrayers));

  const toggle = (id: string) => toggleAlarm(id).catch((e) => Alert.alert('Could not save', String(e?.message ?? e)));

  return (
    <ScrollView style={{ backgroundColor: c.background }} contentContainerStyle={styles.container} contentInsetAdjustmentBehavior="automatic">
      <Stack.Screen
        options={{
          headerRight: () =>
            warningBadge.visible && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Warnings"
                accessibilityHint="Opens Settings to see them"
                hitSlop={12}
                onPress={() => {
                  warningBadge.acknowledge();
                  router.navigate('/(settings)/settings');
                }}
              >
                <Icon name={IconName.Warning} color={c.gold} size={22} />
              </Pressable>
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
          action={{ title: 'Set location', onPress: () => router.navigate('/(settings)/settings') }}
        />
      )}

      {times && <Hero settings={settings} now={now} nextAlarm={upcoming && { title: upcoming.alarm.label || `${PRAYER_LABEL[upcoming.prayer]} · ${describeOffset(upcoming.alarm.offsetMinutes)}`, time: upcoming.fireAt, kind: upcoming.alarm.kind }} />}

      <View style={styles.dayBar}>
        <Tap accessibilityRole="button" accessibilityLabel="Previous day" onPress={() => shiftDay(-1)} style={styles.dayNav}>
          <Icon name={IconName.ChevronBack} color={c.accent} size={18} />
        </Tap>
        <Tap
          accessibilityRole="button"
          accessibilityLabel={`${dayTitle}, ${dayDate}`}
          accessibilityHint={calendarOpen ? 'Closes the calendar' : 'Opens a calendar to pick a day'}
          accessibilityState={{ expanded: calendarOpen }}
          onPress={() => setCalendarOpen((open) => !open)}
          style={styles.dayTitle}
        >
          <Body style={styles.dayName}>{dayTitle}</Body>
          <Text style={[styles.dayDate, { color: c.muted }]}>{dayDate}</Text>
        </Tap>
        <Tap accessibilityRole="button" accessibilityLabel="Next day" onPress={() => shiftDay(1)} style={styles.dayNav}>
          <Icon name={IconName.ChevronForward} color={c.accent} size={18} />
        </Tap>
      </View>

      {!isToday && (
        <Tap accessibilityRole="button" onPress={() => setPicked(null)} style={[styles.backToToday, { backgroundColor: c.accentSoft }]}>
          <Text style={{ color: c.accent, fontWeight: '700', fontSize: 14 }}>Back to today</Text>
        </Tap>
      )}

      {calendarOpen && (
        <Card style={styles.calendarCard}>
          <MonthCalendar key={`${day.getFullYear()}-${day.getMonth()}`} selected={day} today={today} onSelect={chooseDay} />
        </Card>
      )}

      <GestureDetector gesture={swipe}>
      <Card style={styles.timelineCard}>
        {PRAYERS.map((prayer) => {
          const time = times?.[prayer];
          const isSunrise = prayer === Prayer.Sunrise;
          const passed = isToday && !!time && time <= now;
          const isNext = isToday && next?.prayer === prayer && next.time.getTime() === time?.getTime();
          const prayerAlarms = sortByOffset(alarms.filter((a) => !a.allPrayers && alarmPrayers(a).includes(prayer)));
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
                      dimmed={!alarm.weekdays.includes(isoWeekday(day))}
                      onToggle={toggle}
                    />
                  ))}
                </View>
              )}
            </View>
          );
        })}
      </Card>
      </GestureDetector>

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
              <AlarmPill key={alarm.id} alarm={alarm} fireTime={null} compact={settings.compactAlarms} dimmed={!alarm.weekdays.includes(isoWeekday(day))} onToggle={toggle} />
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
    borderRadius: 20,
    borderCurve: 'continuous',
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 8,
    overflow: 'hidden',
    backgroundColor: '#0F6B4A',
    experimental_backgroundImage: 'linear-gradient(140deg, #0F6B4A 0%, #093D2B 100%)',
  },
  heroMoon: { position: 'absolute', end: -10, top: -10 },
  heroRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  heroNameRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 8, flexShrink: 1 },
  heroName: { color: '#FFFFFF', fontSize: 26, fontWeight: '800' },
  heroArabic: { color: 'rgba(255,255,255,0.85)', fontSize: 18, fontWeight: '600' },
  heroTimes: { alignItems: 'flex-end' },
  heroTime: { color: '#FFFFFF', fontSize: 20, fontWeight: '700', fontVariant: ['tabular-nums'] },
  heroCountdown: { color: '#F3D38A', fontSize: 14, fontWeight: '700' },
  track: { height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.18)', overflow: 'hidden' },
  trackFill: { height: 4, borderRadius: 2, backgroundColor: '#F3D38A' },
  heroAlarm: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  heroAlarmText: { color: 'rgba(255,255,255,0.9)', fontSize: 13, fontWeight: '600', flex: 1 },
  sectionHeader: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  sectionTitle: { fontSize: 18, fontWeight: '700' },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 14, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 8, minHeight: 48, borderCurve: 'continuous' },
  pillTitle: { fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
  pillSubtitle: { fontSize: 12, maxWidth: 170 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 22, borderWidth: 1, paddingHorizontal: 10, minHeight: 44, borderCurve: 'continuous' },
  dimmed: { opacity: 0.45 },
  chipText: { fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] },
  addButton: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  calendarCard: { padding: 8 },
  dayBar: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  dayNav: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  dayTitle: { flex: 1, alignItems: 'center', minHeight: 44, justifyContent: 'center' },
  dayName: { fontSize: 17, fontWeight: '700' },
  dayDate: { fontSize: 13 },
  backToToday: { alignSelf: 'center', borderRadius: 999, paddingHorizontal: 16, minHeight: 44, justifyContent: 'center' },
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
