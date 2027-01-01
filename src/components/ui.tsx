import { DarkTheme, DefaultTheme, Theme, useTheme } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { ReactNode } from 'react';
import {
  Pressable,
  PressableProps,
  StyleProp,
  StyleSheet,
  Text,
  TextStyle,
  AccessibilityRole,
  I18nManager,
  Platform,
  View,
  ViewStyle,
} from 'react-native';

import { AlarmKind } from '@/domain/types';

export const palette = {
  light: {
    background: '#F4F1EA',
    card: '#FFFFFF',
    text: '#1B1F1D',
    muted: '#5F6763',
    border: '#E4DFD4',
    accent: '#0F6B4A',
    onAccent: '#FFFFFF',
    accentSoft: '#E1EFE7',
    gold: '#8A6414',
    goldSoft: '#F6EBD3',
    danger: '#C62828',
    dangerSoft: '#FBE5E5',
  },
  dark: {
    background: '#0B1210',
    card: '#151D1A',
    text: '#ECEFEC',
    muted: '#9AA49F',
    border: '#26312C',
    accent: '#46C795',
    onAccent: '#05221A',
    accentSoft: '#173A2D',
    gold: '#E3B95E',
    goldSoft: '#3A2E14',
    danger: '#FF7A7A',
    dangerSoft: '#3D1A1A',
  },
};

export const lightTheme: Theme = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, primary: palette.light.accent, background: palette.light.background, card: palette.light.background, text: palette.light.text, border: palette.light.border },
};

export const darkTheme: Theme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, primary: palette.dark.accent, background: palette.dark.background, card: palette.dark.background, text: palette.dark.text, border: palette.dark.border },
};

export const useColors = () => {
  const { dark } = useTheme();
  return dark ? palette.dark : palette.light;
};

export enum IconName {
  Bell = 'bell',
  BellRing = 'bellRing',
  Alarm = 'alarm',
  Plus = 'plus',
  Minus = 'minus',
  Check = 'check',
  Location = 'location',
  Warning = 'warning',
  Music = 'music',
  Trash = 'trash',
  Repeat = 'repeat',
  Moon = 'moon',
  Sun = 'sun',
  BellOff = 'bellOff',
  Calendar = 'calendar',
  Arrow = 'arrow',
  ChevronBack = 'chevronBack',
  ChevronForward = 'chevronForward',
  List = 'list',
}

const ICONS = {
  [IconName.Bell]: { ios: 'bell.fill', android: 'notifications' },
  [IconName.BellRing]: { ios: 'bell.badge.fill', android: 'notifications_active' },
  [IconName.Alarm]: { ios: 'alarm.fill', android: 'alarm' },
  [IconName.Plus]: { ios: 'plus', android: 'add' },
  [IconName.Minus]: { ios: 'minus', android: 'remove' },
  [IconName.Check]: { ios: 'checkmark.circle.fill', android: 'check_circle' },
  [IconName.Location]: { ios: 'location.fill', android: 'location_on' },
  [IconName.Warning]: { ios: 'exclamationmark.triangle.fill', android: 'warning' },
  [IconName.Music]: { ios: 'music.note', android: 'music_note' },
  [IconName.Trash]: { ios: 'trash', android: 'delete' },
  [IconName.Repeat]: { ios: 'repeat', android: 'repeat' },
  [IconName.Moon]: { ios: 'moon.stars.fill', android: 'bedtime' },
  [IconName.Sun]: { ios: 'sun.max.fill', android: 'light_mode' },
  [IconName.BellOff]: { ios: 'bell.slash.fill', android: 'notifications_off' },
  [IconName.Calendar]: { ios: 'calendar', android: 'calendar_today' },
  [IconName.Arrow]: { ios: 'location.north.fill', android: 'navigation' },
  [IconName.ChevronBack]: { ios: 'chevron.backward', android: 'chevron_left' },
  [IconName.ChevronForward]: { ios: 'chevron.forward', android: 'chevron_right' },
  [IconName.List]: { ios: 'list.bullet', android: 'list' },
} as const;

export const KIND_ICON: Record<AlarmKind, IconName> = {
  [AlarmKind.Notification]: IconName.Bell,
  [AlarmKind.Mini]: IconName.BellRing,
  [AlarmKind.Full]: IconName.Alarm,
};

const MIRRORED_ON_ANDROID_RTL = new Set([IconName.ChevronBack, IconName.ChevronForward]);

export const Icon = ({ name, color, size = 18 }: { name: IconName; color: string; size?: number }) => (
  <SymbolView
    name={ICONS[name]}
    tintColor={color}
    size={size}
    style={[{ width: size, height: size }, Platform.OS === 'android' && I18nManager.isRTL && MIRRORED_ON_ANDROID_RTL.has(name) && styles.mirrored]}
  />
);

type TextProps = { children: ReactNode; style?: StyleProp<TextStyle>; accessibilityRole?: AccessibilityRole };

export const Label = ({ children, style, ...props }: TextProps) => {
  const c = useColors();
  return (
    <Text {...props} style={[styles.label, { color: c.muted }, style]}>
      {children}
    </Text>
  );
};

export const Body = ({ children, style }: TextProps) => {
  const c = useColors();
  return <Text style={[styles.body, { color: c.text }, style]}>{children}</Text>;
};

export const Card = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => {
  const c = useColors();
  return <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border }, style]}>{children}</View>;
};

export const Tap = ({ style, children, ...props }: Omit<PressableProps, 'style' | 'children'> & { style?: StyleProp<ViewStyle>; children: ReactNode }) => (
  <Pressable {...props} style={({ pressed }) => [style, pressed && styles.pressed]}>
    {children}
  </Pressable>
);

type ChipProps = { label: string; selected: boolean; onPress: () => void; accessibilityLabel?: string; style?: StyleProp<ViewStyle> };

export const Chip = ({ label, selected, onPress, accessibilityLabel, style }: ChipProps) => {
  const c = useColors();
  return (
    <Tap
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.chip, { borderColor: selected ? c.accent : c.border, backgroundColor: selected ? c.accent : c.card }, style]}
    >
      <Text style={{ color: selected ? c.onAccent : c.text, fontWeight: '600', fontSize: 15 }}>{label}</Text>
    </Tap>
  );
};

export enum ButtonTone {
  Primary = 'primary',
  Danger = 'danger',
  Plain = 'plain',
}

type ButtonProps = { title: string; onPress: () => void; tone?: ButtonTone; disabled?: boolean; icon?: IconName };

export const Button = ({ title, onPress, tone = ButtonTone.Primary, disabled, icon }: ButtonProps) => {
  const c = useColors();
  const background: Record<ButtonTone, string> = {
    [ButtonTone.Primary]: c.accent,
    [ButtonTone.Danger]: c.dangerSoft,
    [ButtonTone.Plain]: c.accentSoft,
  };
  const foreground: Record<ButtonTone, string> = {
    [ButtonTone.Primary]: c.onAccent,
    [ButtonTone.Danger]: c.danger,
    [ButtonTone.Plain]: c.accent,
  };
  return (
    <Tap
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.button, { backgroundColor: background[tone], opacity: disabled ? 0.5 : 1 }]}
    >
      {icon && <Icon name={icon} color={foreground[tone]} size={17} />}
      <Text style={{ color: foreground[tone], fontWeight: '700', fontSize: 16 }}>{title}</Text>
    </Tap>
  );
};

type SegmentedProps<T extends string> = { options: T[]; labels: Record<T, string>; value: T; onChange: (value: T) => void };

export const Segmented = <T extends string>({ options, labels, value, onChange }: SegmentedProps<T>) => {
  const c = useColors();
  return (
    <View accessibilityRole="radiogroup" style={[styles.segmented, { backgroundColor: c.background, borderColor: c.border }]}>
      {options.map((option) => {
        const selected = option === value;
        return (
          <Pressable
            key={option}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            onPress={() => onChange(option)}
            style={[styles.segment, selected && { backgroundColor: c.card, borderColor: c.border, borderWidth: StyleSheet.hairlineWidth }]}
          >
            <Text style={{ color: selected ? c.text : c.muted, fontWeight: selected ? '700' : '500', fontSize: 14 }}>{labels[option]}</Text>
          </Pressable>
        );
      })}
    </View>
  );
};

export const Row = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[styles.row, style]}>{children}</View>;

type BannerProps = { icon: IconName; text: string; tone?: ButtonTone; action?: { title: string; onPress: () => void } };

export const Banner = ({ icon, text, tone = ButtonTone.Plain, action }: BannerProps) => {
  const c = useColors();
  const danger = tone === ButtonTone.Danger;
  return (
    <Card style={{ backgroundColor: danger ? c.dangerSoft : c.goldSoft, borderColor: 'transparent' }}>
      <View style={styles.bannerRow}>
        <Icon name={icon} color={danger ? c.danger : c.gold} size={20} />
        <Body style={{ flex: 1, fontSize: 15 }}>{text}</Body>
      </View>
      {action && <Button title={action.title} tone={ButtonTone.Plain} onPress={action.onPress} />}
    </Card>
  );
};

const styles = StyleSheet.create({
  label: { fontSize: 13, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.8 },
  body: { fontSize: 16 },
  card: { borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, padding: 16, gap: 12, borderCurve: 'continuous' },
  chip: { borderWidth: 1.5, borderRadius: 999, paddingHorizontal: 16, minHeight: 44, justifyContent: 'center', alignItems: 'center' },
  button: { flexDirection: 'row', gap: 8, borderRadius: 14, minHeight: 50, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, borderCurve: 'continuous' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  segmented: { flexDirection: 'row', borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, padding: 4, minHeight: 52 },
  segment: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 44, borderRadius: 9 },
  pressed: { opacity: 0.6 },
  mirrored: { transform: [{ scaleX: -1 }] },
  bannerRow: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
});
