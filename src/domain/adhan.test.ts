import { expect, test } from '@jest/globals';

import { ADHAN_CREDIT, ADHAN_LABEL, ADHANS, Adhan, Licence } from './adhan';

test('every adhan has a label and a credit', () => {
  expect(ADHANS).toEqual(Object.values(Adhan));
  ADHANS.forEach((adhan) => {
    expect(ADHAN_LABEL[adhan]).toBeTruthy();
    const credit = ADHAN_CREDIT[adhan];
    expect(credit.sourceUrl).toMatch(/^https:\/\/commons\.wikimedia\.org\//);
    expect(Object.values(Licence)).toContain(credit.licence);
  });
});
