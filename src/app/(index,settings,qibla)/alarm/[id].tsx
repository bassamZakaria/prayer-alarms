import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import * as DocumentPicker from 'expo-document-picker';
import { router, Stack, useLocalSearchParams, usePreventRemove } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { Button, ButtonTone, Card, Chip, Icon, IconName, KIND_ICON, Label, Tap, Row, Segmented, useColors } from '@/components/ui';
import { Adhan, ADHAN_LABEL, ADHANS } from '@/domain/adhan';
import { alarmPrayers, describeOffset, formatTime, isTimeSensitive, prayerTimesFor } from '@/domain/schedule';
import {
  ALL_PRAYERS_LABEL,
  ALL_PRAYERS_PARAM,
  ALL_WEEKDAYS,
  AlarmKind,
  DAILY_PRAYERS,
  KIND_LABEL,
  NEW_ALARM_ID,
  Prayer,
  PRAYER_LABEL,
  PRAYERS,
  PrayerAlarm,
  Weekday,
} from '@/domain/types';
import { ADHAN_SOURCE } from '@/services/adhan';
import { useAppData } from '@/services/app-state';
import { TEST_DELAY_SECONDS, testAlarm } from '@/services/scheduler';
import { newId } from '@/services/storage';

enum Direction {
  Before = 'before',
  At = 'at',
  After = 'after',
}

const DIRECTIONS = [Direction.Before, Direction.At, Direction.After];

const DIRECTION_LABEL: Record<Direction, string> = {
  [Direction.Before]: 'Before',
  [Direction.At]: 'At adhan',
  [Direction.After]: 'After',
};

const PRESET_MINUTES = [5, 10, 15, 20, 30, 45, 60];
const MAX_OFFSET_MINUTES = 180;
const DEFAULT_MINUTES = 15;

const WEEKDAY_SHORT: Record<Weekday, string> = { 1: 'M', 2: 'T', 3: 'W', 4: 'T', 5: 'F', 6: 'S', 7: 'S' };
const WEEKDAY_NAME: Record<Weekday, string> = { 1: 'Monday', 2: 'Tuesday', 3: 'Wednesday', 4: 'Thursday', 5: 'Friday', 6: 'Saturday', 7: 'Sunday' };

const KIND_HINT: Record<AlarmKind, string> = {
  [AlarmKind.Notification]: 'A normal notification with the default sound.',
  [AlarmKind.Mini]:
    Platform.OS === 'android'
      ? 'Rings for up to 30 seconds as a banner, without taking over the screen.'
      : 'On iPhone this is a regular notification. Turn on Time sensitive to let it through Focus.',
  [AlarmKind.Full]: 'Rings like a clock alarm, on the lock screen and in silent mode, until you stop it.',
};

const isPrayer = (value: unknown): value is Prayer => PRAYERS.includes(value as Prayer);

const clampMinutes = (value: number) => Math.min(MAX_OFFSET_MINUTES, Math.max(1, Number.isFinite(value) ? Math.round(value) : DEFAULT_MINUTES));

const offsetFor = (direction: Direction, minutes: number) =>
  direction === Direction.At ? 0 : direction === Direction.Before ? -minutes : minutes;

export default function AlarmEditor() {
  const params = useLocalSearchParams<'/alarm/[id]'>();
  const { alarms, settings, upsertAlarm, removeAlarm } = useAppData();
  const c = useColors();
  const existing = alarms.find((a) => a.id === params.id);
  const [missing] = useState(params.id !== NEW_ALARM_ID && !existing);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    if (!missing) return;
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [missing]);

  const [initial] = useState<PrayerAlarm>(
    () => existing ?? {
      id: newId(),
      prayer: isPrayer(params.prayer) ? params.prayer : Prayer.Fajr,
      allPrayers: params.prayer === ALL_PRAYERS_PARAM,
      offsetMinutes: -DEFAULT_MINUTES,
      kind: AlarmKind.Notification,
      enabled: true,
      weekdays: ALL_WEEKDAYS,
      label: '',
    },
  );
  const [draft, setDraft] = useState<PrayerAlarm>(initial);
  const direction = draft.offsetMinutes < 0 ? Direction.Before : draft.offsetMinutes > 0 ? Direction.After : Direction.At;
  const minutes = Math.abs(draft.offsetMinutes);
  const [minutesText, setMinutesText] = useState(String(minutes || DEFAULT_MINUTES));
  const typedMinutes = minutesText === '' ? minutes || DEFAULT_MINUTES : Number(minutesText);
  const dirty = JSON.stringify(draft) !== JSON.stringify(initial);
  const [leaving, setLeaving] = useState(false);
  const allowLeave = usePreventRemove(dirty && !leaving, ({ repeat }) =>
    Alert.alert('Discard changes?', undefined, [
      { text: 'Keep editing', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: repeat },
    ]),
  );

  const set = (patch: Partial<PrayerAlarm>) => setDraft((d) => ({ ...d, ...patch }));

  const setOffset = (dir: Direction, value: number) => {
    const clamped = clampMinutes(value);
    setMinutesText(String(clamped));
    set({ offsetMinutes: offsetFor(dir, clamped) });
  };

  const selectedPrayers = draft.allPrayers ? [] : alarmPrayers(draft);
  const togglePrayer = (prayer: Prayer) => {
    const next = PRAYERS.filter((p) => (p === prayer ? !selectedPrayers.includes(p) : selectedPrayers.includes(p)));
    if (next.length === 0) return;
    if (next.length === DAILY_PRAYERS.length && DAILY_PRAYERS.every((p) => next.includes(p))) set({ allPrayers: true, prayers: undefined });
    else set({ allPrayers: false, prayer: next[0], prayers: next.length > 1 ? next : undefined });
  };

  const toggleDay = (day: Weekday) =>
    set({
      weekdays: draft.weekdays.includes(day) ? draft.weekdays.filter((d) => d !== day) : [...draft.weekdays, day].sort(),
    });

  const pickSound = async () => {
    const result = await DocumentPicker.getDocumentAsync({ type: 'audio/*', copyToCacheDirectory: true });
    if (result.canceled) return;
    const [file] = result.assets;
    set({ soundUri: file.uri, soundName: file.name, adhan: undefined });
  };

  const player = useAudioPlayer(null);
  const { playing } = useAudioPlayerStatus(player);
  const [previewing, setPreviewing] = useState<Adhan | null>(null);
  const preview = (adhan: Adhan) => {
    if (playing && previewing === adhan) {
      player.pause();
      return;
    }
    setAudioModeAsync({ playsInSilentMode: true }).catch(() => undefined);
    player.replace(ADHAN_SOURCE[adhan]);
    player.play();
    setPreviewing(adhan);
  };
  const chooseAdhan = (adhan: Adhan) => {
    set({ adhan, soundUri: undefined, soundName: undefined });
    preview(adhan);
  };

  const save = async () => {
    if (saving) return;
    if (draft.weekdays.length === 0) {
      Alert.alert('Pick at least one day');
      return;
    }
    setSaving(true);
    try {
      await upsertAlarm({ ...draft, offsetMinutes: offsetFor(direction, clampMinutes(typedMinutes)) });
      setLeaving(true);
      allowLeave();
      router.back();
    } catch (error) {
      Alert.alert('Could not save', error instanceof Error ? error.message : String(error));
    } finally {
      setSaving(false);
    }
  };

  const remove = () =>
    Alert.alert('Delete this alarm?', undefined, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await removeAlarm(draft.id);
            setLeaving(true);
            allowLeave();
            router.back();
          } catch (error) {
            Alert.alert('Could not delete', error instanceof Error ? error.message : String(error));
          }
        },
      },
    ]);

  const runTest = () => {
    if (testing) return;
    setTesting(true);
    testAlarm(draft)
      .then((native) =>
        Alert.alert(
          'Test scheduled',
          `It rings in ${TEST_DELAY_SECONDS} seconds as ${native ? KIND_LABEL[draft.kind].toLowerCase() : 'a notification'}. Lock the phone or leave the app to see it like a real alarm.`,
        ),
      )
      .catch((error) => Alert.alert('Could not test', error instanceof Error ? error.message : String(error)))
      .finally(() => setTesting(false));
  };

  const todayTimes = prayerTimesFor(settings, new Date());
  const target = draft.allPrayers ? ALL_PRAYERS_LABEL.toLowerCase() : selectedPrayers.map((p) => PRAYER_LABEL[p]).join(', ');
  const summary = direction === Direction.At ? `At ${target} adhan` : `${describeOffset(draft.offsetMinutes)} ${target}`;
  const fireToday = selectedPrayers.length === 1 && todayTimes ? formatTime(new Date(todayTimes[draft.prayer].getTime() + draft.offsetMinutes * 60_000)) : null;
  const showSound = draft.kind !== AlarmKind.Notification && (Platform.OS === 'android' || draft.kind === AlarmKind.Full);

  return (
    <ScrollView
      style={{ backgroundColor: c.background }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable accessibilityRole="button" accessibilityState={{ disabled: saving }} disabled={saving} hitSlop={12} onPress={save}>
              <Text style={{ color: c.accent, fontSize: 17, fontWeight: '700', opacity: saving ? 0.5 : 1 }}>Save</Text>
            </Pressable>
          ),
        }}
      />
      <View style={[styles.summary, { backgroundColor: c.accentSoft }]}>
        <Icon name={KIND_ICON[draft.kind]} color={c.accent} size={26} />
        <View style={{ flex: 1 }}>
          <Text style={[styles.summaryText, { color: c.text }]}>
            {summary}
          </Text>
          <Text style={{ color: c.muted, fontSize: 14 }}>
            {KIND_LABEL[draft.kind]}
            {fireToday ? ` · today at ${fireToday}` : ''}
          </Text>
        </View>
      </View>

      <Card>
        <Label>Prayer</Label>
        <Row>
          <Chip label={ALL_PRAYERS_LABEL} selected={!!draft.allPrayers} onPress={() => set({ allPrayers: true, prayers: undefined })} />
          {PRAYERS.map((p) => (
            <Chip key={p} label={PRAYER_LABEL[p]} selected={selectedPrayers.includes(p)} onPress={() => (!draft.allPrayers ? togglePrayer(p) : p === Prayer.Sunrise ? set({ allPrayers: false, prayer: PRAYERS[0], prayers: PRAYERS }) : set({ allPrayers: false, prayer: p, prayers: undefined }))} />
          ))}
        </Row>
        <Text style={{ color: c.muted, fontSize: 14 }}>
          {draft.allPrayers ? 'Rings for Fajr, Dhuhr, Asr, Maghrib and Isha. Sunrise is not included.' : 'Tap more than one prayer to use this alarm for each of them.'}
        </Text>
      </Card>

      <Card>
        <Label>When</Label>
        <Segmented options={DIRECTIONS} labels={DIRECTION_LABEL} value={direction} onChange={(dir) => setOffset(dir, typedMinutes)} />
        {direction !== Direction.At && (
          <View style={{ gap: 12 }}>
            <View style={styles.stepper}>
              <Tap
                accessibilityRole="button"
                accessibilityLabel="One minute less"
                onPress={() => setOffset(direction, minutes - 1)}
                style={[styles.stepButton, { backgroundColor: c.accentSoft }]}
              >
                <Icon name={IconName.Minus} color={c.accent} size={20} />
              </Tap>
              <View style={styles.stepValue}>
                <TextInput
                  accessibilityLabel="Minutes"
                  keyboardType="number-pad"
                  value={minutesText}
                  onChangeText={(text) => {
                    const digits = text.replace(/\D/g, '');
                    setMinutesText(digits);
                    const value = Number(digits);
                    if (value >= 1) set({ offsetMinutes: offsetFor(direction, Math.min(MAX_OFFSET_MINUTES, value)) });
                  }}
                  onBlur={() => setOffset(direction, typedMinutes)}
                  style={[styles.stepInput, { color: c.text }]}
                  maxLength={3}
                  maxFontSizeMultiplier={1.5}
                />
                <Text style={{ color: c.muted, fontSize: 13 }}>minutes</Text>
              </View>
              <Tap
                accessibilityRole="button"
                accessibilityLabel="One minute more"
                onPress={() => setOffset(direction, minutes + 1)}
                style={[styles.stepButton, { backgroundColor: c.accentSoft }]}
              >
                <Icon name={IconName.Plus} color={c.accent} size={20} />
              </Tap>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.presets}>
              {PRESET_MINUTES.map((m) => (
                <Chip key={m} label={`${m} min`} selected={minutes === m} onPress={() => setOffset(direction, m)} />
              ))}
            </ScrollView>
          </View>
        )}
      </Card>

      <Card>
        <Label>Alarm type</Label>
        {Object.values(AlarmKind).map((kind) => {
          const selected = draft.kind === kind;
          return (
            <Tap
              key={kind}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              accessibilityLabel={`${KIND_LABEL[kind]}. ${KIND_HINT[kind]}`}
              onPress={() => set({ kind })}
              style={[styles.kindCard, { borderColor: selected ? c.accent : c.border, backgroundColor: selected ? c.accentSoft : c.card }]}
            >
              <View style={[styles.kindIcon, { backgroundColor: selected ? c.accent : c.background }]}>
                <Icon name={KIND_ICON[kind]} color={selected ? c.onAccent : c.muted} size={20} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[styles.kindTitle, { color: c.text }]}>{KIND_LABEL[kind]}</Text>
                <Text style={{ color: c.muted, fontSize: 13 }}>{KIND_HINT[kind]}</Text>
              </View>
              {selected && (
                <Icon name={IconName.Check} color={c.accent} size={22} />
              )}
            </Tap>
          );
        })}
        {showSound && (
          <View style={[styles.soundRow, { borderTopColor: c.border }]}>
            <Icon name={IconName.Music} color={c.accent} size={18} />
            <Text style={{ color: c.text, flex: 1, fontSize: 15 }} numberOfLines={1}>
              {draft.adhan ? `Adhan · ${ADHAN_LABEL[draft.adhan]}` : (draft.soundName ?? 'Default alarm sound')}
            </Text>
            <Chip label="Choose" selected={false} onPress={pickSound} />
            {(draft.soundUri || draft.adhan) && <Chip label="Reset" selected={false} onPress={() => set({ soundUri: undefined, soundName: undefined, adhan: undefined })} />}
          </View>
        )}
        {showSound && (
          <View style={styles.adhanList}>
            {ADHANS.map((adhan) => (
              <Chip key={adhan} label={`${playing && previewing === adhan ? '■' : '▶︎'} ${ADHAN_LABEL[adhan]}`} selected={draft.adhan === adhan} accessibilityLabel={`${ADHAN_LABEL[adhan]} adhan${playing && previewing === adhan ? ', playing preview' : ''}`} onPress={() => chooseAdhan(adhan)} />
            ))}
          </View>
        )}
      </Card>

      {Platform.OS === 'ios' && draft.kind !== AlarmKind.Full && (
        <Card>
          <View style={styles.switchRow}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[styles.kindTitle, { color: c.text }]}>Time sensitive</Text>
              <Text style={{ color: c.muted, fontSize: 13 }}>
                Shows right away and breaks through Focus. On by default only for alarms at the adhan. Needs a paid Apple developer account, otherwise iOS treats it as a
                normal notification.
              </Text>
            </View>
            <Switch
              accessibilityLabel="Time sensitive"
              value={isTimeSensitive(draft)}
              onValueChange={(timeSensitive) => set({ timeSensitive: timeSensitive === (draft.offsetMinutes === 0) ? undefined : timeSensitive })}
              trackColor={{ true: c.accent }}
            />
          </View>
        </Card>
      )}

      <Card>
        <Label>Repeat on</Label>
        <View style={styles.days}>
          {ALL_WEEKDAYS.map((day) => {
            const on = draft.weekdays.includes(day);
            return (
              <Tap
                key={day}
                accessibilityRole="checkbox"
                accessibilityLabel={WEEKDAY_NAME[day]}
                accessibilityState={{ checked: on }}
                onPress={() => toggleDay(day)}
                style={[styles.day, { backgroundColor: on ? c.accent : c.background, borderColor: on ? c.accent : c.border }]}
              >
                <Text maxFontSizeMultiplier={2} style={{ color: on ? c.onAccent : c.muted, fontWeight: '700', fontSize: 15 }}>{WEEKDAY_SHORT[day]}</Text>
              </Tap>
            );
          })}
        </View>
      </Card>

      <Card>
        <Label>Label (optional)</Label>
        <TextInput
          accessibilityLabel="Label"
          value={draft.label}
          onChangeText={(label) => set({ label })}
          placeholder="e.g. Wake up for Fajr"
          placeholderTextColor={c.muted}
          style={[styles.input, { color: c.text, borderColor: c.muted, backgroundColor: c.background }]}
        />
      </Card>

      <View style={{ gap: 10 }}>
        <Button title={saving ? 'Saving…' : 'Save alarm'} icon={IconName.Check} onPress={save} disabled={saving} />
        <Button title={`Test in ${TEST_DELAY_SECONDS} seconds`} icon={IconName.BellRing} tone={ButtonTone.Plain} disabled={testing} onPress={runTest} />
        {existing && <Button title="Delete alarm" icon={IconName.Trash} tone={ButtonTone.Danger} onPress={remove} />}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 14, paddingBottom: 48 },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: 20, padding: 18, borderCurve: 'continuous' },
  summaryText: { fontSize: 22, fontWeight: '800' },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stepButton: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  stepValue: { alignItems: 'center' },
  stepInput: { fontSize: 40, fontWeight: '800', textAlign: 'center', minWidth: 90, fontVariant: ['tabular-nums'], padding: 0 },
  presets: { gap: 8 },
  kindCard: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1.5, borderRadius: 16, padding: 12, borderCurve: 'continuous' },
  kindIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  kindTitle: { fontSize: 16, fontWeight: '700' },
  soundRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
  adhanList: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  days: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { width: 44, height: 44, borderRadius: 22, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, minHeight: 48 },
});
