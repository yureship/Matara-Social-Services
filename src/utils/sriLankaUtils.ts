import {
  DivisionProgramModule,
  GenderOption,
  SectionId,
  StaffRole,
  VoluntaryOrgScope,
  WelfareCategory,
} from '../types';

export const BOOTSTRAP_SUPER_ADMIN_EMAIL = 'yureship@gmail.com';
export const DEFAULT_SHEET_OWNER_EMAIL = 'matarasocialservice@gmail.com';
export const STATE_EMBLEM_URL = '/assets/aistudio/images_7190501d.png';

export interface ServiceSectionDefinition {
  id: SectionId;
  labelSi: string;
  labelEn: string;
  labelTa: string;
  shortSi: string;
  shortEn: string;
  shortTa: string;
  targetTab: 'registry' | 'welfare' | 'orgs';
  programModule?: DivisionProgramModule;
  beneficiaryGroup?: 'disabled' | 'elderly';
  pastelBg: string;
  pastelBorder: string;
}

export const SERVICE_SECTIONS_12: ServiceSectionDefinition[] = [
  {
    id: '01',
    labelSi: '01. ආබාධ සහිත පුද්ගල සේවා',
    labelEn: '01. Disability Services',
    labelTa: '01. மாற்றுத்திறனாளிகள் சேவைகள்',
    shortSi: 'ආබාධිත සේවා',
    shortEn: 'Disability',
    shortTa: 'மாற்றுத்திறன்',
    targetTab: 'registry',
    beneficiaryGroup: 'disabled',
    pastelBg: 'bg-emerald-50/90 dark:bg-emerald-950/50',
    pastelBorder: 'border-emerald-200 dark:border-emerald-800/70',
  },
  {
    id: '02',
    labelSi: '02. වැඩිහිටි සුබසාධන සේවා',
    labelEn: '02. Elderly Welfare Services',
    labelTa: '02. முதியோர் நலன்புரி சேவைகள்',
    shortSi: 'වැඩිහිටි සුබසාධන',
    shortEn: 'Elderly',
    shortTa: 'முதியோர்',
    targetTab: 'registry',
    beneficiaryGroup: 'elderly',
    pastelBg: 'bg-teal-50/90 dark:bg-teal-950/50',
    pastelBorder: 'border-teal-200 dark:border-teal-800/70',
  },
  {
    id: '03',
    labelSi: '03. පෝෂණ දීමනාව (රු. 45,000)',
    labelEn: '03. Maternal Nutrition (Rs. 45,000)',
    labelTa: '03. தாய்மார் ஊட்டச்சத்து (ரூ. 45,000)',
    shortSi: 'පෝෂණ දීමනාව',
    shortEn: 'Nutrition',
    shortTa: 'ஊட்டச்சத்து',
    targetTab: 'welfare',
    programModule: 'nutrition',
    pastelBg: 'bg-amber-50/90 dark:bg-amber-950/40',
    pastelBorder: 'border-amber-200 dark:border-amber-800/60',
  },
  {
    id: '04',
    labelSi: '04. පෙර පාසල් සංවර්ධන කටයුතු',
    labelEn: '04. Preschool Development',
    labelTa: '04. முன்பள்ளி அபிவிருத்தி',
    shortSi: 'පෙර පාසල්',
    shortEn: 'Preschools',
    shortTa: 'முன்பள்ளி',
    targetTab: 'welfare',
    programModule: 'preschool',
    pastelBg: 'bg-sky-50/90 dark:bg-sky-950/45',
    pastelBorder: 'border-sky-200 dark:border-sky-800/60',
  },
  {
    id: '05',
    labelSi: '05. පෙර පාසල් උදෑසන ආහාර (රු. 2,200)',
    labelEn: '05. Preschool Breakfast (Rs. 2,200)',
    labelTa: '05. முன்பள்ளி காலை உணவு (ரூ. 2,200)',
    shortSi: 'උදෑසන ආහාර',
    shortEn: 'Breakfast',
    shortTa: 'காலை உணவு',
    targetTab: 'welfare',
    programModule: 'preschool_breakfast',
    pastelBg: 'bg-lime-50/90 dark:bg-lime-950/40',
    pastelBorder: 'border-lime-200 dark:border-lime-800/60',
  },
  {
    id: '06',
    labelSi: '06. ගුරු අභිමානි වැඩසටහන (රු. 6,000)',
    labelEn: '06. Guru Abhimani (Rs. 6,000)',
    labelTa: '06. குரு அபிமானி (ரூ. 6,000)',
    shortSi: 'ගුරු අභිමානි',
    shortEn: 'Guru Abhimani',
    shortTa: 'குரு அபிமானி',
    targetTab: 'welfare',
    programModule: 'guru_abhimani',
    pastelBg: 'bg-teal-50/90 dark:bg-teal-950/45',
    pastelBorder: 'border-teal-200 dark:border-teal-800/60',
  },
  {
    id: '07',
    labelSi: '07. කාන්තා සංවර්ධන වැඩසටහන්',
    labelEn: "07. Women's Development",
    labelTa: '07. மகளிர் அபிவிருத்தி',
    shortSi: 'කාන්තා සංවර්ධන',
    shortEn: 'Women Dev',
    shortTa: 'மகளிர்',
    targetTab: 'welfare',
    programModule: 'women_dev',
    pastelBg: 'bg-rose-50/85 dark:bg-rose-950/40',
    pastelBorder: 'border-rose-200 dark:border-rose-800/60',
  },
  {
    id: '08',
    labelSi: '08. ළමා අයිතිවාසිකම් හා ආරක්ෂණය',
    labelEn: '08. Child Rights & Protection',
    labelTa: '08. சிறுவர் உரிமைகள் பாதுகாப்பு',
    shortSi: 'ළමා ආරක්ෂණය',
    shortEn: 'Child Rights',
    shortTa: 'சிறுவர்',
    targetTab: 'welfare',
    programModule: 'child_protection',
    pastelBg: 'bg-purple-50/85 dark:bg-purple-950/40',
    pastelBorder: 'border-purple-200 dark:border-purple-800/60',
  },
  {
    id: '09',
    labelSi: '09. ස්වේච්ඡා සංවිධාන (NGO)',
    labelEn: '09. Voluntary Orgs (NGOs)',
    labelTa: '09. தன்னார்வத் தொண்டு நிறுவனங்கள்',
    shortSi: 'ස්වේච්ඡා සංවිධාන',
    shortEn: 'NGOs',
    shortTa: 'தொண்டு அமைப்பு',
    targetTab: 'orgs',
    pastelBg: 'bg-indigo-50/85 dark:bg-indigo-950/45',
    pastelBorder: 'border-indigo-200 dark:border-indigo-800/60',
  },
  {
    id: '10',
    labelSi: '10. රෝගී හා අසරණ පවුල් සුබසාධනය',
    labelEn: '10. Illness & Destitute Relief',
    labelTa: '10. நோயாளர் மற்றும் வறிய குடும்ப நலன்',
    shortSi: 'රෝගී හා අසරණ',
    shortEn: 'Illness Relief',
    shortTa: 'நோயாளர் நலன்',
    targetTab: 'welfare',
    programModule: 'medical_destitute',
    pastelBg: 'bg-emerald-50/90 dark:bg-emerald-950/45',
    pastelBorder: 'border-emerald-200 dark:border-emerald-800/60',
  },
  {
    id: '11',
    labelSi: '11. වෘත්තීය පුහුණු හා ජීවනෝපාය',
    labelEn: '11. Vocational & Livelihood',
    labelTa: '11. தொழிற்பயிற்சி மற்றும் வாழ்வாதாரம்',
    shortSi: 'වෘත්තීය පුහුණු',
    shortEn: 'Vocational',
    shortTa: 'தொழிற்பயிற்சி',
    targetTab: 'welfare',
    programModule: 'vocational_livelihood',
    pastelBg: 'bg-cyan-50/90 dark:bg-cyan-950/45',
    pastelBorder: 'border-cyan-200 dark:border-cyan-800/60',
  },
  {
    id: '12',
    labelSi: '12. ක්ෂේත්‍ර පරීක්ෂණ හා වාර්තාකරණය',
    labelEn: '12. Field Inspections & Reporting',
    labelTa: '12. கள ஆய்வுகள் மற்றும் அறிக்கை',
    shortSi: 'ක්ෂේත්‍ර පරීක්ෂණ',
    shortEn: 'Inspections',
    shortTa: 'கள ஆய்வு',
    targetTab: 'welfare',
    programModule: 'field_inspection',
    pastelBg: 'bg-slate-50/95 dark:bg-slate-900/65',
    pastelBorder: 'border-slate-200 dark:border-slate-700/70',
  },
];

export const ALL_SECTION_IDS: SectionId[] = SERVICE_SECTIONS_12.map((s) => s.id);

export const STAFF_ROLE_LABELS: Record<
  StaffRole | 'super_admin',
  { si: string; en: string; ta: string }
> = {
  subject_officer: {
    si: 'විෂය නිලධාරී (Subject Officer)',
    en: 'Subject Officer',
    ta: 'விடய உத்தியோகத்தர் (Subject Officer)',
  },
  officer: {
    si: 'විෂය නිලධාරී (Officer)',
    en: 'Subject Officer',
    ta: 'விடய உத்தியோகத்தர்',
  },
  section_head: {
    si: 'අංශ ප්‍රධානි (Section Head)',
    en: 'Section Head',
    ta: 'பிரிவுத் தலைவர் (Section Head)',
  },
  divisional_secretary: {
    si: 'ප්‍රාදේශීය ලේකම් (Divisional Secretary)',
    en: 'Divisional Secretary',
    ta: 'பிரதேச செயலாளர் (Divisional Secretary)',
  },
  assistant_ds: {
    si: 'සහකාර ප්‍රාදේශීය ලේකම් (Asst. DS)',
    en: 'Assistant Divisional Secretary',
    ta: 'உதவிப் பிரதேச செயலாளர் (Asst. DS)',
  },
  system_admin: {
    si: 'පද්ධති පරිපාලක (System Admin)',
    en: 'System Administrator',
    ta: 'கணினி நிர்வாகி (System Admin)',
  },
  super_admin: {
    si: 'ප්‍රධාන පරිපාලක (Super Admin)',
    en: 'Super Administrator',
    ta: 'பிரதான நிர்வாகி (Super Admin)',
  },
};

export function getSectionByProgramModule(mod: DivisionProgramModule): SectionId {
  const found = SERVICE_SECTIONS_12.find((s) => s.programModule === mod);
  return found ? found.id : '03';
}

export function getSectionLabel(sec: ServiceSectionDefinition, lang: 'si' | 'en' | 'ta'): string {
  return lang === 'si' ? sec.labelSi : lang === 'ta' ? sec.labelTa : sec.labelEn;
}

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
  'Uyanwatta (උයන්වත්ත)',
  'Medawatta (මැදවත්ත)',
  'Weherahena (වෙහෙරහේන)',
  'Kekanadura (කැකණදුර)',
  'Other Matara DS GN',
];

export const SOCIAL_SERVICE_CATALOG: Record<
  WelfareCategory,
  {
    labelSi: string;
    labelEn: string;
    labelTa: string;
    pastelBg: string;
    pastelBorder: string;
    items: string[];
  }
> = {
  allowance: {
    labelSi: 'දීමනා හා රෝගී ආධාර',
    labelEn: 'Allowances & Medical Grants',
    labelTa: 'கொடுப்பனவுகள் & மருத்துவ உதவி',
    pastelBg: 'bg-amber-50/85 dark:bg-amber-950/40',
    pastelBorder: 'border-amber-200/80 dark:border-amber-800/60',
    items: [
      'ආබාධිත මාසික දීමනාව (Disability Allowance - Rs. 7,500)',
      'වැඩිහිටි දීමනාව 70+ (Elderly Allowance - Rs. 3,000)',
      'වකුගඩු රෝගී දීමනාව (CKD Patient Allowance - Rs. 7,500)',
      'දිගුකාලීන රෝගී හා වෛද්‍ය ප්‍රතිකාර ආධාර (Chronic Medical Relief)',
      'අසරණ හා අඩු ආදායම්ලාභී සහනාධාරය (Destitute / Low-Income Relief)',
      'ඇස් කණ්ණාඩි / කාච ආධාර (Spectacles / Lens Grant)',
    ],
  },
  equipment: {
    labelSi: 'උපකරණ ලබාදීම',
    labelEn: 'Assistive Equipment',
    labelTa: 'உதவி உபகரணங்கள்',
    pastelBg: 'bg-sky-50/85 dark:bg-sky-950/40',
    pastelBorder: 'border-sky-200/80 dark:border-sky-800/60',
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
    labelSi: 'නිවාස හා ජීවනෝපාය ආධාර',
    labelEn: 'Housing & Livelihood Aid',
    labelTa: 'வீட்டுவசதி & வாழ்வாதார உதவி',
    pastelBg: 'bg-rose-50/80 dark:bg-rose-950/40',
    pastelBorder: 'border-rose-200/80 dark:border-rose-800/60',
    items: [
      'ආබාධිත නිවාස ඉදිකිරීමේ ආධාර (Disability Housing Grant)',
      'වැඩිහිටි නිවාස අලුත්වැඩියා ආධාර (Elderly Home Repair)',
      'ප්‍රවේශ බෑවුම් හා සනීපාරක්ෂක ආධාර (Accessible Toilet & Ramp)',
      'වහල සෙවිලි ආධාර (Roofing Sheet Assistance)',
      'ස්වයං රැකියා හා ජීවනෝපාය ආධාර (Self-Employment / Livelihood Aid)',
    ],
  },
  rehabilitation: {
    labelSi: 'පුණරුත්තාපන, දරුවන් හා හැඳුනුම්පත්',
    labelEn: 'Rehabilitation, Special Needs & IDs',
    labelTa: 'புனர்வாழ்வு & அடையாள அட்டைகள்',
    pastelBg: 'bg-emerald-50/85 dark:bg-emerald-950/40',
    pastelBorder: 'border-emerald-200/80 dark:border-emerald-800/60',
    items: [
      'ආබාධිත හැඳුනුම්පත (Disability Identity Card)',
      'වැඩිහිටි හැඳුනුම්පත (Senior Citizen ID Card)',
      'විශේෂ අවශ්‍යතා සහිත දරුවන් — භෞත චිකිත්සක / අධ්‍යාපන යොමුව',
      'වෘත්තීය පුහුණු හා රැකියා අවස්ථා යොමු කිරීම (Vocational Referral)',
      'ප්‍රජා මූලික පුණරුත්තාපන සැලසුම (CBR Rehabilitation Plan)',
      'වැඩිහිටි නිවාස / දිවා සුරැකුම් මධ්‍යස්ථාන සම්බන්ධීකරණය',
    ],
  },
};

export const DIVISION_PROGRAM_CATALOG: Record<
  DivisionProgramModule,
  {
    labelSi: string;
    labelEn: string;
    labelTa: string;
    sectionSi: string;
    pastelBg: string;
    pastelBorder: string;
    defaultAmount: string;
    presets: string[];
  }
> = {
  nutrition: {
    labelSi: 'පෝෂණ දීමනාව (රු. 45,000)',
    labelEn: 'Maternal Nutrition Allowance (Rs. 45,000)',
    labelTa: 'தாய்மார் ஊட்டச்சத்து கொடுப்பனவு (ரூ. 45,000)',
    sectionSi: 'පූර්ව ළමාවිය සංවර්ධන',
    pastelBg: 'bg-amber-50/90 dark:bg-amber-950/40',
    pastelBorder: 'border-amber-200 dark:border-amber-800/60',
    defaultAmount: 'Rs. 45,000 (මාස 24)',
    presets: [
      'ගර්භණී මව්වරුන්ගේ පෝෂණ මල්ල / දීමනාව (මාස 24 - රු. 45,000)',
      'කිරිදෙන මව්වරුන්ගේ පෝෂණ දීමනාව (GN + MOH තහවුරු කළ)',
    ],
  },
  preschool: {
    labelSi: 'පෙර පාසල් සංවර්ධන කටයුතු',
    labelEn: 'Preschool Monitoring & Data',
    labelTa: 'முன்பள்ளி அபிவிருத்தி மற்றும் கண்காணிப்பு',
    sectionSi: 'පූර්ව ළමාවිය සංවර්ධන',
    pastelBg: 'bg-sky-50/90 dark:bg-sky-950/40',
    pastelBorder: 'border-sky-200 dark:border-sky-800/60',
    defaultAmount: 'ළමුන් 25 / ගුරු 2',
    presets: [
      'පෙර පාසල් දරුවන් හා ගුරුවරුන් වාර්ෂික සංගණනය',
      'පෙර පාසල් අධීක්ෂණ හා පෝෂණ / සෞඛ්‍ය පරීක්ෂාව',
      'පෙර පාසල් සංවර්ධන කමිටු / දෙමාපිය රැස්වීම් සම්බන්ධීකරණය',
    ],
  },
  preschool_breakfast: {
    labelSi: 'පෙර පාසල් උදෑසන ආහාර (රු. 2,200)',
    labelEn: 'Preschool Breakfast Program (Rs. 2,200)',
    labelTa: 'முன்பள்ளி காலை உணவுத் திட்டம் (ரூ. 2,200)',
    sectionSi: 'පූර්ව ළමාවිය සංවර්ධන',
    pastelBg: 'bg-lime-50/90 dark:bg-lime-950/40',
    pastelBorder: 'border-lime-200 dark:border-lime-800/60',
    defaultAmount: 'රු. 2,200 / දරුවාට (මාසික උපරිමය)',
    presets: [
      'උදෑසන ආහාර සැපයුම්කරු අනුමැතිය හා මාසික ගෙවීම්',
      'පෙර පාසල් දරුවන්ගේ පැමිණීම හා ආහාර ගුණාත්මක අධීක්ෂණය',
    ],
  },
  guru_abhimani: {
    labelSi: 'ගුරු අභිමානි වැඩසටහන (රු. 6,000)',
    labelEn: 'Guru Abhimani Allowance (Rs. 6,000)',
    labelTa: 'குரு அபிமானி கொடுப்பனவு (ரூ. 6,000)',
    sectionSi: 'පූර්ව ළමාවිය සංවර්ධන',
    pastelBg: 'bg-teal-50/90 dark:bg-teal-950/40',
    pastelBorder: 'border-teal-200 dark:border-teal-800/60',
    defaultAmount: 'රු. 6,000 / මාසිකව',
    presets: [
      'පෙර පාසල් ගුරු අභිමානි මාසික දීමනා නිර්දේශය (රු. 6,000)',
      'පෙර පාසල් ගුරු වෘත්තීය පුහුණු හා සංවර්ධන යොමුව',
    ],
  },
  women_dev: {
    labelSi: 'කාන්තා සංවර්ධන වැඩසටහන්',
    labelEn: "Women's Development & Empowerment",
    labelTa: 'மகளிர் அபிவிருத்தி மற்றும் வலுவூட்டல்',
    sectionSi: 'කාන්තා සංවර්ධන',
    pastelBg: 'bg-rose-50/85 dark:bg-rose-950/40',
    pastelBorder: 'border-rose-200 dark:border-rose-800/60',
    defaultAmount: '1 වැඩසටහන / ප්‍රතිලාභී',
    presets: [
      'කාන්තා සංවර්ධන සමිති හා ව්‍යවසායකත්ව ප්‍රවර්ධනය',
      'කාන්තා ස්වයං රැකියා පුහුණු හා ජීවනෝපාය ආධාර යොමුව',
      'කාන්තා අයිතිවාසිකම් / ගෘහස්ථ ප්‍රචණ්ඩත්ව නීතිමය යොමු කිරීම',
    ],
  },
  child_protection: {
    labelSi: 'ළමා අයිතිවාසිකම් හා ආරක්ෂණය',
    labelEn: 'Child Rights & Protection',
    labelTa: 'சிறுவர் உரிமைகள் மற்றும் பாதுகாப்பு',
    sectionSi: 'ළමා හිමිකම් ප්‍රවර්ධන',
    pastelBg: 'bg-purple-50/85 dark:bg-purple-950/40',
    pastelBorder: 'border-purple-200 dark:border-purple-800/60',
    defaultAmount: '1 නඩු / යොමු ගොනුව',
    presets: [
      'අවදානම් තත්ත්වයේ සිටින දරුවන් හඳුනාගැනීම හා ආරක්ෂණ සැලසුම',
      'NCPA / පරිවාස හා ළමාරක්ෂක / පොලිස් සම්බන්ධීකරණ යොමුව',
      'විශේෂ අවශ්‍යතා සහිත දරුවන් / මුල් ළමාවිය සංවර්ධන යොමුව',
    ],
  },
  medical_destitute: {
    labelSi: 'රෝගී හා අසරණ පවුල් සුබසාධනය',
    labelEn: 'Chronic Illness & Destitute Relief',
    labelTa: 'நோயாளர் மற்றும் வறிய குடும்ப நலன்புரி',
    sectionSi: 'සමාජ සේවා',
    pastelBg: 'bg-emerald-50/90 dark:bg-emerald-950/40',
    pastelBorder: 'border-emerald-200 dark:border-emerald-800/60',
    defaultAmount: 'වෛද්‍ය / සහන ආධාර',
    presets: [
      'දිගුකාලීන රෝගීන් සඳහා වෛද්‍ය ප්‍රතිකාර ආධාර නිර්දේශය',
      'අඩු ආදායම්ලාභී / අසරණ පවුල් හඳුනාගැනීම හා සහනාධාර යොමුව',
      'පරිත්‍යාගශීලී / රාජ්‍ය නොවන ආයතන සම්බන්ධීකරණ ආධාර',
    ],
  },
  vocational_livelihood: {
    labelSi: 'වෘත්තීය පුහුණු හා ජීවනෝපාය',
    labelEn: 'Vocational Training & Livelihood',
    labelTa: 'தொழிற்பயிற்சி மற்றும் வாழ்வாதாரம்',
    sectionSi: 'සමාජ සේවා / කාන්තා සංවර්ධන',
    pastelBg: 'bg-cyan-50/90 dark:bg-cyan-950/40',
    pastelBorder: 'border-cyan-200 dark:border-cyan-800/60',
    defaultAmount: 'පුහුණු / ස්වයං රැකියා',
    presets: [
      'ආබාධ සහිත තරුණ තරුණියන් වෘත්තීය පුහුණුවට යොමු කිරීම',
      'රැකියා අපේක්ෂිත ආබාධිත පුද්ගලයන් ආයතන වෙත යොමු කිරීම',
      'ස්වයං රැකියා හා ජීවනෝපාය සංවර්ධන ආධාර ලබාදීම',
    ],
  },
  field_inspection: {
    labelSi: 'ක්ෂේත්‍ර පරීක්ෂණ හා වාර්තාකරණය',
    labelEn: 'Field Inspections & GN Coordination',
    labelTa: 'கள ஆய்வுகள் மற்றும் அறிக்கையிடல்',
    sectionSi: 'පරිපාලන හා ක්ෂේත්‍ර රාජකාරි',
    pastelBg: 'bg-slate-50/95 dark:bg-slate-900/60',
    pastelBorder: 'border-slate-200 dark:border-slate-700/70',
    defaultAmount: 'ක්ෂේත්‍ර වාර්තාව',
    presets: [
      'ග්‍රාම නිලධාරී වසම් ක්ෂේත්‍ර පරීක්ෂණය හා නිර්දේශ වාර්තාව',
      'මාසික ප්‍රගති හා සංඛ්‍යාලේඛන සමාලෝචන සටහන',
    ],
  },
};

export const VOLUNTARY_ORG_SCOPES: Record<
  VoluntaryOrgScope,
  { si: string; en: string; ta: string; authoritySi: string; authorityEn: string; authorityTa: string }
> = {
  ds: {
    si: 'එක් ප්‍රාදේශීය ලේකම් කොට්ඨාසයක්',
    en: 'Single Divisional Secretariat',
    ta: 'ஒற்றை பிரதேச செயலகப் பிரிவு',
    authoritySi: 'ප්‍රාදේශීය ලේකම් කාර්යාලය',
    authorityEn: 'Divisional Secretariat',
    authorityTa: 'பிரதேச செயலகம்',
  },
  district: {
    si: 'එක් දිස්ත්‍රික්කයක් තුළ',
    en: 'District-Wide',
    ta: 'மாவட்ட அளவிலான',
    authoritySi: 'දිස්ත්‍රික් ලේකම් කාර්යාලය',
    authorityEn: 'District Secretariat',
    authorityTa: 'மாவட்ட செயலகம்',
  },
  national: {
    si: 'දිස්ත්‍රික් කිහිපයක ක්‍රියාත්මක',
    en: 'Multi-District / National',
    ta: 'தேசிய / பல மாவட்ட',
    authoritySi: 'ජාතික රාජ්‍ය නොවන සංවිධාන ලේකම් කාර්යාලය',
    authorityEn: 'National NGO Secretariat',
    authorityTa: 'தேசிய தொண்டு நிறுவன செயலகம்',
  },
  foreign: {
    si: 'විදේශ අරමුදල් ලබන සංවිධාන',
    en: 'Foreign-Funded Organization',
    ta: 'வெளிநாட்டு நிதியுதவி பெறும் அமைப்பு',
    authoritySi: 'ජාතික NGO ලේකම් කාර්යාලය',
    authorityEn: 'National NGO Secretariat',
    authorityTa: 'தேசிய தொண்டு நிறுவன செயலகம்',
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
