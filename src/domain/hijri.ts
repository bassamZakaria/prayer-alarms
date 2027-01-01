export const HIJRI_MONTHS = [
  'Muharram',
  'Safar',
  'Rabi al-Awwal',
  'Rabi al-Thani',
  'Jumada al-Ula',
  'Jumada al-Akhirah',
  'Rajab',
  "Sha'ban",
  'Ramadan',
  'Shawwal',
  "Dhu al-Qi'dah",
  'Dhu al-Hijjah',
] as const;

export type HijriDate = { day: number; month: number; year: number };

export const tabularHijri = (date: Date): HijriDate => {
  const jd = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000) + 2440588;
  let l = jd - 1948440 + 10632;
  const n = Math.floor((l - 1) / 10631);
  l = l - 10631 * n + 354;
  const j = Math.floor((10985 - l) / 5316) * Math.floor((50 * l) / 17719) + Math.floor(l / 5670) * Math.floor((43 * l) / 15238);
  l = l - Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) - Math.floor(j / 16) * Math.floor((15238 * j) / 43) + 29;
  const month = Math.floor((24 * l) / 709);
  return { day: l - Math.floor((709 * month) / 24), month, year: 30 * n + j - 30 };
};

const umalqura = (() => {
  try {
    const format = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric', month: 'numeric', year: 'numeric' });
    return format.resolvedOptions().calendar === 'islamic-umalqura' ? format : null;
  } catch {
    return null;
  }
})();

export const hijriDate = (date: Date): HijriDate => {
  if (!umalqura) return tabularHijri(date);
  const parts = umalqura.formatToParts(date);
  const part = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const result = { day: part('day'), month: part('month'), year: part('year') };
  return Number.isFinite(result.day) && Number.isFinite(result.month) && Number.isFinite(result.year) ? result : tabularHijri(date);
};

export const formatHijri = (date: Date): string => {
  const { day, month, year } = hijriDate(date);
  return `${day} ${HIJRI_MONTHS[month - 1]} ${year}`;
};
