import React, { useEffect, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Check,
  Cloud,
  Copy,
  FileSpreadsheet,
  KeyRound,
  RefreshCw,
} from 'lucide-react';
import { AppLanguage, Beneficiary, SheetColumnMapping, SystemSetting } from '../types';
import { BeneficiaryInput } from '../services/firestoreService';
import { getSheetsAccessToken, setSheetsAccessToken } from '../services/firebase';
import {
  appendBeneficiariesToSheet,
  autoDetectColumnMapping,
  EXPECTED_SHEET_HEADERS,
  extractSpreadsheetId,
  fetchFromAppsScript,
  fetchSheetValues,
  fetchSpreadsheetMeta,
  mapSheetRowsToBeneficiaries,
  pushToAppsScript,
  SpreadsheetMeta,
} from '../services/sheetsService';
import { ConfirmDialog } from './ConfirmDialog';

interface SheetsAndServerlessHubProps {
  beneficiaries: Beneficiary[];
  sheetSetting: SystemSetting | null;
  lang: AppLanguage;
  canSyncSheets: boolean;
  onReauthorizeSheets: () => Promise<string | null>;
  onSaveSetting: (setting: Omit<SystemSetting, 'updatedByUid' | 'updatedAt'>) => Promise<void>;
  onImportRows: (rows: BeneficiaryInput[], sourceLabel: string) => Promise<number>;
}

const APPS_SCRIPT_TEMPLATE = `/**
 * Matara Divisional Secretariat - Social Services Division
 * Serverless Google Apps Script Backend for Google Sheets + Cloudflare Pages
 */
const SHEET_TAB = 'SocialServices';
const WELFARE_TAB = 'WelfareActivities';

function getSecretToken_() {
  return PropertiesService.getScriptProperties().getProperty('API_SECRET') || '';
}

function authorize_(token) {
  const expected = getSecretToken_();
  return expected && token === expected;
}

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  const token = (e && e.parameter && e.parameter.token) || '';
  if (!authorize_(token)) {
    return jsonOut_({ ok: false, error: 'Unauthorized' });
  }
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_TAB) || ss.getSheets()[0];
  const values = sheet.getDataRange().getValues();
  const rows = values.length > 1 ? values.slice(1) : [];
  return jsonOut_({ ok: true, sheetName: sheet.getName(), rows: rows });
}

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents || '{}');
    if (!authorize_(body.token)) {
      return jsonOut_({ ok: false, error: 'Unauthorized' });
    }
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(SHEET_TAB) || ss.getSheets()[0];

    if (body.action === 'syncBeneficiaries' && Array.isArray(body.rows)) {
      if (sheet.getLastRow() === 0) {
        sheet.appendRow([
          'අනු අංකය', 'ලේඛන අංකය', 'නම', 'භාරකරුගේ නම', 'ලිපිනය',
          'ආබාධිත භාවය', 'දුරකථන අංකය', 'ජා.හැ.අංකය', 'උපන් දිනය',
          'ස්ත්‍රී පුරුෂ භාවය', 'QR අංකය', 'පුණරුත්තාපන සැලසුම්'
        ]);
      }
      if (body.rows.length > 0) {
        sheet.getRange(sheet.getLastRow() + 1, 1, body.rows.length, 12).setValues(body.rows);
      }
      return jsonOut_({ ok: true, count: body.rows.length });
    }
    return jsonOut_({ ok: false, error: 'Unknown action' });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err) });
  }
}`;

const CLOUDFLARE_WORKER_TEMPLATE = `// Cloudflare Worker Secure Proxy (keeps APPS_SCRIPT_SECRET off the browser)
export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const allowedOrigin = env.ALLOWED_ORIGIN || '*';
    const cors = {
      'Access-Control-Allow-Origin': allowedOrigin,
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    };
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors });

    const targetUrl = new URL(env.APPS_SCRIPT_URL);
    if (request.method === 'GET') {
      targetUrl.searchParams.set('token', env.APPS_SCRIPT_SECRET);
      targetUrl.searchParams.set('action', 'list');
      const res = await fetch(targetUrl.toString());
      return new Response(await res.text(), {
        headers: { ...cors, 'Content-Type': 'application/json' },
      });
    }

    if (request.method === 'POST') {
      const payload = await request.json();
      payload.token = env.APPS_SCRIPT_SECRET;
      const res = await fetch(env.APPS_SCRIPT_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload),
      });
      return new Response(await res.text(), {
        headers: { ...cors, 'Content-Type': 'application/json' },
      });
    }
    return new Response('Method Not Allowed', { status: 405, headers: cors });
  },
};`;

export const SheetsAndServerlessHub: React.FC<SheetsAndServerlessHubProps> = ({
  beneficiaries,
  sheetSetting,
  lang,
  canSyncSheets,
  onReauthorizeSheets,
  onSaveSetting,
  onImportRows,
}) => {
  const [subTab, setSubTab] = useState<'oauth' | 'serverless'>('oauth');
  const [sheetInput, setSheetInput] = useState(sheetSetting?.spreadsheetId || '');
  const [meta, setMeta] = useState<SpreadsheetMeta | null>(null);
  const [selectedTab, setSelectedTab] = useState(sheetSetting?.sheetTitle || '');
  const [rawRows, setRawRows] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<SheetColumnMapping | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Apps Script state (secret kept in memory only, never persisted in Firestore)
  const [appsScriptUrl, setAppsScriptUrl] = useState(sheetSetting?.appsScriptUrl || '');
  const [appsScriptSecret, setAppsScriptSecret] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Explicit Confirmation Modals (required before reading/importing or writing to Sheets)
  const [confirmAction, setConfirmAction] = useState<
    null | { kind: 'import_oauth' } | { kind: 'push_oauth' } | { kind: 'import_gas' } | { kind: 'push_gas' }
  >(null);

  useEffect(() => {
    if (sheetSetting) {
      if (sheetSetting.spreadsheetId && !sheetInput) setSheetInput(sheetSetting.spreadsheetId);
      if (sheetSetting.sheetTitle && !selectedTab) setSelectedTab(sheetSetting.sheetTitle);
      if (sheetSetting.appsScriptUrl && !appsScriptUrl) setAppsScriptUrl(sheetSetting.appsScriptUrl);
    }
  }, [sheetSetting]);

  const ensureToken = async (): Promise<string | null> => {
    const existing = getSheetsAccessToken();
    if (existing) return existing;
    return await onReauthorizeSheets();
  };

  const handleLoadSpreadsheet = async () => {
    if (!sheetInput.trim()) {
      setFeedback({ type: 'err', text: 'Please paste your Google Sheet URL or Spreadsheet ID.' });
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      let token = await ensureToken();
      if (!token) {
        setFeedback({ type: 'err', text: 'Google Sheets permission was not granted.' });
        return;
      }

      let loadedMeta: SpreadsheetMeta;
      try {
        loadedMeta = await fetchSpreadsheetMeta(sheetInput, token);
      } catch (firstErr) {
        const msg = firstErr instanceof Error ? firstErr.message : '';
        if (msg.includes('401') || msg.includes('403') || msg.includes('ACCESS_TOKEN_SCOPE_INSUFFICIENT')) {
          setSheetsAccessToken(null);
          token = await onReauthorizeSheets();
          if (!token) throw firstErr;
          loadedMeta = await fetchSpreadsheetMeta(sheetInput, token);
        } else {
          throw firstErr;
        }
      }

      setMeta(loadedMeta);
      const tabToLoad =
        loadedMeta.sheets.find((s) => s.title === selectedTab)?.title ||
        loadedMeta.sheets[0]?.title ||
        '';
      setSelectedTab(tabToLoad);

      if (tabToLoad) {
        const values = await fetchSheetValues(sheetInput, tabToLoad, token);
        setRawRows(values);
        if (values.length > 0) {
          setMapping(autoDetectColumnMapping(values[0]));
        }
      }

      if (canSyncSheets) {
        await onSaveSetting({
          spreadsheetId: extractSpreadsheetId(sheetInput),
          sheetTitle: tabToLoad,
          appsScriptUrl,
          lastSyncedAt: new Date().toISOString(),
        });
      }
      setFeedback({
        type: 'ok',
        text: `Connected to "${loadedMeta.title}" (${loadedMeta.sheets.length} tab(s) detected).`,
      });
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      const msg = err instanceof Error ? err.message : 'Failed to connect.';
      if (code === 'auth/popup-closed-by-user' || msg.includes('popup-closed-by-user') || code === 'auth/popup-blocked' || msg.includes('popup-blocked')) {
        setFeedback({
          type: 'err',
          text:
            lang === 'si'
              ? 'Google අවසර කවුළුව වැසී ඇත හෝ අවහිර වී ඇත. Preview තුළ popup අවහිර වන්නේ නම් පහත සබැඳියෙන් නව Tab එකක විවෘත කර උත්සාහ කරන්න — නැතහොත් Apps Script + Cloudflare ටැබය භාවිතා කරන්න.'
              : 'The Google authorization popup was closed or blocked. If you are inside the preview frame, open the app in a new tab below and try again, or use the Apps Script tab.',
        });
      } else if (msg.includes('ACCESS_TOKEN_SCOPE_INSUFFICIENT') || msg.includes('403')) {
        setSheetsAccessToken(null);
        setFeedback({
          type: 'err',
          text:
            lang === 'si'
              ? 'Google Sheets අවසරය ලබා දී නොමැත (Scope Insufficient). කරුණාකර "Google අවසරය ලබාදෙන්න" ක්ලික් කර Google Sheets checkbox එක tick කර අවසර දෙන්න — නැතහොත් Apps Script + Cloudflare කට්ටලය භාවිතා කරන්න.'
              : 'Google Sheets permission was not granted in the consent screen. Please click "Authorize Google Sheets" and check the Google Sheets permission box, or use the Apps Script tab.',
        });
      } else {
        setFeedback({ type: 'err', text: msg });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleManualAuthorize = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      const token = await onReauthorizeSheets();
      if (token) {
        setFeedback({
          type: 'ok',
          text:
            lang === 'si'
              ? 'Google Sheets අවසරය සාර්ථකව ලබා දෙන ලදී. දැන් Sheet පූරණය කරන්න.'
              : 'Google Sheets permission granted. You can now load your spreadsheet.',
        });
      }
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      const msg = err instanceof Error ? err.message : 'Authorization failed.';
      if (code === 'auth/popup-closed-by-user' || msg.includes('popup-closed-by-user') || code === 'auth/popup-blocked' || msg.includes('popup-blocked')) {
        setFeedback({
          type: 'err',
          text:
            lang === 'si'
              ? 'Google අවසර කවුළුව වැසී ඇත හෝ අවහිර වී ඇත. නව Tab එකක App එක විවෘත කර උත්සාහ කරන්න, නැතහොත් Apps Script + Cloudflare ක්‍රමය භාවිතා කරන්න.'
              : 'Authorization popup was closed or blocked. Open the app in a new tab to authorize, or use Apps Script.',
        });
      } else {
        setFeedback({ type: 'err', text: msg });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSwitchTab = async (newTab: string) => {
    setSelectedTab(newTab);
    const token = getSheetsAccessToken();
    if (!token || !sheetInput.trim()) return;
    setBusy(true);
    try {
      const values = await fetchSheetValues(sheetInput, newTab, token);
      setRawRows(values);
      if (values.length > 0) {
        setMapping(autoDetectColumnMapping(values[0]));
      }
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Tab load failed.' });
    } finally {
      setBusy(false);
    }
  };

  const executeConfirmedSync = async () => {
    if (!confirmAction) return;
    setBusy(true);
    setFeedback(null);
    try {
      if (confirmAction.kind === 'import_oauth') {
        if (!mapping || rawRows.length <= 1) {
          throw new Error('No data rows found below the header row.');
        }
        const parsed = mapSheetRowsToBeneficiaries(rawRows, mapping);
        const count = await onImportRows(parsed, `Google Sheet (${selectedTab})`);
        setFeedback({
          type: 'ok',
          text:
            lang === 'si'
              ? `Google Sheet වෙතින් වාර්තා ${count} ක් සාර්ථකව පද්ධතියට ඇතුළත් කරන ලදී.`
              : `Successfully imported ${count} beneficiary records from Google Sheet.`,
        });
      } else if (confirmAction.kind === 'push_oauth') {
        const token = await ensureToken();
        if (!token) throw new Error('Google Sheets authorization required.');
        const includeHeader = rawRows.length === 0;
        const count = await appendBeneficiariesToSheet(
          sheetInput,
          selectedTab,
          beneficiaries,
          token,
          includeHeader
        );
        setFeedback({
          type: 'ok',
          text:
            lang === 'si'
              ? `වාර්තා ${count} ක් Google Sheet වෙත සාර්ථකව යවන ලදී.`
              : `Successfully appended ${count} records to Google Sheet "${selectedTab}".`,
        });
      } else if (confirmAction.kind === 'import_gas') {
        const parsed = await fetchFromAppsScript(appsScriptUrl, appsScriptSecret);
        const count = await onImportRows(parsed, 'Google Apps Script');
        setFeedback({
          type: 'ok',
          text: `Imported ${count} rows from Google Apps Script endpoint.`,
        });
      } else if (confirmAction.kind === 'push_gas') {
        const count = await pushToAppsScript(appsScriptUrl, appsScriptSecret, beneficiaries);
        setFeedback({
          type: 'ok',
          text: `Pushed ${count} beneficiary records to Google Apps Script endpoint.`,
        });
      }
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Sync failed.' });
    } finally {
      setBusy(false);
      setConfirmAction(null);
    }
  };

  const copyCode = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Sub-navigation */}
      <div className="glass-surface rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2 p-1 rounded-xl bg-emerald-950/6">
          <button
            type="button"
            onClick={() => {
              setSubTab('oauth');
              setFeedback(null);
            }}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              subTab === 'oauth'
                ? 'bg-emerald-900 text-white'
                : 'text-emerald-900/75 hover:text-emerald-950'
            }`}
          >
            {lang === 'si' ? 'සෘජු Google Sheet සම්බන්ධතාව' : 'Direct Google Sheet Sync'}
          </button>
          <button
            type="button"
            onClick={() => {
              setSubTab('serverless');
              setFeedback(null);
            }}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              subTab === 'serverless'
                ? 'bg-emerald-900 text-white'
                : 'text-emerald-900/75 hover:text-emerald-950'
            }`}
          >
            {lang === 'si'
              ? 'Apps Script + GitHub + Cloudflare කට්ටලය'
              : 'Apps Script & Cloudflare Serverless Kit'}
          </button>
        </div>

        <div className="text-xs text-emerald-900/70">
          {sheetSetting?.lastSyncedAt
            ? `Last synced: ${new Date(sheetSetting.lastSyncedAt).toLocaleString()}`
            : lang === 'si'
            ? 'තවමත් සමමුහුර්ත කර නොමැත'
            : 'Not synced yet'}
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-2xl px-5 py-3.5 text-xs font-medium border space-y-2 ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <p>{feedback.text}</p>
          {feedback.type === 'err' && (
            <a
              href={typeof window !== 'undefined' ? window.location.href : '#'}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block font-semibold text-emerald-900 underline hover:text-emerald-700"
            >
              {lang === 'si'
                ? 'නව Browser Tab එකක App එක විවෘත කරන්න ↗'
                : 'Open app in a new browser tab ↗'}
            </a>
          )}
        </div>
      )}

      {subTab === 'oauth' ? (
        <div className="space-y-6">
          <section className="glass-surface rounded-2xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-base font-bold text-emerald-950 flex items-center gap-2">
                  <FileSpreadsheet className="w-5 h-5 text-emerald-700" />
                  <span>
                    {lang === 'si'
                      ? 'ඔබගේ දැනට පවතින Google Sheet ලේඛනය සම්බන්ධ කරන්න'
                      : 'Connect Your Existing Google Sheet'}
                  </span>
                </h3>
                <p className="text-xs text-emerald-900/70 mt-1">
                  {lang === 'si'
                    ? 'Google Sheet URL හෝ Spreadsheet ID එක පහත ඇතුළත් කරන්න. තීරු 12 (අනු අංකය සිට පුණරුත්තාපන සැලසුම් දක්වා) ස්වයංක්‍රීයව හඳුනා ගනී.'
                    : 'Paste your Google Sheet URL or ID below. All 12 Sinhala columns from your register are auto-detected.'}
                </p>
              </div>
              {!getSheetsAccessToken() && (
                <button
                  type="button"
                  onClick={handleManualAuthorize}
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-100 text-amber-950 text-xs font-semibold hover:bg-amber-200 shrink-0 disabled:opacity-60"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>{lang === 'si' ? 'Google අවසරය ලබාදෙන්න' : 'Authorize Google Sheets'}</span>
                </button>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={sheetInput}
                onChange={(e) => setSheetInput(e.target.value)}
                placeholder="https://docs.google.com/spreadsheets/d/1ABC.../edit"
                className="flex-1 px-4 py-2.5 rounded-xl bg-white/90 border border-emerald-900/15 text-sm font-mono-tabular"
              />
              <button
                type="button"
                onClick={handleLoadSpreadsheet}
                disabled={busy}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-900 text-white text-xs font-semibold hover:bg-emerald-800 disabled:opacity-60 whitespace-nowrap"
              >
                <RefreshCw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} />
                <span>{lang === 'si' ? 'Sheet පූරණය කරන්න' : 'Connect & Read Tabs'}</span>
              </button>
            </div>

            {meta && (
              <div className="pt-3 border-t border-emerald-900/10 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <label className="text-xs font-semibold text-emerald-950">
                    {lang === 'si' ? 'Sheet Tab තෝරන්න:' : 'Select Sheet Tab:'}
                  </label>
                  <select
                    value={selectedTab}
                    onChange={(e) => handleSwitchTab(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-white border border-emerald-900/15 text-xs font-semibold"
                  >
                    {meta.sheets.map((s) => (
                      <option key={s.sheetId} value={s.title}>
                        {s.title}
                      </option>
                    ))}
                  </select>
                  <span className="text-xs text-emerald-900/70 font-mono-tabular">
                    {Math.max(0, rawRows.length - 1)} data rows found
                  </span>
                </div>

                {canSyncSheets && (
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      disabled={busy || rawRows.length <= 1}
                      onClick={() => setConfirmAction({ kind: 'import_oauth' })}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-800 text-white text-xs font-semibold hover:bg-emerald-900 disabled:opacity-50"
                    >
                      <ArrowDownToLine className="w-4 h-4" />
                      <span>
                        {lang === 'si'
                          ? `පද්ධතියට ආයාත කරන්න (${Math.max(0, rawRows.length - 1)})`
                          : `Import ${Math.max(0, rawRows.length - 1)} Rows`}
                      </span>
                    </button>
                    <button
                      type="button"
                      disabled={busy || beneficiaries.length === 0}
                      onClick={() => setConfirmAction({ kind: 'push_oauth' })}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-emerald-900/20 text-emerald-950 text-xs font-semibold hover:bg-emerald-50 disabled:opacity-50"
                    >
                      <ArrowUpFromLine className="w-4 h-4" />
                      <span>
                        {lang === 'si'
                          ? `Sheet වෙත යවන්න (${beneficiaries.length})`
                          : `Append ${beneficiaries.length} to Sheet`}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Column Mapping & Preview */}
          {rawRows.length > 0 && mapping && (
            <section className="glass-surface rounded-2xl p-6 space-y-4">
              <h4 className="text-sm font-bold text-emerald-950">
                {lang === 'si'
                  ? 'හඳුනාගත් තීරු (Detected Column Mapping & Preview)'
                  : 'Detected Sheet Headers & Preview'}
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5 text-xs">
                {(
                  [
                    ['serialNo', 'අනු අංකය'],
                    ['fileNo', 'ලේඛන අංකය'],
                    ['name', 'නම'],
                    ['guardianName', 'භාරකරුගේ නම'],
                    ['address', 'ලිපිනය'],
                    ['disabilityStatus', 'ආබාධිත භාවය'],
                    ['phone', 'දුරකථන අංකය'],
                    ['nic', 'ජා.හැ.අංකය'],
                    ['dob', 'උපන් දිනය'],
                    ['gender', 'ස්ත්‍රී පුරුෂ භාවය'],
                    ['qrCode', 'QR අංකය'],
                    ['rehabPlan', 'පුණරුත්තාපන සැලසුම්'],
                  ] as [keyof SheetColumnMapping, string][]
                ).map(([fieldKey, label]) => (
                  <div key={fieldKey} className="rounded-xl bg-white/80 border border-emerald-900/10 p-2.5">
                    <p className="font-semibold text-emerald-950 truncate mb-1">{label}</p>
                    <select
                      value={mapping[fieldKey]}
                      onChange={(e) =>
                        setMapping({ ...mapping, [fieldKey]: Number(e.target.value) })
                      }
                      className="w-full px-2 py-1 rounded-lg bg-emerald-50/70 border border-emerald-900/15 text-[11px]"
                    >
                      {rawRows[0].map((colHeader, idx) => (
                        <option key={idx} value={idx}>
                          Col {idx + 1}: {colHeader}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Live Apps Script Connector */}
          <section className="glass-surface rounded-2xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-base font-bold text-emerald-950 flex items-center gap-2">
                  <Cloud className="w-5 h-5 text-emerald-700" />
                  <span>
                    {lang === 'si'
                      ? 'Google Apps Script / Cloudflare Worker සම්බන්ධකය'
                      : 'Serverless Apps Script / Cloudflare Worker Endpoint'}
                  </span>
                </h3>
                <p className="text-xs text-emerald-900/70 mt-1">
                  {lang === 'si'
                    ? 'GitHub + Cloudflare Pages හි deploy කළ පසු ඔබගේ Apps Script Web App URL හෝ Cloudflare Worker URL ඇතුළත් කර සමමුහුර්ත කළ හැක.'
                    : 'Connect your deployed Google Apps Script Web App URL (or Cloudflare Worker proxy URL) for serverless Google Sheets sync.'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-emerald-950 mb-1">
                  Apps Script Web App / Worker URL
                </label>
                <input
                  type="url"
                  value={appsScriptUrl}
                  onChange={(e) => setAppsScriptUrl(e.target.value)}
                  placeholder="https://script.google.com/macros/s/.../exec"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/90 border border-emerald-900/15 text-xs font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-emerald-950 mb-1">
                  API Secret Token (kept in memory only)
                </label>
                <input
                  type="password"
                  value={appsScriptSecret}
                  onChange={(e) => setAppsScriptSecret(e.target.value)}
                  placeholder="Enter your ScriptProperties API_SECRET"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/90 border border-emerald-900/15 text-xs font-mono-tabular"
                />
              </div>
            </div>

            {canSyncSheets && (
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  disabled={busy || !appsScriptUrl.trim()}
                  onClick={() => setConfirmAction({ kind: 'import_gas' })}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-900 text-white text-xs font-semibold hover:bg-emerald-800 disabled:opacity-50"
                >
                  <ArrowDownToLine className="w-4 h-4" />
                  <span>{lang === 'si' ? 'Apps Script වෙතින් ගන්න' : 'Fetch via Apps Script'}</span>
                </button>
                <button
                  type="button"
                  disabled={busy || !appsScriptUrl.trim() || beneficiaries.length === 0}
                  onClick={() => setConfirmAction({ kind: 'push_gas' })}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-emerald-900/20 text-emerald-950 text-xs font-semibold hover:bg-emerald-50 disabled:opacity-50"
                >
                  <ArrowUpFromLine className="w-4 h-4" />
                  <span>{lang === 'si' ? 'Apps Script වෙත යවන්න' : 'Push via Apps Script'}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSaveSetting({
                      spreadsheetId: extractSpreadsheetId(sheetInput),
                      sheetTitle: selectedTab,
                      appsScriptUrl: appsScriptUrl.trim(),
                      lastSyncedAt: new Date().toISOString(),
                    })
                  }
                  className="px-4 py-2 rounded-xl bg-emerald-950/5 text-emerald-950 text-xs font-semibold hover:bg-emerald-950/10"
                >
                  {lang === 'si' ? 'Endpoint සුරකින්න' : 'Save Endpoint URL'}
                </button>
              </div>
            )}
          </section>

          {/* Code Templates for GitHub + Apps Script + Cloudflare */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="glass-surface rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-bold text-emerald-950">
                    1. Google Apps Script (Code.gs)
                  </h4>
                  <p className="text-[11px] text-emerald-900/65">
                    Extensions → Apps Script in your Google Sheet · Set API_SECRET in Script Properties
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => copyCode('gas', APPS_SCRIPT_TEMPLATE)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-900 text-white text-xs font-semibold"
                >
                  {copiedKey === 'gas' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'gas' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <pre className="p-3.5 rounded-xl bg-emerald-950 text-emerald-100 text-[11px] font-mono-tabular overflow-x-auto max-h-72">
                {APPS_SCRIPT_TEMPLATE}
              </pre>
            </section>

            <section className="glass-surface rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-bold text-emerald-950">
                    2. Cloudflare Worker Proxy (worker.js)
                  </h4>
                  <p className="text-[11px] text-emerald-900/65">
                    GitHub → Cloudflare Pages + Worker env secrets (APPS_SCRIPT_URL, APPS_SCRIPT_SECRET)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => copyCode('cf', CLOUDFLARE_WORKER_TEMPLATE)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-900 text-white text-xs font-semibold"
                >
                  {copiedKey === 'cf' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'cf' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <pre className="p-3.5 rounded-xl bg-emerald-950 text-emerald-100 text-[11px] font-mono-tabular overflow-x-auto max-h-72">
                {CLOUDFLARE_WORKER_TEMPLATE}
              </pre>
            </section>
          </div>

          <section className="glass-surface rounded-2xl p-5 text-xs text-emerald-900/80 space-y-1.5">
            <p className="font-bold text-emerald-950">
              {lang === 'si'
                ? 'අනුපිළිවෙල (Google Sheet + Apps Script + GitHub + Cloudflare Serverless):'
                : 'Deployment Checklist (Google Sheet + Apps Script + GitHub + Cloudflare):'}
            </p>
            <p>1. Open your existing Google Sheet → Extensions → Apps Script → paste Code.gs → Project Settings → Script Properties → add <code>API_SECRET</code>.</p>
            <p>2. Deploy → New Deployment → Web App (Execute as: Me, Who has access: Anyone) and copy the Web App URL.</p>
            <p>3. Push this repository to GitHub → connect repo to Cloudflare Pages (<code>npm run build</code>, output <code>dist</code>).</p>
            <p>4. Optionally deploy the Cloudflare Worker above to keep <code>APPS_SCRIPT_SECRET</code> server-side on Cloudflare.</p>
          </section>
        </div>
      )}

      {/* Confirmation Dialog for ALL Google Sheets Imports / Writes */}
      <ConfirmDialog
        open={Boolean(confirmAction)}
        title={
          confirmAction?.kind === 'push_oauth' || confirmAction?.kind === 'push_gas'
            ? lang === 'si'
              ? 'Google Sheet වෙත දත්ත යැවීම තහවුරු කරන්න'
              : 'Confirm Updating Google Sheet?'
            : lang === 'si'
            ? 'Google Sheet වෙතින් දත්ත ආයාත කිරීම තහවුරු කරන්න'
            : 'Confirm Importing from Google Sheet?'
        }
        description={
          confirmAction?.kind === 'push_oauth'
            ? `This will append ${beneficiaries.length} beneficiary record(s) to tab "${selectedTab}" in your connected Google Sheet (${extractSpreadsheetId(sheetInput)}).`
            : confirmAction?.kind === 'import_oauth'
            ? `This will import ${Math.max(0, rawRows.length - 1)} beneficiary row(s) from tab "${selectedTab}" into the Matara DS Social Services registry (${EXPECTED_SHEET_HEADERS.slice(0, 4).join(', ')}...).`
            : confirmAction?.kind === 'push_gas'
            ? `This will send ${beneficiaries.length} beneficiary record(s) to your Apps Script endpoint.`
            : 'This will fetch beneficiary rows from your Apps Script endpoint and add them to the registry.'
        }
        confirmLabel={lang === 'si' ? 'තහවුරු කර ක්‍රියාත්මක කරන්න' : 'Confirm & Proceed'}
        loading={busy}
        onCancel={() => setConfirmAction(null)}
        onConfirm={executeConfirmedSync}
      />
    </div>
  );
};
