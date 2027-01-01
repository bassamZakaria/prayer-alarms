import { describe, expect, it } from '@jest/globals';

import { qiblaBearing, turnAngle } from './qibla';

describe('qiblaBearing', () => {
  it('points south-east from Cairo and west from Jakarta', () => {
    expect(qiblaBearing(30.0444, 31.2357)).toBeCloseTo(136.1, 0);
    expect(qiblaBearing(-6.2088, 106.8456)).toBeCloseTo(295.1, 0);
  });
});

describe('turnAngle', () => {
  it('returns the shortest signed turn from the heading to the bearing', () => {
    expect(turnAngle(136, 100)).toBe(36);
    expect(turnAngle(10, 350)).toBe(20);
    expect(turnAngle(350, 10)).toBe(-20);
    expect(turnAngle(90, 270)).toBe(180);
  });
});
