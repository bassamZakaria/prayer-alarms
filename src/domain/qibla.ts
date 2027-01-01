import { Coordinates, Qibla } from 'adhan';

export const FACING_TOLERANCE_DEGREES = 5;

export const qiblaBearing = (latitude: number, longitude: number): number => Qibla(new Coordinates(latitude, longitude));

export const turnAngle = (bearing: number, heading: number): number => {
  const diff = (((bearing - heading) % 360) + 360) % 360;
  return diff > 180 ? diff - 360 : diff;
};
