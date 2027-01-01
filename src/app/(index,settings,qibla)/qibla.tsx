import * as Location from 'expo-location';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, AppState, Linking, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Banner, Body, Card, Icon, IconName, useColors } from '@/components/ui';
import { FACING_TOLERANCE_DEGREES, qiblaBearing, turnAngle } from '@/domain/qibla';
import { useAppData } from '@/services/app-state';

const HIGH_ACCURACY = Platform.OS === 'ios' ? 3 : 2;
const RESET_ANNOUNCE_DEGREES = 15;
const DIAL = 260;

export default function QiblaScreen() {
  const { settings } = useAppData();
  const c = useColors();
  const [heading, setHeading] = useState<{ degrees: number; accuracy: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const [denied, setDenied] = useState(false);
  const hasLocation = settings.latitude !== null && settings.longitude !== null;
  const announced = useRef(false);

  useFocusEffect(
    useCallback(() => {
      if (!hasLocation) return;
      let subscription: Location.LocationSubscription | null = null;
      let cancelled = false;
      let starting = false;
      const start = (ask: boolean) => {
        if (subscription || starting) return;
        starting = true;
        (ask ? Location.requestForegroundPermissionsAsync() : Location.getForegroundPermissionsAsync())
          .then(({ status }) => {
            if (status !== Location.PermissionStatus.GRANTED) {
              setDenied(true);
              return null;
            }
            setDenied(false);
            return Location.watchHeadingAsync(
              ({ trueHeading, magHeading, accuracy }) => setHeading({ degrees: trueHeading === -1 ? magHeading : trueHeading, accuracy }),
              () => setFailed(true),
            );
          })
          .then((sub) => {
            if (sub && cancelled) sub.remove();
            else subscription = sub;
          })
          .catch(() => setFailed(true))
          .finally(() => (starting = false));
      };
      start(true);
      const appState = AppState.addEventListener('change', (state) => state === 'active' && start(false));
      return () => {
        cancelled = true;
        appState.remove();
        subscription?.remove();
        announced.current = false;
        setHeading(null);
      };
    }, [hasLocation]),
  );

  const bearing = settings.latitude !== null && settings.longitude !== null ? qiblaBearing(settings.latitude, settings.longitude) : null;
  const turn = bearing !== null && heading ? turnAngle(bearing, heading.degrees) : null;
  const facing = turn !== null && Math.abs(turn) <= FACING_TOLERANCE_DEGREES;
  useEffect(() => {
    if (turn === null) return;
    if (facing && !announced.current) {
      announced.current = true;
      AccessibilityInfo.announceForAccessibility('You are facing the Qibla');
    } else if (Math.abs(turn) > RESET_ANNOUNCE_DEGREES) {
      announced.current = false;
    }
  }, [facing, turn]);

  if (bearing === null) {
    return (
      <ScrollView style={{ backgroundColor: c.background }} contentContainerStyle={styles.container} contentInsetAdjustmentBehavior="automatic">
        <Banner icon={IconName.Location} text="Set your location to find the Qibla." action={{ title: 'Set location', onPress: () => router.navigate('/(settings)/settings') }} />
      </ScrollView>
    );
  }

  const direction = turn === null ? null : facing ? 'You are facing the Qibla' : `Turn ${turn > 0 ? 'right' : 'left'}`;
  const status =
    turn === null
      ? denied
        ? 'Location access is off.'
        : failed
        ? 'The compass is not available on this device.'
        : 'Reading the compass…'
      : facing
        ? 'You are facing the Qibla'
        : `Turn ${turn > 0 ? 'right' : 'left'} ${Math.round(Math.abs(turn))}°`;
  const lowAccuracy = !!heading && heading.accuracy < HIGH_ACCURACY;

  return (
    <ScrollView style={{ backgroundColor: c.background }} contentContainerStyle={styles.container} contentInsetAdjustmentBehavior="automatic">
      {denied && (
        <Banner
          icon={IconName.Location}
          text="Allow location access so the compass can point to true north."
          action={{ title: 'Open Settings', onPress: () => Linking.openSettings() }}
        />
      )}

      {lowAccuracy && (
        <Banner icon={IconName.Warning} text="The compass is not accurate. Move your phone in a figure 8 to calibrate it, away from metal and magnets." />
      )}

      <View style={styles.center} accessible accessibilityLabel={`Qibla is ${Math.round(bearing)} degrees from north. ${direction ?? status}`}>
        <View style={[styles.dial, { borderColor: facing ? c.accent : c.border, backgroundColor: facing ? c.accentSoft : c.card }]}>
          <View style={[styles.dialFace, { transform: [{ rotate: `${-(heading?.degrees ?? 0)}deg` }] }]}>
            <Text style={[styles.north, { color: c.danger }]}>N</Text>
          </View>
          <View style={{ transform: [{ rotate: `${turn ?? bearing}deg` }] }}>
            <Icon name={IconName.Arrow} color={facing ? c.accent : c.gold} size={120} />
          </View>
        </View>
        <Text style={[styles.status, { color: facing ? c.accent : c.text }]}>{status}</Text>
        <Body style={{ color: c.muted }}>Qibla is {Math.round(bearing)}° from north</Body>
      </View>

      <Card>
        <Body style={{ color: c.muted, fontSize: 14 }}>
          Hold your phone flat and turn until the arrow points up. Cases with magnets and nearby metal can throw the compass off.
        </Body>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 20, paddingBottom: 48 },
  center: { alignItems: 'center', gap: 12 },
  dial: { width: DIAL, height: DIAL, borderRadius: DIAL / 2, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  dialFace: { position: 'absolute', top: 0, bottom: 0, start: 0, end: 0, alignItems: 'center', paddingTop: 10 },
  north: { fontSize: 18, fontWeight: '800' },
  status: { fontSize: 22, fontWeight: '700', textAlign: 'center' },
});
