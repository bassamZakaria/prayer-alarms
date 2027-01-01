import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Icon, IconName, Tap, useColors } from '@/components/ui';
import { HIJRI_MONTHS, hijriDate } from '@/domain/hijri';

const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

const WEEKDAYS = Array.from({ length: 7 }, (_, i) => new Date(2027, 0, 3 + i).toLocaleDateString([], { weekday: 'narrow' }));

type Props = { selected: Date; today: Date; onSelect: (date: Date) => void };

export const MonthCalendar = ({ selected, today, onSelect }: Props) => {
  const c = useColors();
  const [month, setMonth] = useState(() => new Date(selected.getFullYear(), selected.getMonth(), 1, 12));
  const first = month.getDay();
  const length = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells = [...Array.from({ length: first }, () => null), ...Array.from({ length }, (_, i) => new Date(month.getFullYear(), month.getMonth(), i + 1, 12))];
  const hijriStart = hijriDate(month);
  const hijriEnd = hijriDate(new Date(month.getFullYear(), month.getMonth(), length, 12));
  const hijriTitle =
    hijriStart.month === hijriEnd.month
      ? `${HIJRI_MONTHS[hijriStart.month - 1]} ${hijriStart.year}`
      : `${HIJRI_MONTHS[hijriStart.month - 1]} – ${HIJRI_MONTHS[hijriEnd.month - 1]} ${hijriEnd.year}`;
  const shift = (by: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + by, 1, 12));

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Tap accessibilityRole="button" accessibilityLabel="Previous month" onPress={() => shift(-1)} style={styles.nav}>
          <Icon name={IconName.ChevronBack} color={c.accent} size={18} />
        </Tap>
        <View style={styles.title} accessible accessibilityRole="header">
          <Text style={[styles.month, { color: c.text }]}>{month.toLocaleDateString([], { month: 'long', year: 'numeric' })}</Text>
          <Text style={[styles.hijri, { color: c.muted }]}>{hijriTitle}</Text>
        </View>
        <Tap accessibilityRole="button" accessibilityLabel="Next month" onPress={() => shift(1)} style={styles.nav}>
          <Icon name={IconName.ChevronForward} color={c.accent} size={18} />
        </Tap>
      </View>
      <View style={styles.grid}>
        {WEEKDAYS.map((day, i) => (
          <Text key={`w${i}`} style={[styles.cell, styles.weekday, { color: c.muted }]}>
            {day}
          </Text>
        ))}
        {cells.map((date, i) => {
          if (!date) return <View key={`e${i}`} style={styles.cell} />;
          const isSelected = sameDay(date, selected);
          const isToday = sameDay(date, today);
          const hijri = hijriDate(date);
          return (
            <Tap
              key={date.getDate()}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={`${date.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' })}, ${hijri.day} ${HIJRI_MONTHS[hijri.month - 1]}${isToday ? ', today' : ''}`}
              onPress={() => onSelect(date)}
              style={[styles.cell, styles.day, isSelected && { backgroundColor: c.accent }, !isSelected && isToday && { borderColor: c.accent, borderWidth: 1.5 }]}
            >
              <Text style={[styles.dayNumber, { color: isSelected ? c.onAccent : c.text }]}>{date.getDate()}</Text>
              <Text style={[styles.hijriDay, { color: isSelected ? c.onAccent : c.muted }]}>{hijri.day}</Text>
            </Tap>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { gap: 8 },
  header: { flexDirection: 'row', alignItems: 'center' },
  nav: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, alignItems: 'center' },
  month: { fontSize: 16, fontWeight: '700' },
  hijri: { fontSize: 13 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, alignItems: 'center', justifyContent: 'center' },
  weekday: { fontSize: 12, fontWeight: '700', paddingVertical: 4, textAlign: 'center' },
  day: { minHeight: 44, borderRadius: 12, borderCurve: 'continuous' },
  dayNumber: { fontSize: 15, fontWeight: '600', fontVariant: ['tabular-nums'] },
  hijriDay: { fontSize: 11, fontVariant: ['tabular-nums'] },
});
