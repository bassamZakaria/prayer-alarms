import { Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { useColorScheme } from 'react-native';

import { darkTheme, lightTheme } from '@/components/ui';
import { AppDataProvider, useAppData } from '@/services/app-state';

SplashScreen.preventAutoHideAsync();

const HideSplashWhenReady = () => {
  const { ready } = useAppData();
  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);
  return null;
};

export default function RootLayout() {
  const colorScheme = useColorScheme();
  return (
    <ThemeProvider value={colorScheme === 'dark' ? darkTheme : lightTheme}>
      <AppDataProvider>
        <HideSplashWhenReady />
        <Stack screenOptions={{ headerShadowVisible: false, headerLargeTitleShadowVisible: false }}>
          <Stack.Screen name="index" options={{ title: 'Prayer Alarms' }} />
          <Stack.Screen name="alarm/[id]" options={{ title: 'Alarm' }} />
          <Stack.Screen name="settings" options={{ title: 'Settings' }} />
          <Stack.Screen name="schedule" options={{ title: 'Schedule' }} />
        </Stack>
      </AppDataProvider>
    </ThemeProvider>
  );
}
