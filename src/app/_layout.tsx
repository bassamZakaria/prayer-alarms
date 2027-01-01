import { ThemeProvider } from 'expo-router';
import { NativeTabs } from 'expo-router/unstable-native-tabs';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { useColorScheme } from 'react-native';

import { darkTheme, lightTheme, palette } from '@/components/ui';
import { AppDataProvider, useAppData } from '@/services/app-state';

export { ErrorBoundary } from 'expo-router';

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
  const colors = palette[colorScheme === 'dark' ? 'dark' : 'light'];
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider value={colorScheme === 'dark' ? darkTheme : lightTheme}>
        <AppDataProvider>
          <HideSplashWhenReady />
          <NativeTabs tintColor={colors.accent}>
            <NativeTabs.Trigger name="(index)">
              <NativeTabs.Trigger.Icon sf="clock.fill" md="schedule" />
              <NativeTabs.Trigger.Label>Today</NativeTabs.Trigger.Label>
            </NativeTabs.Trigger>
            <NativeTabs.Trigger name="(qibla)">
              <NativeTabs.Trigger.Icon sf="location.north.circle.fill" md="explore" />
              <NativeTabs.Trigger.Label>Qibla</NativeTabs.Trigger.Label>
            </NativeTabs.Trigger>
            <NativeTabs.Trigger name="(settings)">
              <NativeTabs.Trigger.Icon sf="gearshape.fill" md="settings" />
              <NativeTabs.Trigger.Label>Settings</NativeTabs.Trigger.Label>
            </NativeTabs.Trigger>
          </NativeTabs>
        </AppDataProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
