import { Stack } from 'expo-router';

export const unstable_settings = {
  index: { anchor: 'index' },
  settings: { anchor: 'settings' },
  qibla: { anchor: 'qibla' },
};

export default function TabStackLayout() {
  return (
    <Stack screenOptions={{ headerShadowVisible: false }}>
      <Stack.Screen name="index" options={{ title: 'Prayer Alarms' }} />
      <Stack.Screen name="settings" options={{ title: 'Settings' }} />
      <Stack.Screen name="qibla" options={{ title: 'Qibla' }} />
      <Stack.Screen name="alarm/[id]" options={{ title: 'Alarm' }} />
      <Stack.Screen name="schedule" options={{ title: 'Schedule' }} />
    </Stack>
  );
}
