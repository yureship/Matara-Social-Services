import { AppLanguage } from '../types';

export function t(lang: AppLanguage, si: string, en: string, ta: string): string {
  if (lang === 'si') return si;
  if (lang === 'ta') return ta;
  return en;
}

export const APP_STRINGS = {
  brandShort: {
    si: 'මාතර සමාජ සේවා',
    en: 'Matara Social Services',
    ta: 'மாத்தறை சமூக சேவைகள்',
  },
  officeFull: {
    si: 'මාතර කඩවත්සතර ප්‍රාදේශීය ලේකම් කාර්යාලය — සමාජ සේවා අංශය',
    en: 'Matara Kadawathsathara DS — Social Services Division',
    ta: 'மாத்தறை கடவத் சதர பிரதேச செயலகம் — சமூக சேவைப் பிரிவு',
  },
  dsShort: {
    si: 'මාතර ප්‍රාදේශීය ලේකම් කාර්යාලය',
    en: 'Matara Divisional Secretariat',
    ta: 'மாத்தறை பிரதேச செயலகம்',
  },
  republic: {
    si: 'ශ්‍රී ලංකා ප්‍රජාතාන්ත්‍රික සමාජවාදී ජනරජය',
    en: 'Democratic Socialist Republic of Sri Lanka',
    ta: 'இலங்கை ஜனநாயக சோசலிசக் குடியரசு',
  },
  nav: {
    dashboard: { si: 'විශ්ලේෂණ', en: 'Analytics', ta: 'பகுப்பாய்வு' },
    registry: { si: 'ප්‍රතිලාභී ලේඛනය', en: 'Beneficiaries', ta: 'பயனாளிகள்' },
    welfare: { si: 'වැඩසටහන් සහ ආධාර', en: 'Programs & Aid', ta: 'திட்டங்கள்' },
    orgs: { si: 'ස්වේච්ඡා සංවිධාන', en: 'NGOs', ta: 'தொண்டு அமைப்புகள்' },
    sheets: { si: 'Google Sheets', en: 'Sheets', ta: 'Google Sheets' },
    access: { si: 'ප්‍රවේශ පාලනය', en: 'Access Control', ta: 'அணுகல் கட்டுப்பாடு' },
  },
  actions: {
    signOut: { si: 'ඉවත් වන්න', en: 'Sign Out', ta: 'வெளியேறு' },
    refresh: { si: 'යාවත්කාලීන', en: 'Refresh', ta: 'புதுப்பி' },
    save: { si: 'සුරකින්න', en: 'Save', ta: 'சேமி' },
    cancel: { si: 'අවලංගු කරන්න', en: 'Cancel', ta: 'ரத்து செய்' },
    delete: { si: 'මකන්න', en: 'Delete', ta: 'நீக்கு' },
    lightMode: { si: 'දිවා තේමාව', en: 'Light', ta: 'பகல்' },
    darkMode: { si: 'රාත්‍රී තේමාව', en: 'Dark', ta: 'இரவு' },
    mySecurity: { si: 'මුරපදය / පැතිකඩ', en: 'Password / Profile', ta: 'கடவுச்சொல் / சுயவிவரம்' },
  },
} as const;
