import { GenderOption, WelfareCategory } from '../types';

export const BOOTSTRAP_SUPER_ADMIN_EMAIL = 'yureship@gmail.com';

export const DISABILITY_CATEGORIES = [
  { si: 'ශාරීරික ආබාධිත (Physical)', en: 'Physical Disability' },
  { si: 'දෘශ්‍ය ආබාධිත (Visual)', en: 'Visual Impairment' },
  { si: 'ශ්‍රවණ ආබාධිත (Hearing)', en: 'Hearing Impairment' },
  { si: 'බුද්ධිමය / මානසික ආබාධිත (Intellectual)', en: 'Intellectual / Cognitive' },
  { si: 'කථන ආබාධිත (Speech)', en: 'Speech Impairment' },
  { si: 'බහු ආබාධිත (Multiple)', en: 'Multiple Disabilities' },
  { si: 'වැඩිහිටි 70+ (Elderly)', en: 'Elderly Citizen (70+)' },
  { si: 'වැඩිහිටි හා ආබාධිත (Elderly + Disabled)', en: 'Elderly & Disabled' },
];

export const MATARA_GN_DIVISIONS = [
  'Matara Fort (කොටුව)',
  'Walpola (වල්පොල)',
  'Nupe (නූපේ)',
  'Walgama (වල්ගම)',
  'Pamburana (පඹුරණ)',
  'Kotuwegoda (කොටුවේගොඩ)',
  'Hiththatiya East (හිත්තැටිය නැගෙනහිර)',
  'Hiththatiya West (හිත්තැටිය බටහිර)',
  'Thudawa (තුඩාව)',
  'Navimana North (නාවිමන උතුර)',
  'Navimana South (නාවිමන දකුණ)',
  'Polhena (පොල්හේන)',
  'Madiha (මඩිහ)',
  'Dondra / Devinuwara Border',
  'Kekanadura (කැකණදුර)',
  'Weherahena (වෙහෙරහේන)',
  'Uyanwatta (උයන්වත්ත)',
  'Medawatta (මැදවත්ත)',
  'Other Matara DS GN',
];

export const SOCIAL_SERVICE_CATALOG: Record<
  WelfareCategory,
  {
    labelSi: string;
    labelEn: string;
    pastelBg: string;
    pastelBorder: string;
    items: string[];
  }
> = {
  allowance: {
    labelSi: 'දීමනා ලබාදීම',
    labelEn: 'Social Allowances',
    pastelBg: 'bg-amber-50/85',
    pastelBorder: 'border-amber-200/80',
    items: [
      'ආබාධිත මාසික දීමනාව (Disability Allowance - Rs. 7,500)',
      'වැඩිහිටි දීමනාව 70+ (Elderly Allowance - Rs. 3,000)',
      'වකුගඩු රෝගී දීමනාව (CKD Patient Allowance - Rs. 7,500)',
      'වෛද්‍ය හා ප්‍රතිකාර ආධාර (Medical Relief Grant)',
      'ඇස් කණ්ණාඩි / කාච ආධාර (Spectacles / Lens Grant)',
    ],
  },
  equipment: {
    labelSi: 'උපකරණ ලබාදීම',
    labelEn: 'Assistive Equipment',
    pastelBg: 'bg-sky-50/85',
    pastelBorder: 'border-sky-200/80',
    items: [
      'රෝද පුටුව (Standard Wheelchair)',
      'කිහිලිකරු යුගලය (Elbow / Axillary Crutches)',
      'ඇවිදීමේ ආධාරකය (Walking Frame / Walker)',
      'ශ්‍රවණාධාර උපකරණය (Hearing Aid)',
      'සුදු සැරයටිය (White Cane for Visually Impaired)',
      'කොමෝඩ් පුටුව (Commode Chair)',
      'වායු මෙට්ටය (Air Mattress)',
    ],
  },
  housing_aid: {
    labelSi: 'නිවාස ආධාර',
    labelEn: 'Housing Aid',
    pastelBg: 'bg-rose-50/80',
    pastelBorder: 'border-rose-200/80',
    items: [
      'ආබාධිත නිවාස ඉදිකිරීමේ ආධාර (Disability Housing Grant)',
      'වැඩිහිටි නිවාස අලුත්වැඩියා ආධාර (Elderly Home Repair)',
      'ප්‍රවේශ බෑවුම් හා සනීපාරක්ෂක ආධාර (Accessible Toilet & Ramp)',
      'වහල සෙවිලි ආධාර (Roofing Sheet Assistance)',
    ],
  },
  rehabilitation: {
    labelSi: 'පුණරුත්තාපන සැලසුම්',
    labelEn: 'Rehabilitation & Cards',
    pastelBg: 'bg-emerald-50/85',
    pastelBorder: 'border-emerald-200/80',
    items: [
      'ස්වයං රැකියා / වෘත්තීය පුහුණු ආධාර (Self-Employment Grant)',
      'වැඩිහිටි හැඳුනුම්පත (Senior Citizen ID Card)',
      'ආබාධිත හැඳුනුම්පත (Disability Identity Card)',
      'පවුල් පුණරුත්තාපන හා උපදේශන සැලසුම (CBR Rehabilitation Plan)',
      'වැඩිහිටි කමිටු / ජංගම සායන සහය (Elders Committee Support)',
    ],
  },
};

export interface ParsedNicInfo {
  valid: boolean;
  dob: string;
  gender: GenderOption;
  age: number | null;
  normalized: string;
}

export function parseSriLankanNic(rawNic: string): ParsedNicInfo {
  const cleaned = rawNic.trim().toUpperCase().replace(/\s+/g, '');
  let year = 0;
  let dayOfYear = 0;

  if (/^\d{9}[VX]$/.test(cleaned)) {
    year = 1900 + parseInt(cleaned.slice(0, 2), 10);
    dayOfYear = parseInt(cleaned.slice(2, 5), 10);
  } else if (/^\d{12}$/.test(cleaned)) {
    year = parseInt(cleaned.slice(0, 4), 10);
    dayOfYear = parseInt(cleaned.slice(4, 7), 10);
  } else {
    return { valid: false, dob: '', gender: 'Male', age: null, normalized: cleaned };
  }

  let gender: GenderOption = 'Male';
  if (dayOfYear > 500) {
    gender = 'Female';
    dayOfYear -= 500;
  }

  if (dayOfYear < 1 || dayOfYear > 366) {
    return { valid: false, dob: '', gender: 'Male', age: null, normalized: cleaned };
  }

  // Sri Lankan NIC uses 366-day leap-year calendar table regardless of leap year
  const months = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  let month = 0;
  let day = dayOfYear;
  for (let i = 0; i < months.length; i++) {
    if (day <= months[i]) {
      month = i + 1;
      break;
    }
    day -= months[i];
  }

  const dob = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const age = calculateAgeFromDob(dob);

  return { valid: true, dob, gender, age, normalized: cleaned };
}

export function calculateAgeFromDob(dob: string): number | null {
  if (!dob) return null;
  const parsed = new Date(dob);
  if (Number.isNaN(parsed.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - parsed.getFullYear();
  const m = today.getMonth() - parsed.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < parsed.getDate())) {
    age--;
  }
  return age >= 0 && age <= 130 ? age : null;
}

export function generateQrCodeId(serialNo?: string): string {
  const cleanSerial = (serialNo || '').replace(/[^a-zA-Z0-9]/g, '').slice(0, 6);
  const rand = Math.floor(1000 + Math.random() * 9000);
  return cleanSerial ? `MTR-SS-${cleanSerial}-${rand}` : `MTR-SS-${Date.now().toString().slice(-5)}${rand}`;
}

export function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  // Guard against spreadsheet formula injection
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function downloadCsvFile(filename: string, headers: string[], rows: (string | number)[][]) {
  const csvContent =
    '\uFEFF' +
    [headers.map(escapeCsvCell).join(','), ...rows.map((r) => r.map(escapeCsvCell).join(','))].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
