import { Beneficiary, BeneficiaryGroup, GenderOption, SheetColumnMapping } from '../types';
import { parseSriLankanNic } from '../utils/sriLankaUtils';
import { BeneficiaryInput } from './firestoreService';

export const EXPECTED_SHEET_HEADERS = [
  'අනු අංකය',
  'ලේඛන අංකය',
  'නම',
  'භාරකරුගේ නම',
  'ලිපිනය',
  'ආබාධිත භාවය',
  'දුරකථන අංකය',
  'ජා.හැ.අංකය',
  'උපන් දිනය',
  'ස්ත්‍රී පුරුෂ භාවය',
  'QR අංකය',
  'පුණරුත්තාපන සැලසුම්',
];

export function extractSpreadsheetId(input: string): string {
  const trimmed = input.trim();
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  return match ? match[1] : trimmed;
}

export interface SpreadsheetMeta {
  title: string;
  sheets: { sheetId: number; title: string; rowCount: number }[];
}

export async function fetchSpreadsheetMeta(
  rawIdOrUrl: string,
  accessToken: string
): Promise<SpreadsheetMeta> {
  const spreadsheetId = extractSpreadsheetId(rawIdOrUrl);
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}?fields=properties.title,sheets(properties(sheetId,title,gridProperties.rowCount))`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Sheets API (${res.status}): ${errText}`);
  }
  const data = await res.json();
  return {
    title: data.properties?.title || 'Google Sheet',
    sheets: (data.sheets || []).map((s: { properties: { sheetId: number; title: string; gridProperties?: { rowCount?: number } } }) => ({
      sheetId: s.properties.sheetId,
      title: s.properties.title,
      rowCount: s.properties.gridProperties?.rowCount ?? 1000,
    })),
  };
}

export async function fetchSheetValues(
  rawIdOrUrl: string,
  sheetTitle: string,
  accessToken: string
): Promise<string[][]> {
  const spreadsheetId = extractSpreadsheetId(rawIdOrUrl);
  const range = `'${sheetTitle.replace(/'/g, "''")}'!A1:Z2000`;
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}/values/${encodeURIComponent(range)}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Sheets Read Error (${res.status}): ${errText}`);
  }
  const data = await res.json();
  return (data.values as string[][]) || [];
}

export function autoDetectColumnMapping(headers: string[]): SheetColumnMapping {
  const findIdx = (keywords: string[], fallback: number): number => {
    const idx = headers.findIndex((h) => {
      const norm = (h || '').toLowerCase().trim();
      return keywords.some((k) => norm.includes(k.toLowerCase()));
    });
    return idx >= 0 ? idx : fallback;
  };

  return {
    serialNo: findIdx(['අනු', 'serial', 'no'], 0),
    fileNo: findIdx(['ලේඛන', 'file', 'doc'], 1),
    name: findIdx(['නම', 'name'], 2),
    guardianName: findIdx(['භාරකරු', 'guardian'], 3),
    address: findIdx(['ලිපිනය', 'address'], 4),
    disabilityStatus: findIdx(['ආබාධිත', 'disability', 'status'], 5),
    phone: findIdx(['දුරකථන', 'phone', 'tel', 'mobile'], 6),
    nic: findIdx(['ජා.හැ', 'nic', 'id'], 7),
    dob: findIdx(['උපන්', 'dob', 'birth'], 8),
    gender: findIdx(['ස්ත්‍රී', 'පුරුෂ', 'gender', 'sex'], 9),
    qrCode: findIdx(['qr'], 10),
    rehabPlan: findIdx(['පුණරුත්තාපන', 'පුනරුත්ථාපන', 'rehab', 'plan'], 11),
  };
}

function normalizeGender(raw: string, nicDobGender?: GenderOption): GenderOption {
  const g = (raw || '').toLowerCase().trim();
  if (g.includes('ස්ත්‍රී') || g.includes('female') || g === 'f' || g.includes('ගැහැණු')) {
    return 'Female';
  }
  if (g.includes('පුරුෂ') || g.includes('male') || g === 'm' || g.includes('පිරිමි')) {
    return 'Male';
  }
  return nicDobGender || 'Male';
}

function inferBeneficiaryGroup(disabilityStatus: string, dob: string): BeneficiaryGroup {
  const d = (disabilityStatus || '').toLowerCase();
  const mentionsElderly =
    d.includes('වැඩිහිටි') || d.includes('elder') || d.includes('70+');
  const mentionsDisability =
    d.includes('ආබාධිත') ||
    d.includes('ශාරීරික') ||
    d.includes('දෘශ්‍ය') ||
    d.includes('ශ්‍රවණ') ||
    d.includes('disab') ||
    d.includes('physical') ||
    d.includes('visual');

  if (mentionsElderly && mentionsDisability) return 'both';
  if (mentionsElderly) return 'elderly';

  if (dob) {
    const birthYear = parseInt(dob.slice(0, 4), 10);
    if (!Number.isNaN(birthYear) && new Date().getFullYear() - birthYear >= 70) {
      return mentionsDisability ? 'both' : 'elderly';
    }
  }
  return 'disabled';
}

export function mapSheetRowsToBeneficiaries(
  rows: string[][],
  mapping: SheetColumnMapping
): BeneficiaryInput[] {
  if (rows.length <= 1) return [];
  const dataRows = rows.slice(1);
  return dataRows
    .filter((row) => row.some((cell) => (cell || '').trim().length > 0))
    .map((row, idx) => {
      const get = (colIdx: number) => (colIdx >= 0 && row[colIdx] ? String(row[colIdx]).trim() : '');
      const rawNic = get(mapping.nic);
      const nicInfo = rawNic ? parseSriLankanNic(rawNic) : null;
      const dob = get(mapping.dob) || (nicInfo?.valid ? nicInfo.dob : '');
      const gender = normalizeGender(get(mapping.gender), nicInfo?.valid ? nicInfo.gender : undefined);
      const disabilityStatus = get(mapping.disabilityStatus) || 'ආබාධිත / Elderly';
      const serialNo = get(mapping.serialNo) || String(idx + 1);

      return {
        serialNo,
        fileNo: get(mapping.fileNo) || `MTR-${serialNo}`,
        name: get(mapping.name) || 'Unnamed Beneficiary',
        guardianName: get(mapping.guardianName),
        address: get(mapping.address) || 'Matara',
        gnDivision: 'Other Matara DS GN',
        disabilityStatus,
        beneficiaryGroup: inferBeneficiaryGroup(disabilityStatus, dob),
        phone: get(mapping.phone),
        nic: rawNic,
        dob,
        gender,
        qrCode: get(mapping.qrCode) || `MTR-SS-${serialNo}-${1000 + (idx % 8999)}`,
        rehabPlan: get(mapping.rehabPlan),
      };
    });
}

export async function appendBeneficiariesToSheet(
  rawIdOrUrl: string,
  sheetTitle: string,
  beneficiaries: Beneficiary[],
  accessToken: string,
  includeHeaderIfEmpty = false
): Promise<number> {
  const spreadsheetId = extractSpreadsheetId(rawIdOrUrl);
  const rows: string[][] = [];

  if (includeHeaderIfEmpty) {
    rows.push(EXPECTED_SHEET_HEADERS);
  }

  for (const b of beneficiaries) {
    rows.push([
      b.serialNo,
      b.fileNo,
      b.name,
      b.guardianName,
      b.address,
      b.disabilityStatus,
      b.phone,
      b.nic,
      b.dob,
      b.gender === 'Female' ? 'ස්ත්‍රී' : b.gender === 'Male' ? 'පුරුෂ' : 'Other',
      b.qrCode,
      b.rehabPlan,
    ]);
  }

  const range = `'${sheetTitle.replace(/'/g, "''")}'!A1`;
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}/values/${encodeURIComponent(range)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ values: rows }),
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Sheets Write Error (${res.status}): ${errText}`);
  }

  return beneficiaries.length;
}

// --- Google Apps Script Serverless Endpoint Sync (for Cloudflare + Apps Script setups) ---
export async function fetchFromAppsScript(
  appsScriptUrl: string,
  secretToken: string
): Promise<BeneficiaryInput[]> {
  const url = new URL(appsScriptUrl.trim());
  if (secretToken.trim()) {
    url.searchParams.set('token', secretToken.trim());
  }
  url.searchParams.set('action', 'list');

  const res = await fetch(url.toString(), { method: 'GET' });
  if (!res.ok) {
    throw new Error(`Apps Script Error (${res.status})`);
  }
  const json = await res.json();
  if (!json.ok || !Array.isArray(json.rows)) {
    throw new Error(json.error || 'Invalid Apps Script response');
  }

  const defaultMapping: SheetColumnMapping = {
    serialNo: 0,
    fileNo: 1,
    name: 2,
    guardianName: 3,
    address: 4,
    disabilityStatus: 5,
    phone: 6,
    nic: 7,
    dob: 8,
    gender: 9,
    qrCode: 10,
    rehabPlan: 11,
  };
  return mapSheetRowsToBeneficiaries([EXPECTED_SHEET_HEADERS, ...json.rows], defaultMapping);
}

export async function pushToAppsScript(
  appsScriptUrl: string,
  secretToken: string,
  beneficiaries: Beneficiary[]
): Promise<number> {
  const res = await fetch(appsScriptUrl.trim(), {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      token: secretToken.trim(),
      action: 'syncBeneficiaries',
      rows: beneficiaries.map((b) => [
        b.serialNo,
        b.fileNo,
        b.name,
        b.guardianName,
        b.address,
        b.disabilityStatus,
        b.phone,
        b.nic,
        b.dob,
        b.gender === 'Female' ? 'ස්ත්‍රී' : b.gender === 'Male' ? 'පුරුෂ' : 'Other',
        b.qrCode,
        b.rehabPlan,
      ]),
    }),
  });
  if (!res.ok) {
    throw new Error(`Apps Script Push Error (${res.status})`);
  }
  const json = await res.json();
  if (!json.ok) {
    throw new Error(json.error || 'Apps Script rejected sync');
  }
  return json.count ?? beneficiaries.length;
}
