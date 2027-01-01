export enum Adhan {
  Gentle = 'gentle',
  AaqibAzeez = 'aaqibAzeez',
  Classic = 'classic',
  HassanII = 'hassanII',
}

export const ADHANS: Adhan[] = Object.values(Adhan);

export const ADHAN_LABEL: Record<Adhan, string> = {
  [Adhan.Gentle]: 'Gentle',
  [Adhan.AaqibAzeez]: 'Aaqib Azeez',
  [Adhan.Classic]: 'Classic',
  [Adhan.HassanII]: 'Hassan II Mosque',
};

export enum Licence {
  CC0 = 'CC0',
  CcBySa4 = 'CC BY-SA 4.0',
}

export const LICENCE_URL: Record<Licence, string | null> = {
  [Licence.CC0]: null,
  [Licence.CcBySa4]: 'https://creativecommons.org/licenses/by-sa/4.0/',
};

export type AdhanCredit = { author: string; licence: Licence; sourceUrl: string };

export const ADHAN_CREDIT: Record<Adhan, AdhanCredit> = {
  [Adhan.Gentle]: { author: 'Adam-synagda', licence: Licence.CC0, sourceUrl: 'https://commons.wikimedia.org/wiki/File:Beautiful_adhan.ogg' },
  [Adhan.AaqibAzeez]: { author: 'Aaqib Azeez, uploaded by Atcovi', licence: Licence.CC0, sourceUrl: 'https://commons.wikimedia.org/wiki/File:The_Adhan_-_Muslim_Call_to_Prayer_-_Aaqib_Azeez.mp3' },
  [Adhan.Classic]: { author: 'Andrewler', licence: Licence.CcBySa4, sourceUrl: 'https://commons.wikimedia.org/wiki/File:Azan.ogg' },
  [Adhan.HassanII]: { author: 'Fraguando', licence: Licence.CcBySa4, sourceUrl: 'https://commons.wikimedia.org/wiki/File:Llamada_a_oraci%C3%B3n_Mezquita_Hassan_II.wav' },
};

export const ADHAN_CHANGES = 'Converted to AAC and loudness normalised; iOS versions are shortened to under 30 seconds.';
