import { router } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Banner, Body, Card, Icon, IconName, KIND_ICON, Label, Tap, useColors } from '@/components/ui';
import { SCHEDULE_DAYS, buildOccurrences, describeOffset, findDuplicates, formatTime } from '@/domain/schedule';
import { AlarmKind, KIND_LABEL, Occurrence, PRAYER_LABEL } from '@/domain/types';
import { useAppData } from '@/services/app-state';
import { useMinuteClock } from '@/services/clock';

const dayLabel = (date: Date, now: Date) => {
  const diff = Math.round((new Date(date).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / 86_400_000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  return date.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
};

export default function ScheduleScreen() {
  const { alarms, settings } = useAppData();
  const c = useColors();
  const now = useMinuteClock();
  const occurrences = useMemo(() => buildOccurrences(settings, alarms, now, SCHEDULE_DAYS), [settings, alarms, now]);
  const duplicates = useMemo(() => findDuplicates(occurrences), [occurrences]);
  const duplicateAlarms = new Set([...duplicates].map((o) => o.alarm.id)).size;
  const days = useMemo(() => {
    const groups = new Map<string, Occurrence[]>();
    for (const o of occurrences) {
      const label = dayLabel(o.fireAt, now);
      groups.set(label, [...(groups.get(label) ?? []), o]);
    }
    return [...groups];
  }, [occurrences, now]);

  return (
    <ScrollView style={{ backgroundColor: c.background }} contentContainerStyle={styles.container} contentInsetAdjustmentBehavior="automatic">
      {duplicateAlarms > 0 && (
        <Banner
          icon={IconName.Warning}
          text={`${duplicateAlarms} alarms ring at the same minute as another alarm of the same type. Open one to change its time or type, or turn it off.`}
        />
      )}

      {occurrences.length === 0 && <Body style={{ color: c.muted, textAlign: 'center' }}>No alarms in the next {SCHEDULE_DAYS} days.</Body>}

      {days.map(([label, items]) => (
        <View key={label} style={styles.day}>
          <Label style={styles.dayLabel} accessibilityRole="header">{label}</Label>
          <Card style={styles.list}>
            {items.map((o) => {
              const duplicate = duplicates.has(o);
              const detail = [`${PRAYER_LABEL[o.prayer]} · ${describeOffset(o.alarm.offsetMinutes)}`, o.alarm.label].filter(Boolean).join(' · ');
              return (
                <Tap
                  key={`${o.alarm.id}-${o.fireAt.getTime()}`}
                  accessibilityRole="button"
                  accessibilityLabel={`${formatTime(o.fireAt)}, ${KIND_LABEL[o.alarm.kind]}, ${detail}${duplicate ? ', duplicate' : ''}`}
                  accessibilityHint="Opens the alarm"
                  onPress={() => router.push({ pathname: '/alarm/[id]', params: { id: o.alarm.id } })}
                  style={[styles.row, duplicate && { borderColor: c.gold, backgroundColor: c.goldSoft }]}
                >
                  <Icon name={KIND_ICON[o.alarm.kind]} color={o.alarm.kind === AlarmKind.Full ? c.gold : c.accent} size={16} />
                  <Text style={[styles.time, { color: c.text }]}>{formatTime(o.fireAt)}</Text>
                  <Text style={[styles.detail, { color: c.muted }]} numberOfLines={1}>
                    {detail}
                  </Text>
                  {duplicate && (
                    <View style={styles.tag}>
                      <Icon name={IconName.Warning} color={c.gold} size={12} />
                      <Text style={[styles.tagText, { color: c.text }]}>Duplicate</Text>
                    </View>
                  )}
                </Tap>
              );
            })}
          </Card>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 14, paddingBottom: 48 },
  day: { gap: 8 },
  dayLabel: { marginStart: 4 },
  list: { padding: 6, gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, paddingHorizontal: 10, borderRadius: 12, borderWidth: 1, borderColor: 'transparent', borderCurve: 'continuous' },
  time: { fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'] },
  detail: { flex: 1, fontSize: 14 },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  tagText: { fontSize: 12, fontWeight: '700' },
});
