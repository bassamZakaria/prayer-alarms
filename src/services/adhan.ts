import { Asset } from 'expo-asset';
import { Platform } from 'react-native';

import { Adhan } from '@/domain/adhan';

const ios = Platform.OS === 'ios';

// AlarmKit (via react-native-alarm-scheduler) truncates sounds to 29 s, so iOS ships clips cut at a pause.
export const ADHAN_SOURCE: Record<Adhan, number> = {
  [Adhan.Gentle]: ios ? require('../../assets/adhan/gentle-ios.m4a') : require('../../assets/adhan/gentle.m4a'),
  [Adhan.AaqibAzeez]: ios ? require('../../assets/adhan/aaqib-azeez-ios.m4a') : require('../../assets/adhan/aaqib-azeez.m4a'),
  [Adhan.Classic]: ios ? require('../../assets/adhan/classic-ios.m4a') : require('../../assets/adhan/classic.m4a'),
  [Adhan.HassanII]: ios ? require('../../assets/adhan/hassan-ii-ios.m4a') : require('../../assets/adhan/hassan-ii.m4a'),
};

export const adhanUri = async (adhan: Adhan) => {
  const asset = await Asset.fromModule(ADHAN_SOURCE[adhan]).downloadAsync();
  if (!asset.localUri) throw new Error(`Adhan sound ${adhan} is not available`);
  return asset.localUri;
};
