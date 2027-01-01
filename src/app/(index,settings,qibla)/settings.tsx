import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Linking, Platform, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { ADHAN_CHANGES, ADHAN_CREDIT, ADHAN_LABEL, ADHANS, LICENCE_URL } from '@/domain/adhan';
import { Body, Button, ButtonTone, Card, Icon, IconName, Label, Tap, Segmented, useColors } from '@/components/ui';
import { Warnings } from '@/components/warnings';
import { AsrMadhab, CalcMethod } from '@/domain/types';
import { useAppData } from '@/services/app-state';

const METHOD_LABEL: Record<CalcMethod, string> = {
  [CalcMethod.MuslimWorldLeague]: 'Muslim World League',
  [CalcMethod.Egyptian]: 'Egyptian General Authority',
  [CalcMethod.Karachi]: 'Karachi',
  [CalcMethod.UmmAlQura]: 'Umm al-Qura, Makkah',
  [CalcMethod.Dubai]: 'Dubai',
  [CalcMethod.MoonsightingCommittee]: 'Moonsighting Committee',
  [CalcMethod.NorthAmerica]: 'ISNA (North America)',
  [CalcMethod.Kuwait]: 'Kuwait',
  [CalcMethod.Qatar]: 'Qatar',
  [CalcMethod.Singapore]: 'Singapore',
  [CalcMethod.Tehran]: 'Tehran',
  [CalcMethod.Turkey]: 'Turkey (Diyanet)',
};

const MADHABS = Object.values(AsrMadhab);

const MADHAB_LABEL: Record<AsrMadhab, string> = {
  [AsrMadhab.Shafi]: 'Standard',
  [AsrMadhab.Hanafi]: 'Hanafi',
};

const parseCoordinate = (text: string, limit: number): number | null => {
  const value = Number(text.trim());
  return text.trim() !== '' && Number.isFinite(value) && Math.abs(value) <= limit ? value : null;
};

const SHORTCUT_STEPS = [
  'Tap Open Shortcuts, go to the Automation tab and tap New Automation (or +).',
  'Choose Time of Day. Pick a time you usually use your phone, set it to repeat Daily, choose Run Immediately, tap Next, then New Blank Automation.',
  'Add the action Refresh Prayer Alarms. The app adds it to Shortcuts for you.',
  'Add the action Go to Home Screen, then tap Done.',
];

const openShortcuts = () =>
  Linking.openURL('shortcuts://').catch(() => Alert.alert('Could not open Shortcuts', 'Open the Shortcuts app from your Home Screen.'));

const saveError = (e: unknown) => Alert.alert('Could not save', e instanceof Error ? e.message : String(e));

export default function SettingsScreen() {
  const { settings, updateSettings } = useAppData();
  const c = useColors();
  const [lat, setLat] = useState(settings.latitude?.toString() ?? '');
  const [lng, setLng] = useState(settings.longitude?.toString() ?? '');
  const [locating, setLocating] = useState(false);
  const hasLocation = settings.latitude !== null && settings.longitude !== null;

  const useMyLocation = async () => {
    setLocating(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== Location.PermissionStatus.GRANTED) {
        Alert.alert('Location permission denied', 'Enter your coordinates manually instead.');
        return;
      }
      const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const latitude = Number(coords.latitude.toFixed(4));
      const longitude = Number(coords.longitude.toFixed(4));
      setLat(String(latitude));
      setLng(String(longitude));
      await updateSettings({ latitude, longitude });
    } catch (error) {
      Alert.alert('Could not get your location', String(error));
    } finally {
      setLocating(false);
    }
  };

  const saveManual = async () => {
    const latitude = parseCoordinate(lat, 90);
    const longitude = parseCoordinate(lng, 180);
    if (latitude === null || longitude === null) {
      Alert.alert('Invalid coordinates', 'Latitude must be between -90 and 90, longitude between -180 and 180.');
      return;
    }
    try {
      await updateSettings({ latitude, longitude });
      Alert.alert('Location saved');
    } catch (error) {
      saveError(error);
    }
  };

  const inputStyle = [styles.input, { color: c.text, borderColor: c.muted, backgroundColor: c.background }];

  return (
    <ScrollView style={{ backgroundColor: c.background }} contentContainerStyle={styles.container} contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
      <Warnings />

      <Tap accessibilityRole="button" accessibilityHint="Shows every alarm in the next 7 days" onPress={() => router.push('/schedule')}>
        <Card style={styles.linkRow}>
          <View style={[styles.iconBadge, { backgroundColor: c.accentSoft }]}>
            <Icon name={IconName.List} color={c.accent} size={20} />
          </View>
          <View style={{ flex: 1 }}>
            <Body style={{ fontWeight: '700' }}>Schedule</Body>
            <Text style={{ color: c.muted, fontSize: 13 }}>Every alarm in the next 7 days, with duplicates marked</Text>
          </View>
          <Icon name={IconName.ChevronForward} color={c.muted} size={16} />
        </Card>
      </Tap>

      <Card>
        <View style={styles.locationHeader}>
          <View style={[styles.iconBadge, { backgroundColor: c.accentSoft }]}>
            <Icon name={IconName.Location} color={c.accent} size={20} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: c.text }]}>Location</Text>
            <Text style={{ color: hasLocation ? c.muted : c.gold, fontSize: 14, fontVariant: ['tabular-nums'] }}>
              {hasLocation ? `${settings.latitude}, ${settings.longitude}` : 'Not set yet'}
            </Text>
          </View>
        </View>
        <Button title={locating ? 'Locating…' : 'Use my location'} icon={IconName.Location} onPress={useMyLocation} disabled={locating} />
        <Label style={{ marginTop: 4 }}>Or enter coordinates</Label>
        <View style={styles.coords}>
          <TextInput
            accessibilityLabel="Latitude"
            value={lat}
            onChangeText={setLat}
            keyboardType="numbers-and-punctuation"
            placeholder="Latitude"
            placeholderTextColor={c.muted}
            style={[inputStyle, { flex: 1 }]}
          />
          <TextInput
            accessibilityLabel="Longitude"
            value={lng}
            onChangeText={setLng}
            keyboardType="numbers-and-punctuation"
            placeholder="Longitude"
            placeholderTextColor={c.muted}
            style={[inputStyle, { flex: 1 }]}
          />
        </View>
        <Button title="Save coordinates" tone={ButtonTone.Plain} onPress={saveManual} />
      </Card>

      <Card>
        <Label>Asr calculation</Label>
        <Segmented options={MADHABS} labels={MADHAB_LABEL} value={settings.madhab} onChange={(madhab) => updateSettings({ madhab }).catch(saveError)} />
        <Text style={{ color: c.muted, fontSize: 13 }}>{"Standard is used by the Shafi'i, Maliki and Hanbali schools."}</Text>
      </Card>

      <Card>
        <Label>Display</Label>
        <View style={styles.switchRow}>
          <Text style={{ color: c.text, fontSize: 16, flex: 1 }}>Compact alarms</Text>
          <Switch
            accessibilityLabel="Compact alarms"
            trackColor={{ true: c.accent }}
            value={settings.compactAlarms}
            onValueChange={(compactAlarms) => updateSettings({ compactAlarms }).catch(saveError)}
          />
        </View>
        <Text style={{ color: c.muted, fontSize: 13 }}>Show each alarm as an icon with its time or offset. Turn off to see labels and offsets.</Text>
      </Card>

      {Platform.OS === 'ios' && (
        <Card>
          <View style={styles.locationHeader}>
            <View style={[styles.iconBadge, { backgroundColor: c.accentSoft }]}>
              <Icon name={IconName.Repeat} color={c.accent} size={20} />
            </View>
            <Text style={[styles.title, { color: c.text, flex: 1 }]}>Daily refresh</Text>
          </View>
          <Text style={{ color: c.muted, fontSize: 14 }}>
            iOS only keeps a limited number of notifications, so the app has to open now and then to schedule the next ones. A daily Shortcuts automation can
            do this for you. iOS only lets you create automations yourself, so set it up once:
          </Text>
          {SHORTCUT_STEPS.map((step, i) => (
            <View key={step} style={styles.step}>
              <View style={[styles.stepNumber, { backgroundColor: c.accent }]}>
                <Text style={{ color: c.onAccent, fontWeight: '700', fontSize: 13 }}>{i + 1}</Text>
              </View>
              <Text style={{ color: c.text, fontSize: 15, flex: 1 }}>{step}</Text>
            </View>
          ))}
          <Button title="Open Shortcuts" icon={IconName.Repeat} onPress={openShortcuts} />
        </Card>
      )}

      <Card style={styles.listCard}>
        <Label style={styles.listLabel}>Calculation method</Label>
        {Object.values(CalcMethod).map((method, i) => {
          const selected = settings.method === method;
          return (
            <Tap
              key={method}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              onPress={() => updateSettings({ method }).catch(saveError)}
              style={[styles.listRow, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border }]}
            >
              <Text style={{ color: c.text, fontSize: 16, flex: 1, fontWeight: selected ? '700' : '400' }}>{METHOD_LABEL[method]}</Text>
              {selected && (
                <Icon name={IconName.Check} color={c.accent} size={22} />
              )}
            </Tap>
          );
        })}
      </Card>

      <Card>
        <Label>Adhan recordings</Label>
        {ADHANS.map((adhan) => {
          const { author, licence, sourceUrl } = ADHAN_CREDIT[adhan];
          const licenceUrl = LICENCE_URL[licence];
          return (
            <Text key={adhan} style={{ color: c.muted, fontSize: 13 }}>
              {ADHAN_LABEL[adhan]} by {author}.{' '}
              <Text style={{ color: c.accent }} accessibilityRole="link" onPress={() => Linking.openURL(sourceUrl)}>
                Source
              </Text>
              {' · '}
              {licenceUrl ? (
                <Text style={{ color: c.accent }} accessibilityRole="link" onPress={() => Linking.openURL(licenceUrl)}>
                  {licence}
                </Text>
              ) : (
                licence
              )}
            </Text>
          );
        })}
        <Text style={{ color: c.muted, fontSize: 13 }}>{ADHAN_CHANGES}</Text>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  container: { padding: 16, gap: 14, paddingBottom: 48 },
  locationHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconBadge: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 18, fontWeight: '700' },
  coords: { flexDirection: 'row', gap: 10 },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, minHeight: 48 },
  step: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  stepNumber: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  listCard: { paddingHorizontal: 0, paddingBottom: 4, gap: 0 },
  listLabel: { paddingHorizontal: 16, paddingBottom: 8 },
  listRow: { flexDirection: 'row', alignItems: 'center', minHeight: 52, paddingHorizontal: 16 },
});
